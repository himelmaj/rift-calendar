import { eq } from "drizzle-orm";
import type { Database } from "./index";
import { account, session } from "./schema/auth";

export async function removeCredentialAccess(db: Database) {
	await db.transaction(async (tx) => {
		await tx.delete(session);
		await tx.delete(account).where(eq(account.providerId, "credential"));
	});
}
