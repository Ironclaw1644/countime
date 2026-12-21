import type { NextConfig } from 'next';

const pickerLive = process.env.VERCEL_ENV !== 'production' || process.env.PICKER_LIVE === '1';

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_PICKER_LIVE: pickerLive ? '1' : '' },
  reactStrictMode: true,
  transpilePackages: ['maplibre-gl'],
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  async redirects() {
    return [
      ...(pickerLive ? [{ source: '/inmates/:path*', destination: '/prisoners', permanent: false }] : []),
      // One canonical host. Both are attached to the Vercel project, so
      // without this they would serve the same pages at two URLs.
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.countime.net' }],
        destination: 'https://countime.net/:path*',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
