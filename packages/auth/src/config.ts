export type AuthConfig = {
	NODE_ENV?: "development" | "production" | "test";
	BETTER_AUTH_URL: string;
	BETTER_AUTH_SECRET: string;
	CORS_ORIGIN: string;
	DISCORD_CLIENT_ID?: string;
	DISCORD_CLIENT_SECRET?: string;
};

function readOrigin(env: AuthConfig, key: "BETTER_AUTH_URL" | "CORS_ORIGIN") {
	const url = URL.parse(env[key]);
	if (
		!url ||
		!["https:", "http:"].includes(url.protocol) ||
		url.hostname.includes("*") ||
		url.href !== `${url.origin}/`
	) {
		throw new Error(`${key} must be a single HTTP or HTTPS origin.`);
	}
	return url;
}

export function resolveAuthConfig(env: AuthConfig) {
	const authURL = readOrigin(env, "BETTER_AUTH_URL");
	const webURL = readOrigin(env, "CORS_ORIGIN");
	const secure = authURL.protocol === "https:";
	const isProduction = env.NODE_ENV === "production";

	if (isProduction && (!secure || webURL.protocol !== "https:")) {
		throw new Error("Production authentication requires HTTPS origins.");
	}

	const clientId = env.DISCORD_CLIENT_ID?.trim() ?? "";
	const clientSecret = env.DISCORD_CLIENT_SECRET?.trim() ?? "";

	if (Boolean(clientId) !== Boolean(clientSecret)) {
		throw new Error(
			"Configure both DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET.",
		);
	}

	const discord =
		clientId && clientSecret ? { clientId, clientSecret } : undefined;

	if (isProduction && !discord) {
		throw new Error(
			"Configure DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET for production authentication.",
		);
	}

	return {
		baseURL: authURL.origin,
		corsOrigin: webURL.origin,
		secure,
		socialProviders: discord ? { discord } : {},
		methods: {
			discord: Boolean(discord),
		},
	};
}
