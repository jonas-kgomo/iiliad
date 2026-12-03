import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname),
  images: {
    // All photography is self-hosted in /public/images.
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
