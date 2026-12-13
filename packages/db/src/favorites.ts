import { and, count, eq, inArray } from "drizzle-orm";
import type { Database } from "./index";
import { user } from "./schema/auth";
import { favoriteTeam } from "./schema/favorites";

export const maxFavorites = 500;

export class FavoriteLimitError extends Error {
	constructor() {
		super(`Puedes guardar hasta ${maxFavorites} equipos favoritos.`);
	}
}

export async function listFavorites(
	db: Pick<Database, "select">,
	userId: string,
) {
	const teams = await db
		.select({ teamId: favoriteTeam.teamId })
		.from(favoriteTeam)
		.where(eq(favoriteTeam.userId, userId))
		.orderBy(favoriteTeam.teamId)
		.limit(maxFavorites);
	return teams.map((team) => team.teamId);
}

export async function setFavorite(
	db: Database,
	userId: string,
	teamId: string,
	followed: boolean,
) {
	if (followed) {
		await mergeFavorites(db, userId, [teamId]);
		return;
	}

	await db
		.delete(favoriteTeam)
		.where(
			and(eq(favoriteTeam.userId, userId), eq(favoriteTeam.teamId, teamId)),
		);
}

export async function mergeFavorites(
	db: Database,
	userId: string,
	teamIds: string[],
) {
	const uniqueIds = [...new Set(teamIds)];
	if (uniqueIds.length === 0) return listFavorites(db, userId);
	if (uniqueIds.length > maxFavorites) throw new FavoriteLimitError();
	return db.transaction(async (tx) => {
		// Serialize additions for this account, including when it has no favorites.
		await tx
			.select({ id: user.id })
			.from(user)
			.where(eq(user.id, userId))
			.for("update");
		const existing = await tx
			.select({ teamId: favoriteTeam.teamId })
			.from(favoriteTeam)
			.where(
				and(
					eq(favoriteTeam.userId, userId),
					inArray(favoriteTeam.teamId, uniqueIds),
				),
			);
		const additions = uniqueIds.length - existing.length;
		const [total] = await tx
			.select({ value: count() })
			.from(favoriteTeam)
			.where(eq(favoriteTeam.userId, userId));
		if (additions > 0 && (total?.value ?? 0) + additions > maxFavorites) {
			throw new FavoriteLimitError();
		}
		await tx
			.insert(favoriteTeam)
			.values(uniqueIds.map((teamId) => ({ userId, teamId })))
			.onConflictDoNothing();
		return listFavorites(tx, userId);
	});
}
