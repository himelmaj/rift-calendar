import { expect, test } from "bun:test";
import { app, testWebOrigin } from "./app";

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
	const session = await app.request("/api/auth/get-session", {
		headers: { Origin: testWebOrigin },
	});
	expect(session.status).toBe(200);
	expect(await session.json()).toBeNull();
	expect(session.headers.get("Access-Control-Allow-Origin")).toBe(
		testWebOrigin,
	);
	expect(session.headers.get("Access-Control-Allow-Credentials")).toBe("true");

	const preflight = await app.request("/api/auth/sign-in/social", {
		method: "OPTIONS",
		headers: {
			Origin: testWebOrigin,
			"Access-Control-Request-Method": "POST",
			"Access-Control-Request-Headers": "content-type",
		},
	});
	expect(preflight.status).toBe(204);
	expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe(
		testWebOrigin,
	);
	expect(preflight.headers.get("Access-Control-Allow-Methods")).toContain(
		"POST",
	);
	expect(
		preflight.headers.get("Access-Control-Allow-Headers")?.toLowerCase(),
	).toContain("content-type");
});
