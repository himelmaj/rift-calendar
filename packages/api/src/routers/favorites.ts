import { listFavorites, mergeFavorites, setFavorite } from "@clr/db/favorites";
import { z } from "zod";
import { protectedProcedure, router } from "../index";

const teamId = z.string().trim().min(1).max(128);

export const favoritesRouter = router({
	list: protectedProcedure.query(({ ctx }) =>
		listFavorites(ctx.db, ctx.session.user.id),
	),

	set: protectedProcedure
		.input(z.object({ teamId, followed: z.boolean() }))
		.mutation(async ({ ctx, input }) => {
			await setFavorite(
				ctx.db,
				ctx.session.user.id,
				input.teamId,
				input.followed,
			);
			return input;
		}),

	merge: protectedProcedure
		.input(z.object({ teamIds: z.array(teamId).max(500) }))
		.mutation(({ ctx, input }) =>
			mergeFavorites(ctx.db, ctx.session.user.id, input.teamIds),
		),
});
