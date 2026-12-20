import { appRouter } from "@clr/api/routers/index";
import { resolveAuthConfig } from "@clr/auth/config";
import { env } from "@clr/env/server";
import { trpcServer } from "@hono/trpc-server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";

import { createContext } from "./context";
import { editorialAdmin } from "./editorial-admin";
import { auth } from "./services";

const app = new Hono<{
	Bindings: { requestIP: (request: Request) => { address: string } | null };
}>();
const authConfig = resolveAuthConfig(env);

app.use(
	"/*",
	cors({
		origin: authConfig.corsOrigin,
		allowMethods: ["GET", "POST", "OPTIONS"],
		allowHeaders: ["Content-Type", "Authorization"],
		credentials: true,
	}),
);

app.get("/api/auth/methods", (c) => {
	c.header("Cache-Control", "no-store");
	return c.json(authConfig.methods);
});

app.on(["POST", "GET"], "/api/auth/*", (c) => {
	const request = c.req.raw;
	const headers = new Headers(request.headers);
	headers.delete("x-clr-client-ip");
	const peer = c.env?.requestIP?.(request);
	if (peer) headers.set("x-clr-client-ip", peer.address);
	return auth.handler(new Request(request, { headers }));
});
app.route("/api/editorial", editorialAdmin);

app.use(
	"/trpc/*",
	bodyLimit({ maxSize: 1024 * 1024 }),
	trpcServer({
		endpoint: "/trpc",
		router: appRouter,
		maxBatchSize: 10,
		createContext: (_opts, context) => {
			return createContext({ context });
		},
	}),
);

app.get("/", (c) => {
	return c.text("OK");
});

export default app;
