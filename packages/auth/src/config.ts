import { z } from "zod";

export type AuthMode = "email" | "link-riot" | "riot";

export type AuthConfig = {
	NODE_ENV?: "development" | "production" | "test";
	BETTER_AUTH_URL: string;
	BETTER_AUTH_SECRET: string;
	CORS_ORIGIN: string;
	AUTH_MODE?: AuthMode;
	AUTH_EMAIL_FROM?: string;
	AUTH_EMAIL_API_KEY?: string;
	RIOT_CLIENT_ID?: string;
	RIOT_CLIENT_SECRET?: string;
	RIOT_OIDC_DISCOVERY_URL?: string;
};

const riotConfig = z.object({
	clientId: z.string().min(1),
	clientSecret: z.string().min(1),
	discoveryUrl: z.url(),
});

export function resolveAuthConfig(env: AuthConfig) {
	const mode = env.AUTH_MODE ?? "email";
	const emailPassword = mode !== "riot";
	const emailConfigured = Boolean(
		env.AUTH_EMAIL_FROM && env.AUTH_EMAIL_API_KEY,
	);
	const secure = new URL(env.BETTER_AUTH_URL).protocol === "https:";
	const isProduction = env.NODE_ENV === "production";

	if (
		isProduction &&
		(!secure || new URL(env.CORS_ORIGIN).protocol !== "https:")
	) {
		throw new Error("Production authentication requires HTTPS origins.");
	}
	if (isProduction && emailPassword && !emailConfigured) {
		throw new Error(
			"Configure AUTH_EMAIL_FROM and AUTH_EMAIL_API_KEY for email authentication.",
		);
	}

	let riot: z.infer<typeof riotConfig> | undefined;
	if (mode !== "email") {
		const result = riotConfig.safeParse({
			clientId: env.RIOT_CLIENT_ID,
			clientSecret: env.RIOT_CLIENT_SECRET,
			discoveryUrl: env.RIOT_OIDC_DISCOVERY_URL,
		});
		if (!result.success) {
			throw new Error(
				"Configure RIOT_CLIENT_ID, RIOT_CLIENT_SECRET and RIOT_OIDC_DISCOVERY_URL.",
			);
		}

		riot = result.data;
		const discoveryUrl = new URL(riot.discoveryUrl);
		const testLoopback =
			env.NODE_ENV === "test" && discoveryUrl.hostname === "127.0.0.1";
		if (discoveryUrl.protocol !== "https:" && !testLoopback) {
			throw new Error("Riot OpenID discovery must use HTTPS.");
		}
	}

	return {
		mode,
		secure,
		riot,
		methods: {
			emailPassword,
			emailSignUp: mode === "email",
			emailRecovery: emailPassword && emailConfigured,
			riot: mode === "riot",
			linkRiot: mode === "link-riot",
		},
	};
}
