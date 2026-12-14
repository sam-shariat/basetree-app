/** @type {import('next').NextConfig} */

const nextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    "@coinbase/onchainkit",
    "@farcaster/core",
    "@farcaster/frame-sdk",
    "@farcaster/miniapp-core",
    "@farcaster/miniapp-sdk",
    "@farcaster/miniapp-wagmi-connector",
    "@farcaster/quick-auth",
  ],
  serverExternalPackages: ["impit"],
  webpack: (config, { isServer }) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
      "@react-native-async-storage/async-storage": false,
    };
    config.externals.push("pino-pretty", "lokijs", "encoding");
    if (isServer) {
      config.externals.push("impit");
    }
    return config;
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/llms.txt",
        destination: "/api/llms-root",
      },
      {
        source: "/pricing.md",
        destination: "/api/pricing-md",
      },
      {
        source: "/.well-known/agent.json",
        destination: "/api/well-known-agent",
      },
      {
        source: "/:name/llms.txt",
        destination: "/api/agent/:name/llms.txt",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET,OPTIONS,POST" },
          { key: "Access-Control-Allow-Headers", value: "Accept, Content-Type" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
