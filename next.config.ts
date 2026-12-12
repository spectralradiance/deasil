import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'live.staticflickr.com',
      },
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
      },
      {
        protocol: 'https',
        hostname: '*.smugmug.com',
      },
      {
        protocol: 'https',
        hostname: '*.rackcdn.com',
      },
    ],
  },
  async redirects() {
    // The photo pages moved from /photos to /photography.
    return [
      { source: "/photos", destination: "/photography", permanent: true },
      { source: "/photos/:path*", destination: "/photography/:path*", permanent: true },
    ];
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/i,
      issuer: /\.[jt]sx?$/,
      use: ['@svgr/webpack'],
    });

    return config;
  },
};

export default nextConfig;
