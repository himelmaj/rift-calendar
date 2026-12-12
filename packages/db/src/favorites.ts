import { and, eq } from "drizzle-orm";
import type { Database } from "./index";
import { favoriteTeam } from "./schema/favorites";

export async function listFavorites(db: Database, userId: string) {
	const teams = await db
		.select({ teamId: favoriteTeam.teamId })
		.from(favoriteTeam)
		.where(eq(favoriteTeam.userId, userId))
		.orderBy(favoriteTeam.teamId);
	return teams.map((team) => team.teamId);
}

export async function setFavorite(
	db: Database,
	userId: string,
	teamId: string,
	followed: boolean,
) {
	if (followed) {
		await db
			.insert(favoriteTeam)
			.values({ userId, teamId })
			.onConflictDoNothing();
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
	const teams = [...new Set(teamIds)].map((teamId) => ({ userId, teamId }));
	if (teams.length > 0) {
		await db.insert(favoriteTeam).values(teams).onConflictDoNothing();
	}
	return listFavorites(db, userId);
}
