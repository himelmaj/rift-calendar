import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
	FavoriteLimitError,
	listFavorites,
	maxFavorites,
	mergeFavorites,
	setFavorite,
} from "../src/favorites";
import { createDb } from "../src/index";
import { favoriteTeam } from "../src/schema/favorites";

const databaseUrl = process.env.FAVORITES_TEST_DATABASE_URL;
const integration = databaseUrl ? describe : describe.skip;

integration("favorite quota with PostgreSQL", () => {
	if (!databaseUrl) return;
	const url = new URL(databaseUrl);
	if (url.hostname !== "127.0.0.1" || url.pathname !== "/security_regression") {
		throw new Error(
			"Use an isolated local security_regression database for this fixture.",
		);
	}
	const schema = `favorites_${randomUUID().replaceAll("-", "")}`;
	url.searchParams.set("options", `-csearch_path=${schema}`);
	const db = createDb({ DATABASE_URL: url.toString() });

	beforeAll(async () => {
		await db.execute(sql`CREATE SCHEMA ${sql.identifier(schema)}`);
		await db.execute(
			sql.raw(
				'CREATE TABLE "user" (id text PRIMARY KEY); CREATE TABLE favorite_team (user_id text NOT NULL REFERENCES "user"(id), team_id text NOT NULL, PRIMARY KEY(user_id, team_id)); INSERT INTO "user" VALUES (\'alice\'), (\'bob\')',
			),
		);
	});
	beforeEach(async () => {
		await db.execute(sql.raw("TRUNCATE favorite_team"));
	});
	afterAll(async () => {
		await db.execute(
			sql`DROP SCHEMA IF EXISTS ${sql.identifier(schema)} CASCADE`,
		);
		await db.$client.end();
	});

	test("merge is cumulative, idempotent and owner scoped", async () => {
		expect(await mergeFavorites(db, "alice", ["a", "a"])).toEqual(["a"]);
		expect(await mergeFavorites(db, "alice", ["b"])).toEqual(["a", "b"]);
		expect(await listFavorites(db, "bob")).toEqual([]);
		await setFavorite(db, "bob", "a", false);
		expect(await listFavorites(db, "alice")).toEqual(["a", "b"]);
	});

	test("set and merge share an atomic quota under concurrent calls", async () => {
		await db.insert(favoriteTeam).values(
			Array.from({ length: maxFavorites - 1 }, (_, i) => ({
				userId: "alice",
				teamId: `team-${i}`,
			})),
		);
		const results = await Promise.allSettled([
			setFavorite(db, "alice", "extra-a", true),
			mergeFavorites(db, "alice", ["extra-b"]),
		]);
		expect(
			results.filter((result) => result.status === "fulfilled"),
		).toHaveLength(1);
		const rejected = results.find((result) => result.status === "rejected");
		expect(
			rejected?.status === "rejected" &&
				rejected.reason instanceof FavoriteLimitError,
		).toBe(true);
		expect(await listFavorites(db, "alice")).toHaveLength(maxFavorites);
		expect(await mergeFavorites(db, "alice", ["team-0"])).toHaveLength(
			maxFavorites,
		);
	});

	test("oversized legacy accounts have bounded reads and can delete old IDs", async () => {
		await db.insert(favoriteTeam).values(
			Array.from({ length: maxFavorites + 1 }, (_, i) => ({
				userId: "alice",
				teamId: `legacy-${i}`,
			})),
		);
		expect(await listFavorites(db, "alice")).toHaveLength(maxFavorites);
		await expect(mergeFavorites(db, "alice", ["new"])).rejects.toBeInstanceOf(
			FavoriteLimitError,
		);
		await setFavorite(db, "alice", "legacy-0", false);
		await setFavorite(db, "alice", "legacy-1", false);
		await setFavorite(db, "alice", "new", true);
		expect(await listFavorites(db, "alice")).toHaveLength(maxFavorites);
	});
});
