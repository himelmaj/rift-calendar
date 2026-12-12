import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { type CalendarData, parseLiveCalendar } from "@clr/api/calendar";

const columnsByFile = {
	"teams.csv": ["id", "name", "code", "region"],
	"competitions.csv": ["id", "name", "region", "type"],
	"events.csv": [
		"id",
		"competitionId",
		"name",
		"startDate",
		"endDate",
		"sourceUrl",
	],
	"matches.csv": [
		"id",
		"competitionId",
		"homeTeamId",
		"awayTeamId",
		"date",
		"startTime",
		"format",
		"status",
		"sourceUrl",
		"streamUrl",
	],
} as const;

type CsvName = keyof typeof columnsByFile;
export type CalendarCsv = Record<Exclude<CsvName, "events.csv">, string> & {
	"events.csv"?: string;
};

function readRows(content: string): string[][] {
	const csv = content.replace(/^\uFEFF/, "");
	const cell = /("(?:[^"]|"")*"|[^,"\r\n]*)(,|\r\n|\n|\r|$)/gy;
	const rows: string[][] = [];
	let row: string[] = [];

	while (cell.lastIndex < csv.length || row.length > 0) {
		const match = cell.exec(csv);
		if (!match) throw new Error(`CSV inválido en la fila ${rows.length + 1}`);
		const [, value = "", separator] = match;
		row.push(
			value.startsWith('"') ? value.slice(1, -1).replaceAll('""', '"') : value,
		);
		if (separator !== ",") {
			if (row.some((entry) => entry.trim())) rows.push(row);
			row = [];
		}
	}
	return rows;
}

function readTable(file: CsvName, content: string) {
	const [header, ...rows] = readRows(content);
	const defaultColumns = columnsByFile[file];
	const columns =
		file === "teams.csv" && header?.join(",") === "id,name,code,region,aliases"
			? [...defaultColumns, "aliases"]
			: defaultColumns;
	if (!header || header.join(",") !== columns.join(",")) {
		throw new Error(`${file} requiere estas columnas: ${columns.join(",")}`);
	}
	return rows.map((row, index) => {
		if (row.length !== columns.length) {
			throw new Error(
				file +
					" contiene un número de campos inválido en el registro " +
					(index + 2),
			);
		}
		return Object.fromEntries(
			columns.map((column, i) => [column, row[i]?.trim() || null]),
		);
	});
}

export function parseCalendarCsv(csv: CalendarCsv) {
	return parseLiveCalendar({
		teams: readTable("teams.csv", csv["teams.csv"]).map(
			({ aliases, ...team }) => ({
				...team,
				aliases: aliases
					?.split("|")
					.map((alias) => alias.trim())
					.filter(Boolean),
			}),
		),
		competitions: readTable("competitions.csv", csv["competitions.csv"]),
		matches: readTable("matches.csv", csv["matches.csv"]),
		events: csv["events.csv"] ? readTable("events.csv", csv["events.csv"]) : [],
	});
}

export async function readCalendarCsv(directory: string): Promise<CalendarCsv> {
	const [teams, competitions, matches, events] = await Promise.all([
		readFile(join(directory, "teams.csv"), "utf8"),
		readFile(join(directory, "competitions.csv"), "utf8"),
		readFile(join(directory, "matches.csv"), "utf8"),
		readFile(join(directory, "events.csv"), "utf8").catch(
			(error: NodeJS.ErrnoException) => {
				if (error.code !== "ENOENT") throw error;
				return undefined;
			},
		),
	]);
	return {
		"teams.csv": teams,
		"competitions.csv": competitions,
		"matches.csv": matches,
		"events.csv": events,
	};
}

export async function writeCalendarSnapshot(
	snapshot: CalendarData,
	file: string,
) {
	const target = resolve(file);
	const tempFile = `${target}.${randomUUID()}.tmp`;
	await mkdir(dirname(target), { recursive: true });

	try {
		await writeFile(tempFile, `${JSON.stringify(snapshot, null, 2)}\n`, {
			flag: "wx",
		});
		await rename(tempFile, target);
	} finally {
		await rm(tempFile, { force: true });
	}
}
