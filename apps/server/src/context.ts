import type { Context as ApiContext } from "@clr/api/context";
import type { Context as HonoContext } from "hono";

import { readCalendar } from "./calendar";
import { auth, db } from "./services";

export type CreateContextOptions = {
	context: HonoContext;
};

export function createContext({ context }: CreateContextOptions): ApiContext {
	let session: ReturnType<ApiContext["getSession"]> | undefined;
	return {
		db,
		readCalendar,
		getSession() {
			session ??= auth.api.getSession({ headers: context.req.raw.headers });
			return session;
		},
	};
}

export type Context = ReturnType<typeof createContext>;
