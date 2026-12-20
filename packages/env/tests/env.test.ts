import { describe, expect, test } from "bun:test";

const clientEntry = new URL("../src/client.ts", import.meta.url).href;
const dbEntry = new URL("../src/db.ts", import.meta.url).href;
const serverEntry = new URL("../src/server.ts", import.meta.url).href;

const validServerEnv = {
	BETTER_AUTH_SECRET: "fixture-only-secret-at-least-thirty-two-characters",
	BETTER_AUTH_URL: "http://localhost:3000",
	CORS_ORIGIN: "http://localhost:3001",
	DATABASE_URL: "postgresql://clr:secret@localhost:55432/clr",
};

function runModule(
	entryPath: string,
	envOverrides: Record<string, string | undefined>,
) {
	const cleanEnv: Record<string, string> = {};
	for (const [key, value] of Object.entries(process.env)) {
		if (
			value !== undefined &&
			![
				"NODE_ENV",
				"DATABASE_URL",
				"BETTER_AUTH_SECRET",
				"BETTER_AUTH_URL",
				"CORS_ORIGIN",
				"DISCORD_CLIENT_ID",
				"DISCORD_CLIENT_SECRET",
				"CALENDAR_FEED_URL",
				"CALENDAR_FEED_TOKEN",
				"CALENDAR_EDITORIAL_PATH",
				"EDITORIAL_ADMIN_EMAIL",
				"CALENDAR_PERSISTENCE",
				"NEXT_PUBLIC_SERVER_URL",
			].includes(key)
		) {
			cleanEnv[key] = value;
		}
	}
	for (const [key, value] of Object.entries(envOverrides)) {
		if (value !== undefined) cleanEnv[key] = value;
	}
	return Bun.spawnSync({
		cmd: [
			process.execPath,
			"--no-env-file",
			"-e",
			`const mod = await import(${JSON.stringify(entryPath)}); console.log(JSON.stringify(mod.env));`,
		],
		env: cleanEnv,
		stdout: "pipe",
		stderr: "pipe",
	});
}

describe("@clr/env/client", () => {
	test("normalizes trailing slashes in NEXT_PUBLIC_SERVER_URL", () => {
		for (const [input, expected] of [
			["http://localhost:3000///", "http://localhost:3000"],
			["https://api.example.com/v1/", "https://api.example.com/v1"],
		] as const) {
			const result = runModule(clientEntry, { NEXT_PUBLIC_SERVER_URL: input });
			expect(result.exitCode).toBe(0);
			expect(JSON.parse(result.stdout.toString())).toEqual({
				NEXT_PUBLIC_SERVER_URL: expected,
			});
		}
	});

	test("rejects missing, empty, or non-HTTP URLs", () => {
		for (const value of [
			undefined,
			"",
			"not-a-url",
			"ftp://example.com",
			"javascript:alert(1)",
		]) {
			const result = runModule(clientEntry, { NEXT_PUBLIC_SERVER_URL: value });
			expect(result.exitCode).not.toBe(0);
		}
	});
});

describe("@clr/env/db", () => {
	test("validates DATABASE_URL from process.env", () => {
		const valid = runModule(dbEntry, {
			DATABASE_URL: "postgresql://clr:secret@localhost:55432/clr",
		});
		expect(valid.exitCode).toBe(0);
		expect(JSON.parse(valid.stdout.toString())).toEqual({
			DATABASE_URL: "postgresql://clr:secret@localhost:55432/clr",
		});

		const missing = runModule(dbEntry, {});
		expect(missing.exitCode).not.toBe(0);

		const empty = runModule(dbEntry, { DATABASE_URL: "" });
		expect(empty.exitCode).not.toBe(0);
	});
});

describe("@clr/env/server", () => {
	test("applies defaults and treats empty strings as undefined", () => {
		const result = runModule(serverEntry, {
			...validServerEnv,
			NODE_ENV: "",
			DISCORD_CLIENT_ID: "",
			DISCORD_CLIENT_SECRET: "",
			CALENDAR_FEED_URL: "",
			CALENDAR_FEED_TOKEN: "",
			CALENDAR_EDITORIAL_PATH: "",
			EDITORIAL_ADMIN_EMAIL: "",
			CALENDAR_PERSISTENCE: "",
		});
		expect(result.exitCode).toBe(0);
		expect(JSON.parse(result.stdout.toString())).toEqual({
			...validServerEnv,
			NODE_ENV: "development",
			CALENDAR_PERSISTENCE: "postgres",
		});
	});

	test("rejects invalid server values", () => {
		for (const overrides of [
			{ BETTER_AUTH_SECRET: "too-short" },
			{ BETTER_AUTH_URL: "ftp://api" },
			{ CORS_ORIGIN: "invalid" },
			{ CALENDAR_FEED_URL: "file:///a" },
			{ CALENDAR_PERSISTENCE: "sqlite" },
			{ NODE_ENV: "staging" },
		]) {
			const result = runModule(serverEntry, {
				...validServerEnv,
				...overrides,
			});
			expect(result.exitCode).not.toBe(0);
		}
	});
});
