import { mock } from "bun:test";

export const testWebOrigin = "http://localhost:3001";

mock.module("../src/env.server", () => ({
	ENV: {
		NODE_ENV: "test",
		BETTER_AUTH_SECRET: "fixture-only-secret-at-least-thirty-two-characters",
		BETTER_AUTH_URL: "http://localhost:3000",
		CORS_ORIGIN: `${testWebOrigin}/`,
		DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:1/fixture",
		DISCORD_CLIENT_ID: "fixture-discord-client-id",
		DISCORD_CLIENT_SECRET: "fixture-discord-client-secret",
		CALENDAR_PERSISTENCE: "memory",
	},
}));

const { default: app } = await import("../src/index");

export { app };
