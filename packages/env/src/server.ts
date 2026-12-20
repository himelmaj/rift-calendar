import { createEnv } from "@t3-oss/env-core";
import * as z from "zod";

const httpUrl = z.url({ protocol: /^https?$/ });

export const env = createEnv({
	server: {
		NODE_ENV: z
			.enum(["development", "production", "test"])
			.default("development"),
		BETTER_AUTH_SECRET: z.string().min(32),
		BETTER_AUTH_URL: httpUrl,
		CORS_ORIGIN: httpUrl,
		DATABASE_URL: z.string().min(1),
		DISCORD_CLIENT_ID: z.string().min(1).optional(),
		DISCORD_CLIENT_SECRET: z.string().min(1).optional(),
		CALENDAR_FEED_URL: httpUrl.optional(),
		CALENDAR_FEED_TOKEN: z.string().min(1).optional(),
		CALENDAR_EDITORIAL_PATH: z.string().min(1).optional(),
		EDITORIAL_ADMIN_EMAIL: z.string().min(1).optional(),
		CALENDAR_PERSISTENCE: z.enum(["postgres", "memory"]).default("postgres"),
	},
	runtimeEnv: process.env,
	emptyStringAsUndefined: true,
});
