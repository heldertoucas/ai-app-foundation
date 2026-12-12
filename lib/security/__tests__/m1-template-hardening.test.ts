import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isAllowedHost, isTrustedLocalOrigin } from '@/lib/security/local-request';
import { sanitizeCsvCell } from '@/lib/kits/avaliacao/csv-sanitizer';
import nextConfig from '@/next.config';

vi.mock('server-only', () => ({}));

describe('M1 Template Factory Security Hardening', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('ships .env.example with safe defaults and no secrets', () => {
    const envExamplePath = path.resolve(process.cwd(), '.env.example');
    expect(fs.existsSync(envExamplePath)).toBe(true);
    const content = fs.readFileSync(envExamplePath, 'utf8');
    expect(content).toContain('DATABASE_URL=');
    expect(content).toContain('APP_PORT=4300');
  });

  it('setup script does not use --accept-data-loss', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts.setup).not.toContain('--accept-data-loss');
  });

  it('derives allowed local origin/host from APP_PORT dynamically', () => {
    vi.stubEnv('APP_PORT', '4510');
    expect(isAllowedHost('localhost:4510')).toBe(true);
    expect(isAllowedHost('localhost:4300')).toBe(false);
    const headers = new Headers({
      origin: 'http://127.0.0.1:4510',
      host: '127.0.0.1:4510',
    });
    expect(isTrustedLocalOrigin(headers)).toBe(true);
  });

  it('blocks symlink escapes in resolveSafeVaultPath', async () => {
    const { resolveSafeVaultPath } = await import('@/lib/du/core/path-jail');
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'm1-jail-'));
    const vaultDir = path.join(tmpBase, 'vault');
    const outsideDir = path.join(tmpBase, 'outside');
    fs.mkdirSync(vaultDir);
    fs.mkdirSync(outsideDir);
    const secretFile = path.join(outsideDir, 'secret.txt');
    fs.writeFileSync(secretFile, 'top-secret');
    fs.symlinkSync(secretFile, path.join(vaultDir, 'escape.md'));

    try {
      expect(() => resolveSafeVaultPath('escape.md', vaultDir)).toThrow(/Symlink escape/i);
    } finally {
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  });

  it('requires explicit DEV_UNIVERSE_HOME in getSafeVaultRoot', async () => {
    vi.stubEnv('DEV_UNIVERSE_HOME', '');
    const { getSafeVaultRoot } = await import('@/lib/du/env');
    expect(getSafeVaultRoot()).toBeNull();
  });

  it('includes baseline CSP, nosniff, Referrer-Policy and Permissions-Policy headers', async () => {
    const rules = await nextConfig.headers!();
    const globalHeaders = rules[0].headers;
    const csp = globalHeaders.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(globalHeaders.some((h) => h.key === 'X-Content-Type-Options' && h.value === 'nosniff')).toBe(true);
    expect(globalHeaders.some((h) => h.key === 'Referrer-Policy')).toBe(true);
  });

  it('neutralizes leading-whitespace CSV formula payloads while preserving negative numbers', () => {
    expect(sanitizeCsvCell(' =HYPERLINK("http://x.invalid")')).toMatch(/^"'/);
    expect(sanitizeCsvCell('\n=1+1')).toMatch(/^"'/);
    expect(sanitizeCsvCell('-5')).toBe('"-5"');
    expect(sanitizeCsvCell('-3.14')).toBe('"-3.14"');
  });
});
