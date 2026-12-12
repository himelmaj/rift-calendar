import { drizzle } from "drizzle-orm/node-postgres";

import type { DatabaseConfig } from "./config";
import { relations } from "./relations";

export function createDb(env: DatabaseConfig) {
	return drizzle({
		connection: {
			connectionString: env.DATABASE_URL,
			connectionTimeoutMillis: 3_000,
			statement_timeout: 5_000,
		},
		relations,
	});
}

export type Database = ReturnType<typeof createDb>;
