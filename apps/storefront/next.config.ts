import type { NextConfig } from 'next';

const icmBaseUrl = process.env.ICM_BASE_URL ?? 'https://develop.icm.intershop.de';

const nextConfig: NextConfig = {
  transpilePackages: ['@ish/icm-client', '@ish/copilot'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: new URL(icmBaseUrl).hostname,
      },
    ],
  },
};

export default nextConfig;
