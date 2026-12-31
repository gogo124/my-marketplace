import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/hotels/:rest*", destination: "/stays", permanent: false },
      { source: "/admin/hotel-requests", destination: "/admin/hotels", permanent: false },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Cloudinary performs image transformations at delivery time.
    // The custom loader prevents Cloudinary images from using Vercel optimization.
    loader: "custom",
    loaderFile: "./lib/cloudinary-image-loader.ts",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
