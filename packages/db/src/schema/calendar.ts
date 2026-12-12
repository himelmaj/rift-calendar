import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const calendarSourceSnapshot = pgTable("calendar_source_snapshot", {
	sourceKey: text("source_key").primaryKey(),
	data: jsonb("data").notNull(),
	fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
});
