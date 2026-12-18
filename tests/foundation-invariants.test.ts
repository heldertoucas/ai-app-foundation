import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

function collectFiles(dir: string): string[] {
  const absDir = path.join(ROOT, dir);
  if (!fs.existsSync(absDir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(rel));
    } else if (entry.isFile()) {
      results.push(rel);
    }
  }
  return results;
}

describe('foundation invariants', () => {
  it('parses foundation.manifest.json cleanly and validates assignedPorts', () => {
    const raw = fs.readFileSync(path.join(ROOT, 'foundation.manifest.json'), 'utf8');
    const manifest = JSON.parse(raw) as { assignedPorts?: unknown };

    expect(Array.isArray(manifest.assignedPorts)).toBe(true);
    const ports = manifest.assignedPorts as unknown[];
    expect(ports).toContain(4300);

    for (const port of ports) {
      expect(Number.isInteger(port)).toBe(true);
      expect(port as number).toBeGreaterThanOrEqual(1024);
      expect(port as number).toBeLessThanOrEqual(65535);
    }

    expect(new Set(ports).size).toBe(ports.length);
  });

  it('has no hardcoded personal Windows/Mac home paths in source, scripts, tests, or manifest', () => {
    // Legacy mockups public/blueprints/dashboard/mockups/clean.html and
    // public/html/kits/mission-control/index.html are intentionally excluded
    // from this check pending cleanup.
    // Never scan tests/foundation-invariants.test.ts itself.
    const forbiddenPaths = [
      ['C:\\Users\\', 'helder'].join(''),
      ['/Users/', 'heldertoucas'].join(''),
    ];
    const selfRelPath = path.normalize('tests/foundation-invariants.test.ts');

    const targets = [
      ...collectFiles('app'),
      ...collectFiles('components'),
      ...collectFiles('lib'),
      ...collectFiles('scripts'),
      ...collectFiles('tests'),
      'foundation.manifest.json',
    ].filter((rel) => path.normalize(rel) !== selfRelPath);

    const violations: string[] = [];
    for (const rel of targets) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      for (const pattern of forbiddenPaths) {
        if (content.includes(pattern)) {
          violations.push(`${rel} contains ${pattern}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('does not include --accept-data-loss in package.json setup script', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };

    const setupScript = pkg.scripts?.setup ?? '';
    expect(setupScript.length).toBeGreaterThan(0);
    expect(setupScript).not.toContain('--accept-data-loss');
  });
});
