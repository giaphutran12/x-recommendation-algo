import type { NextConfig } from "next";

/**
 * Server-side logging conventions:
 * - [RANK]: Ranking pipeline operations (scoring, filtering, selection)
 * - [SEED]: Seed data generation and loading
 * - [FEED]: Feed generation and retrieval
 * - [EMBED]: Embedding generation and retrieval
 * - [API]: API endpoint operations
 */

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typescript: {
    tsconfigPath: "./tsconfig.json",
  },
  serverExternalPackages: ["onnxruntime-node"],
  // Opened by path at run time, or loaded by a native module, so the bundler cannot see them.
  outputFileTracingIncludes: {
    "/api/feed": [
      "./models/two_tower.onnx",
      "./models/feature_config.json",
      "./src/lib/data/*.json",
      "./node_modules/onnxruntime-node/bin/napi-v6/linux/x64/*",
    ],
    "/profile/[username]": ["./src/lib/data/*.json"],
  },
};

export default nextConfig;
