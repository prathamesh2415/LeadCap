const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@sepa/shared"],
  // Monorepo: include packages/shared when tracing files for Vercel.
  outputFileTracingRoot: path.join(__dirname, "../.."),
};

module.exports = nextConfig;
