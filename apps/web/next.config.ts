import "@clr/env/client";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	typedRoutes: true,
	reactCompiler: true,
	devIndicators: false,
	transpilePackages: ["@clr/env"],
};

export default nextConfig;
