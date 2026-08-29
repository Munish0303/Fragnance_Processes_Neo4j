/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // react-force-graph ships ESM that Next transpiles cleanly when listed here
  transpilePackages: ['react-force-graph-2d'],
};

export default nextConfig;
