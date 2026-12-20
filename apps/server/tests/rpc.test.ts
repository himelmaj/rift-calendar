import { expect, test } from "bun:test";
import { app } from "./app";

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
