import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value:
              process.env.NODE_ENV === 'development'
                ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
                : "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
          },
        ],
      },
      {
        source: '/blueprints/:blueprint/mockups/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "sandbox allow-scripts; frame-ancestors 'none'" },
        ],
      },
      {
        source: '/html-kit/examples/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "sandbox allow-scripts; frame-ancestors 'none'" },
        ],
      },
    ];
  },
  serverExternalPackages: ['pino'],
  experimental: {
    optimizePackageImports: ['@phosphor-icons/react', 'recharts'],
  },
};


export default nextConfig;
