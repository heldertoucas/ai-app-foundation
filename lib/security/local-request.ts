function resolveAppPort(): string {
  const raw = (process.env.APP_PORT || process.env.PORT || '4300').trim();
  return /^\d{2,5}$/.test(raw) ? raw : '4300';
}

function getAllowedOrigins(): Set<string> {
  const port = resolveAppPort();
  return new Set([`http://localhost:${port}`, `http://127.0.0.1:${port}`]);
}

function getAllowedHosts(): Set<string> {
  const port = resolveAppPort();
  return new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
}

export function isAllowedHost(host: string | null): boolean {
  return Boolean(host && getAllowedHosts().has(host));
}

/** Validates browser origin and Host. It depends on the server being bound to loopback (WP-07). */
export function isTrustedLocalOrigin(headers: Headers): boolean {
  const origin = headers.get('origin');
  return Boolean(origin && getAllowedOrigins().has(origin) && isAllowedHost(headers.get('host')));
}

/** JSON forces a CORS preflight, which this app never approves. */
export function isTrustedLocalRequest(request: Request): boolean {
  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  return isTrustedLocalOrigin(request.headers) && contentType === 'application/json';
}
