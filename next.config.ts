import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export", // plain static files in out/, for Cloudflare
};

export default nextConfig;
