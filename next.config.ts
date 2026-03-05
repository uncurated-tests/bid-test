import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep Node.js runtime functions long-lived for SSE connections on Vercel
  experimental: {
    serverActions: {
      allowedOrigins: ["*"],
    },
  },
};

export default nextConfig;
