import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  async headers() {
    const classSyncOrigin = new URL(
      process.env.NEXT_PUBLIC_CLASSSYNC_ORIGIN || "http://localhost:3000"
    ).origin;
    return [{
      source: "/:path*",
      headers: [{ key: "Content-Security-Policy", value: `frame-ancestors 'self' ${classSyncOrigin}` }],
    }];
  },
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
