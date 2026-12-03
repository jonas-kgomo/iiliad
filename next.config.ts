import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    // All photography is self-hosted in /public/images.
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
