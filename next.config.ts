import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'export',
  turbopack: { root: import.meta.dirname },
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
