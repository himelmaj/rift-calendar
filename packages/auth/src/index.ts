import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Database } from "@clr/db";
import * as schema from "@clr/db/schema/auth";
import { betterAuth } from "better-auth";
import { type AuthConfig, resolveAuthConfig } from "./config";

export type { AuthConfig } from "./config";

export function createAuth(env: AuthConfig, database: Database) {
	const { baseURL, corsOrigin, methods, secure, socialProviders } =
		resolveAuthConfig(env);
	const disabledPaths = [
		"/get-access-token",
		"/refresh-token",
		"/account-info",
		"/link-social",
		"/unlink-account",
		"/sign-in/email",
		"/sign-up/email",
		"/change-password",
		"/verify-password",
		"/request-password-reset",
		"/reset-password",
		"/reset-password/:token",
	];
	if (!methods.discord) {
		disabledPaths.push("/sign-in/social");
	}

	return betterAuth({
		database: drizzleAdapter(database, {
			provider: "pg",
			schema,
		}),
		trustedOrigins: [corsOrigin],
		emailAndPassword: {
			enabled: false,
		},
		socialProviders,
		account: {
			accountLinking: {
				enabled: false,
				disableImplicitLinking: true,
				allowUnlinkingAll: false,
			},
			encryptOAuthTokens: true,
		},
		disabledPaths,
		rateLimit: {
			enabled: env.NODE_ENV === "production",
			customRules: {
				"/sign-in/social": { window: 60, max: 15 },
			},
		},
		secret: env.BETTER_AUTH_SECRET,
		baseURL,
		advanced: {
			ipAddress: { ipAddressHeaders: ["x-clr-client-ip"] },
			defaultCookieAttributes: {
				sameSite: "lax",
				secure,
				httpOnly: true,
			},
		},
	});
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
