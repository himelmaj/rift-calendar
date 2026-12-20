import { createHmac, timingSafeEqual } from "node:crypto";
import type { CalendarData } from "@clr/api/calendar";
import { env } from "@clr/env/server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { refreshEditorialCalendar } from "./calendar";
import { parseCalendarCsv, writeCalendarSnapshot } from "./calendar-csv";
import { auth } from "./services";

const csv = z
	.string()
	.min(1)
	.max(512 * 1024);
const request = z.object({
	"teams.csv": csv,
	"competitions.csv": csv,
	"matches.csv": csv,
	"events.csv": csv.optional(),
	previewId: z
		.string()
		.regex(/^[0-9a-f]{64}$/)
		.optional(),
});

export const editorialAdmin = new Hono();
const editorialPath = env.CALENDAR_EDITORIAL_PATH;
const editorialEmail = env.EDITORIAL_ADMIN_EMAIL?.trim().toLowerCase();
const webOrigin = new URL(env.CORS_ORIGIN);
const localDevelopment =
	env.NODE_ENV === "development" &&
	["localhost", "127.0.0.1", "[::1]"].includes(webOrigin.hostname) &&
	["localhost", "127.0.0.1", "[::1]"].includes(
		new URL(env.BETTER_AUTH_URL).hostname,
	);

editorialAdmin.use("*", async (c, next) => {
	c.header("Cache-Control", "no-store");
	if (!editorialPath || !editorialEmail) {
		return c.json({ error: "Panel editorial sin configurar." }, 404);
	}

	const session = await auth.api.getSession({ headers: c.req.raw.headers });
	const user = session?.user;
	if (
		user?.email.toLowerCase() !== editorialEmail ||
		(!user.emailVerified && !localDevelopment)
	) {
		return c.json(
			{ error: "Se necesita una cuenta editorial autorizada." },
			403,
		);
	}

	if (c.req.method === "POST") {
		if (c.req.header("origin") !== webOrigin.origin) {
			return c.json(
				{ error: "El origen de la solicitud no está autorizado." },
				403,
			);
		}
		if (c.req.header("content-type")?.split(";")[0] !== "application/json") {
			return c.json({ error: "El formato debe ser JSON." }, 415);
		}
	}

	return next();
});

editorialAdmin.get("/", (c) => c.json({ enabled: true }));

function previewId(snapshot: CalendarData) {
	return createHmac("sha256", env.BETTER_AUTH_SECRET)
		.update("calendar-editorial-preview\0")
		.update(JSON.stringify(snapshot))
		.digest("hex");
}

editorialAdmin.post(
	"/:action",
	bodyLimit({
		maxSize: 3 * 1024 * 1024,
		onError: (c) =>
			c.json(
				{ error: "Los archivos superan el límite de 3 MB por solicitud." },
				413,
			),
	}),
	async (c) => {
		const action = c.req.param("action");
		if (action !== "preview" && action !== "publish") return c.notFound();
		const input = request.safeParse(await c.req.json().catch(() => undefined));
		if (!input.success) {
			return c.json(
				{
					error:
						"Revisa los CSV obligatorios y el límite de 512 KB por archivo.",
				},
				400,
			);
		}

		let snapshot: CalendarData;
		try {
			snapshot = parseCalendarCsv(input.data);
		} catch (error) {
			if (error instanceof z.ZodError) {
				const path = error.issues[0]?.path.join(".");
				return c.json(
					{
						error: path
							? `Revisa el campo ${path} del CSV.`
							: "Revisa los identificadores duplicados de los CSV.",
					},
					400,
				);
			}
			return c.json(
				{
					error:
						error instanceof Error ? error.message : "Los CSV no son válidos.",
				},
				400,
			);
		}

		const id = previewId(snapshot);
		const result = {
			previewId: id,
			teamCount: snapshot.teams.length,
			competitions: snapshot.competitions.map(({ name }) => name),
			matchCount: snapshot.matches.length,
			eventCount: snapshot.events.length,
		};
		if (action === "preview") return c.json(result);

		const suppliedId = input.data.previewId;
		if (
			!suppliedId ||
			!timingSafeEqual(Buffer.from(id, "hex"), Buffer.from(suppliedId, "hex"))
		) {
			return c.json(
				{
					error: "Genera una vista previa de estos archivos antes de publicar.",
				},
				409,
			);
		}

		if (!editorialPath) return c.notFound();
		try {
			await writeCalendarSnapshot(snapshot, editorialPath);
			await refreshEditorialCalendar();
		} catch {
			return c.json({ error: "No se pudo publicar el calendario." }, 500);
		}
		return c.json(result);
	},
);
