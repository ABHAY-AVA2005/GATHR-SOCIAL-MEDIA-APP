import type { NextConfig } from "next";

// Only the public API origin is embedded in browser code for legacy requests.
// Credentials stay in the Express server environment and are never exposed here.
const nextConfig: NextConfig = {
  env: {
    REACT_APP_SERVER:
      process.env.NEXT_PUBLIC_SERVER_URL ||
      process.env.REACT_APP_SERVER ||
      "http://127.0.0.1:5000",
  },
};

export default nextConfig;
