import { pgTable, primaryKey, text } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const favoriteTeam = pgTable(
	"favorite_team",
	{
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		teamId: text("team_id").notNull(),
	},
	(table) => [primaryKey({ columns: [table.userId, table.teamId] })],
);
