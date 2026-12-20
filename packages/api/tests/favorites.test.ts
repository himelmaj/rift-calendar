import { expect, test } from "bun:test";
import { FavoriteLimitError } from "@clr/db/favorites";
import { createDemoCalendar } from "../src/calendar";
import type { Context } from "../src/context";
import { favoritesRouter } from "../src/routers/favorites";

test("unknown team IDs are rejected before database access", async () => {
	const ctx = {
		db: {},
		getSession: async () => ({ user: { id: "alice" }, session: {} }),
		readCalendar: async () => createDemoCalendar(),
	} as Context;
	const caller = favoritesRouter.createCaller(ctx);
	await expect(
		caller.set({ teamId: "unknown", followed: true }),
	).rejects.toMatchObject({ code: "BAD_REQUEST" });
	await expect(
		caller.merge({ teamIds: ["g2", "unknown"] }),
	).rejects.toMatchObject({ code: "BAD_REQUEST" });
});

test("quota failures reach the client as conflicts", async () => {
	const ctx = {
		db: {
			transaction: async () => {
				throw new FavoriteLimitError();
			},
		},
		getSession: async () => ({ user: { id: "alice" }, session: {} }),
		readCalendar: async () => createDemoCalendar(),
	} as unknown as Context;
	const caller = favoritesRouter.createCaller(ctx);
	await expect(
		caller.set({ teamId: "g2", followed: true }),
	).rejects.toMatchObject({ code: "CONFLICT" });
	await expect(caller.merge({ teamIds: ["g2"] })).rejects.toMatchObject({
		code: "CONFLICT",
	});
});

test("an obsolete favorite can still be removed", async () => {
	let deleted = false;
	const ctx = {
		db: {
			delete: () => ({
				where: async () => {
					deleted = true;
				},
			}),
		},
		getSession: async () => ({ user: { id: "alice" }, session: {} }),
		readCalendar: async () => createDemoCalendar(),
	} as unknown as Context;
	await favoritesRouter
		.createCaller(ctx)
		.set({ teamId: "obsolete", followed: false });
	expect(deleted).toBe(true);
});
