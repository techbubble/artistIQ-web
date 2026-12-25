import type { NextConfig } from "next";

const demoFiles = ["./public/demo/**/*"];

const nextConfig: NextConfig = {
  // Demo artworks are read from disk by the learning and drawing pipelines.
  outputFileTracingIncludes: {
    "/learn": demoFiles,
    "/learn/[id]": demoFiles,
    "/draw": demoFiles,
    "/api/media/artwork/[id]": demoFiles,
  },
  serverExternalPackages: ["sharp"],
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
};

export default nextConfig;
