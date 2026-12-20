import { expect, mock, test } from "bun:test";

mock.module("./env.server", () => ({
	ENV: {
		NODE_ENV: "test",
		BETTER_AUTH_SECRET: "fixture-only-secret-at-least-thirty-two-characters",
		BETTER_AUTH_URL: "http://localhost:3000",
		CORS_ORIGIN: "http://localhost:3001/",
		DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:1/fixture",
		DISCORD_CLIENT_ID: "fixture-discord-client-id",
		DISCORD_CLIENT_SECRET: "fixture-discord-client-secret",
		CALENDAR_PERSISTENCE: "memory",
	},
}));

const { default: app } = await import("./index");

test("public calendar stays available and private routes require a session", async () => {
	expect((await app.request("/")).status).toBe(200);
	const snapshot = await app.request("/trpc/calendar.snapshot");
	expect(snapshot.status).toBe(200);
	expect(await snapshot.json()).toMatchObject({
		result: { data: { source: "demo" } },
	});
	expect((await app.request("/trpc/favorites.list")).status).toBe(401);
	expect((await app.request("/api/editorial/")).status).toBe(404);
});

test("auth methods expose Discord availability and disabled auth endpoints return 404", async () => {
	const methods = await app.request("/api/auth/methods");
	expect(methods.status).toBe(200);
	expect(methods.headers.get("Cache-Control")).toBe("no-store");
	expect(await methods.json()).toEqual({ discord: true });

	for (const path of [
		"/api/auth/sign-in/email",
		"/api/auth/sign-up/email",
		"/api/auth/link-social",
		"/api/auth/unlink-account",
	]) {
		const response = await app.request(path, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				email: "player@example.com",
				password: "fixture-password-123",
				name: "Player",
				provider: "discord",
				providerId: "discord",
			}),
		});
		expect(response.status).toBe(404);
	}
});

test("the web origin can read the session and preflight a social sign-in", async () => {
	const origin = "http://localhost:3001";
	const session = await app.request("/api/auth/get-session", {
		headers: { Origin: origin },
	});
	expect(session.status).toBe(200);
	expect(await session.json()).toBeNull();
	expect(session.headers.get("Access-Control-Allow-Origin")).toBe(origin);
	expect(session.headers.get("Access-Control-Allow-Credentials")).toBe("true");

	const preflight = await app.request("/api/auth/sign-in/social", {
		method: "OPTIONS",
		headers: {
			Origin: origin,
			"Access-Control-Request-Method": "POST",
			"Access-Control-Request-Headers": "content-type",
		},
	});
	expect(preflight.status).toBe(204);
	expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe(origin);
	expect(preflight.headers.get("Access-Control-Allow-Methods")).toContain(
		"POST",
	);
	expect(
		preflight.headers.get("Access-Control-Allow-Headers")?.toLowerCase(),
	).toContain("content-type");
});

test("RPC batches accept ten operations and reject eleven", async () => {
	for (const size of [10, 11]) {
		const routes = Array(size).fill("healthCheck").join(",");
		const response = await app.request(`/trpc/${routes}?batch=1`);
		expect(response.status).toBe(size === 10 ? 200 : 400);
	}
});

test("RPC rejects request bodies larger than one MiB", async () => {
	const response = await app.request("/trpc/favorites.merge", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: "a".repeat(1024 * 1024 + 1),
	});
	expect(response.status).toBe(413);
});
