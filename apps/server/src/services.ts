import { createAuth } from "@clr/auth";
import { createDb } from "@clr/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
