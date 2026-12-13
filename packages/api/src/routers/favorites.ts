import {
	FavoriteLimitError,
	listFavorites,
	maxFavorites,
	mergeFavorites,
	setFavorite,
} from "@clr/db/favorites";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createDemoCalendar } from "../calendar";
import type { Context } from "../context";
import { protectedProcedure, router } from "../index";

const teamId = z.string().trim().min(1).max(128);

const favoritesProcedure = protectedProcedure.use(async ({ next }) => {
	const result = await next();
	if (!result.ok && result.error.cause instanceof FavoriteLimitError) {
		throw new TRPCError({
			code: "CONFLICT",
			message: result.error.cause.message,
		});
	}
	return result;
});

async function validateTeams(ctx: Context, ids: string[]) {
	const calendar = ctx.readCalendar
		? await ctx.readCalendar()
		: createDemoCalendar();
	const knownIds = new Set(calendar.teams.map(({ id }) => id));
	if (ids.some((id) => !knownIds.has(id))) {
		throw new TRPCError({
			code: "BAD_REQUEST",
			message: "El equipo no figura en el calendario.",
		});
	}
}

export const favoritesRouter = router({
	list: protectedProcedure.query(({ ctx }) =>
		listFavorites(ctx.db, ctx.session.user.id),
	),

	set: favoritesProcedure
		.input(z.object({ teamId, followed: z.boolean() }))
		.mutation(async ({ ctx, input }) => {
			if (input.followed) await validateTeams(ctx, [input.teamId]);
			await setFavorite(
				ctx.db,
				ctx.session.user.id,
				input.teamId,
				input.followed,
			);
			return input;
		}),

	merge: favoritesProcedure
		.input(z.object({ teamIds: z.array(teamId).max(maxFavorites) }))
		.mutation(async ({ ctx, input }) => {
			await validateTeams(ctx, input.teamIds);
			return mergeFavorites(ctx.db, ctx.session.user.id, input.teamIds);
		}),
});
