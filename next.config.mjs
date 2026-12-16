/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  // Adresse courte des boutiques : hallyu-ready.com/@pseudo
  async rewrites() {
    return [{ source: "/@:pseudo", destination: "/vendeur/:pseudo" }];
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};
export default nextConfig;
