import { createDb } from "@clr/db";
import { removeCredentialAccess } from "@clr/db/riot-cutover";
import { ENV } from "../src/env.server";

if (Bun.argv[2] !== "--confirm" || ENV.AUTH_MODE !== "riot") {
	throw new Error(
		"Stop the server, set AUTH_MODE=riot and pass --confirm to perform the cutover.",
	);
}

const db = createDb(ENV);
try {
	await removeCredentialAccess(db);
	console.log(
		"Las sesiones y las credenciales de contraseña se han eliminado.",
	);
} finally {
	await db.$client.end();
}
