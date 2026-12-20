import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { CalendarData, CalendarSnapshot } from "@clr/api/calendar";
import { createDemoCalendar, parseLiveCalendar } from "@clr/api/calendar";
import { loadSourceSnapshot, storeSourceSnapshot } from "@clr/db/calendar";
import { env } from "@clr/env/server";
import { readCalendarFeed } from "./calendar-feed";
import { db } from "./services";

const refreshInterval = 60_000;

function createSource(
	read: () => Promise<unknown>,
	label: string,
	location: string,
) {
	const sourceKey = createHash("sha256")
		.update(JSON.stringify([label, location]))
		.digest("hex");
	const persist = env.CALENDAR_PERSISTENCE === "postgres";
	let latest: CalendarData | undefined;
	let refreshAfter = 0;
	let pending: Promise<CalendarData | undefined> | undefined;

	async function restore() {
		try {
			const saved = await loadSourceSnapshot(db, sourceKey);
			return saved ? parseLiveCalendar(saved) : undefined;
		} catch {
			console.warn(
				`Calendario: no se pudo recuperar el respaldo de la fuente ${label}`,
			);
			return undefined;
		}
	}

	async function update() {
		const fetchedAt = new Date();
		try {
			latest = parseLiveCalendar(await read());
		} catch {
			console.warn(`Calendario: no se pudo actualizar la fuente ${label}`);
			if (!latest && persist) latest = await restore();
			return latest;
		}
		if (persist) {
			try {
				await storeSourceSnapshot(db, sourceKey, fetchedAt, latest);
			} catch {
				console.warn(
					`Calendario: no se pudo guardar el respaldo de la fuente ${label}`,
				);
			}
		}
		return latest;
	}

	async function get() {
		if (pending) return pending;
		if (Date.now() < refreshAfter) return latest;

		pending = update().finally(() => {
			refreshAfter = Date.now() + refreshInterval;
			pending = undefined;
		});
		return pending;
	}

	async function refresh() {
		await pending;
		refreshAfter = 0;
		return get();
	}

	return { get, refresh };
}

function combine<T extends { id: string }>(remote: T[], editorial: T[]): T[] {
	return [
		...new Map(
			[...remote, ...editorial].map((item) => [item.id, item]),
		).values(),
	];
}

const feed = env.CALENDAR_FEED_URL;
const editorialPath = env.CALENDAR_EDITORIAL_PATH;
const readFeed = feed
	? createSource(
			async () => {
				const token = env.CALENDAR_FEED_TOKEN;
				const response = await fetch(feed, {
					headers: token ? { Authorization: `Bearer ${token}` } : undefined,
					redirect: "error",
					signal: AbortSignal.timeout(5_000),
				});
				return readCalendarFeed(response);
			},
			"API",
			feed,
		)
	: undefined;
const readEditorial = editorialPath
	? createSource(
			async () => JSON.parse(await readFile(editorialPath, "utf8")),
			"editorial",
			resolve(editorialPath),
		)
	: undefined;

export async function readCalendar(): Promise<CalendarSnapshot> {
	const [remote, editorial] = await Promise.all([
		readFeed?.get(),
		readEditorial?.get(),
	]);
	if (remote && editorial) {
		return {
			source: "live",
			teams: combine(remote.teams, editorial.teams),
			competitions: combine(remote.competitions, editorial.competitions),
			matches: combine(remote.matches, editorial.matches),
			events: combine(remote.events, editorial.events),
		};
	}
	const published = editorial ?? remote;
	return published ? { ...published, source: "live" } : createDemoCalendar();
}

export async function refreshEditorialCalendar() {
	await readEditorial?.refresh();
}
