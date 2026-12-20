import { createAuth } from "@clr/auth";
import { createDb } from "@clr/db";
import { env } from "@clr/env/server";

export const db = createDb(env);
export const auth = createAuth(env, db);
