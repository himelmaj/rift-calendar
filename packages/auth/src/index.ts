import { createHash } from "node:crypto";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Database } from "@clr/db";
import * as schema from "@clr/db/schema/auth";
import { betterAuth } from "better-auth";
import { genericOAuth } from "better-auth/plugins/generic-oauth";
import { z } from "zod";
import { type AuthConfig, resolveAuthConfig } from "./config";

export type { AuthConfig } from "./config";

const riotClaims = z.object({
	sub: z.string().min(1),
	name: z.string().optional(),
});

function riotUserInfo(idToken: string | undefined) {
	const payload = idToken?.split(".")[1];
	if (!payload) return null;

	// The Generic OAuth plugin verifies the token's signature, issuer, audience and nonce.
	try {
		const { sub, name } = riotClaims.parse(
			JSON.parse(Buffer.from(payload, "base64url").toString()),
		);
		const key = createHash("sha256").update(sub).digest("hex");
		return {
			id: sub,
			sub,
			email: `${key}@riot.invalid`,
			emailVerified: false,
			name: name || "Cuenta Riot",
		};
	} catch {
		return null;
	}
}

async function sendAccountEmail(
	env: AuthConfig,
	email: string,
	subject: string,
	url: string,
) {
	const response = await fetch("https://api.resend.com/emails", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${env.AUTH_EMAIL_API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			from: env.AUTH_EMAIL_FROM,
			to: [email],
			subject,
			text: url,
		}),
		signal: AbortSignal.timeout(10_000),
	});
	if (!response.ok) {
		throw new Error(`The email provider returned HTTP ${response.status}.`);
	}
}

export function createAuth(
	env: AuthConfig,
	database: Database,
	desktopOrigins: readonly string[] = [],
) {
	const { methods, mode, secure, riot } = resolveAuthConfig(env);
	const disabledPaths = [
		"/get-access-token",
		"/refresh-token",
		"/account-info",
	];
	if (!methods.linkRiot) disabledPaths.push("/link-social", "/unlink-account");
	if (!methods.riot) disabledPaths.push("/sign-in/social");
	if (!methods.emailRecovery) {
		disabledPaths.push(
			"/request-password-reset",
			"/reset-password",
			"/reset-password/:token",
		);
	}
	if (!methods.emailPassword) {
		disabledPaths.push(
			"/sign-in/email",
			"/sign-up/email",
			"/change-password",
			"/verify-password",
		);
	}

	return betterAuth({
		database: drizzleAdapter(database, {
			provider: "pg",
			schema,
		}),
		trustedOrigins: [env.CORS_ORIGIN, ...desktopOrigins],
		emailAndPassword: {
			enabled: methods.emailPassword,
			disableSignUp: !methods.emailSignUp,
			minPasswordLength: 10,
			requireEmailVerification: methods.emailRecovery,
			revokeSessionsOnPasswordReset: true,
			sendResetPassword: methods.emailRecovery
				? ({ user, url }) =>
						sendAccountEmail(env, user.email, "Restablece tu contraseña", url)
				: undefined,
		},
		emailVerification: methods.emailRecovery
			? {
					sendOnSignUp: true,
					sendOnSignIn: true,
					sendVerificationEmail: ({ user, url }) =>
						sendAccountEmail(env, user.email, "Verifica tu correo", url),
				}
			: undefined,
		account: {
			accountLinking: {
				enabled: methods.linkRiot,
				disableImplicitLinking: true,
				allowDifferentEmails: methods.linkRiot,
				trustedProviders: methods.linkRiot ? ["riot"] : [],
			},
			encryptOAuthTokens: true,
		},
		disabledPaths,
		rateLimit: {
			enabled: env.NODE_ENV === "production",
			customRules: {
				"/sign-in/email": { window: 60, max: 8 },
				"/sign-up/email": { window: 60, max: 5 },
				"/request-password-reset": { window: 60, max: 3 },
			},
		},
		secret: env.BETTER_AUTH_SECRET,
		baseURL: env.BETTER_AUTH_URL,
		advanced: {
			ipAddress: { ipAddressHeaders: ["x-clr-client-ip"] },
			defaultCookieAttributes: {
				sameSite: "lax",
				secure,
				httpOnly: true,
			},
		},
		plugins: riot
			? [
					genericOAuth({
						config: [
							{
								...riot,
								providerId: "riot",
								name: "Riot Games",
								tokenEndpointAuth: { method: "client_secret_basic" },
								scopes: ["openid"],
								requireIdTokenVerification: true,
								disableSignUp: mode === "link-riot",
								disableProviderLogout: true,
								getUserInfo: async ({ idToken }) => riotUserInfo(idToken),
							},
						],
					}),
				]
			: [],
	});
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
