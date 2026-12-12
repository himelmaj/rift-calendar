import { eq, lt } from "drizzle-orm";
import type { Database } from "./index";
import { calendarSourceSnapshot } from "./schema/calendar";

export async function loadSourceSnapshot(db: Database, sourceKey: string) {
	const [snapshot] = await db
		.select({ data: calendarSourceSnapshot.data })
		.from(calendarSourceSnapshot)
		.where(eq(calendarSourceSnapshot.sourceKey, sourceKey))
		.limit(1);
	return snapshot?.data;
}

export async function storeSourceSnapshot(
	db: Database,
	sourceKey: string,
	fetchedAt: Date,
	data: unknown,
) {
	await db
		.insert(calendarSourceSnapshot)
		.values({ sourceKey, fetchedAt, data })
		.onConflictDoUpdate({
			target: calendarSourceSnapshot.sourceKey,
			set: { fetchedAt, data },
			setWhere: lt(calendarSourceSnapshot.fetchedAt, fetchedAt),
		});
}
