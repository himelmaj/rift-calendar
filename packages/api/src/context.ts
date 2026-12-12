import type { Session } from "@clr/auth";
import type { Database } from "@clr/db";
import type { CalendarSnapshot } from "./calendar";

export type Context = {
	getSession: () => Promise<Session | null>;
	db: Database;
	readCalendar?: () => Promise<CalendarSnapshot>;
};
