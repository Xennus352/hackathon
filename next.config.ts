import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "onnxruntime-web",
    "@huggingface/tokenizers",
    "pdf-parse",
    "mammoth",
    "csv-parse",
  ],
  outputFileTracingIncludes: {
    "/api/backend/*": [
      "./node_modules/onnxruntime-web/dist/**/*",
      "./node_modules/pdf-parse/dist/**/*",
      "./node_modules/pdfjs-dist/legacy/**/*",
    ],
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  allowedDevOrigins: ["192.168.20.211"],
};

export default nextConfig;
