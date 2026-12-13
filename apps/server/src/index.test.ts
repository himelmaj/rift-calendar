import { expect, mock, test } from "bun:test";

mock.module("./env.server", () => ({
	ENV: {
		NODE_ENV: "test",
		BETTER_AUTH_SECRET: "fixture-only-secret-at-least-thirty-two-characters",
		BETTER_AUTH_URL: "http://localhost:3000",
		CORS_ORIGIN: "http://localhost:3001",
		DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:1/fixture",
		AUTH_MODE: "email",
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
