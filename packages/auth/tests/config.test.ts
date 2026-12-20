import { describe, expect, test } from "bun:test";
import { type AuthConfig, resolveAuthConfig } from "../src/config";

const baseConfig: AuthConfig = {
	NODE_ENV: "development",
	BETTER_AUTH_URL: "http://localhost:3000",
	BETTER_AUTH_SECRET: "fixture-only-secret-at-least-thirty-two-characters",
	CORS_ORIGIN: "http://localhost:3001",
};

describe("resolveAuthConfig", () => {
	test("normalizes the API and frontend origins", () => {
		const resolved = resolveAuthConfig({
			...baseConfig,
			BETTER_AUTH_URL: "https://API.example.com:443/",
			CORS_ORIGIN: "https://app.example.com/",
		});
		expect(resolved.baseURL).toBe("https://api.example.com");
		expect(resolved.corsOrigin).toBe("https://app.example.com");
	});

	test("requires concrete HTTP origins for both the API and frontend", () => {
		for (const key of ["BETTER_AUTH_URL", "CORS_ORIGIN"] as const) {
			for (const value of [
				"https://*.example.com",
				"https://app.example.com/login",
				"https://app.example.com/?mode=login",
				"https://app.example.com/#login",
				"https://user@app.example.com",
				"file:///tmp",
			]) {
				expect(() =>
					resolveAuthConfig({ ...baseConfig, [key]: value }),
				).toThrow(key);
			}
		}
	});

	test("registers Discord when both client credentials are configured", () => {
		const resolved = resolveAuthConfig({
			...baseConfig,
			DISCORD_CLIENT_ID: " discord-client-id ",
			DISCORD_CLIENT_SECRET: " discord-client-secret ",
		});

		expect(resolved.secure).toBe(false);
		expect(resolved.socialProviders).toEqual({
			discord: {
				clientId: "discord-client-id",
				clientSecret: "discord-client-secret",
			},
		});
		expect(resolved.methods).toEqual({ discord: true });
	});

	test("returns no providers in development or test when Discord is not configured", () => {
		for (const nodeEnv of ["development", "test"] as const) {
			const resolved = resolveAuthConfig({
				...baseConfig,
				NODE_ENV: nodeEnv,
			});

			expect(resolved.socialProviders).toEqual({});
			expect(resolved.methods).toEqual({ discord: false });
		}
	});

	test("throws when only one Discord credential is provided", () => {
		expect(() =>
			resolveAuthConfig({
				...baseConfig,
				DISCORD_CLIENT_ID: "discord-client-id",
			}),
		).toThrow("Configure both DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET.");

		expect(() =>
			resolveAuthConfig({
				...baseConfig,
				DISCORD_CLIENT_SECRET: "discord-client-secret",
			}),
		).toThrow("Configure both DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET.");
	});

	test("requires HTTPS origins in production", () => {
		expect(() =>
			resolveAuthConfig({
				...baseConfig,
				NODE_ENV: "production",
				BETTER_AUTH_URL: "http://api.example.com",
				CORS_ORIGIN: "https://app.example.com",
				DISCORD_CLIENT_ID: "discord-client-id",
				DISCORD_CLIENT_SECRET: "discord-client-secret",
			}),
		).toThrow("Production authentication requires HTTPS origins.");

		expect(() =>
			resolveAuthConfig({
				...baseConfig,
				NODE_ENV: "production",
				BETTER_AUTH_URL: "https://api.example.com",
				CORS_ORIGIN: "http://app.example.com",
				DISCORD_CLIENT_ID: "discord-client-id",
				DISCORD_CLIENT_SECRET: "discord-client-secret",
			}),
		).toThrow("Production authentication requires HTTPS origins.");
	});

	test("requires Discord credentials in production", () => {
		expect(() =>
			resolveAuthConfig({
				...baseConfig,
				NODE_ENV: "production",
				BETTER_AUTH_URL: "https://api.example.com",
				CORS_ORIGIN: "https://app.example.com",
			}),
		).toThrow(
			"Configure DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET for production authentication.",
		);
	});

	test("succeeds in production with HTTPS origins and Discord configured", () => {
		const resolved = resolveAuthConfig({
			...baseConfig,
			NODE_ENV: "production",
			BETTER_AUTH_URL: "https://api.example.com",
			CORS_ORIGIN: "https://app.example.com",
			DISCORD_CLIENT_ID: "discord-client-id",
			DISCORD_CLIENT_SECRET: "discord-client-secret",
		});

		expect(resolved.secure).toBe(true);
		expect(resolved.socialProviders).toEqual({
			discord: {
				clientId: "discord-client-id",
				clientSecret: "discord-client-secret",
			},
		});
		expect(resolved.methods).toEqual({ discord: true });
	});
});
