import {
	parseCalendarCsv,
	readCalendarCsv,
	writeCalendarSnapshot,
} from "./calendar-csv";

const [directory, file] = process.argv.slice(2);
if (!directory || !file) {
	console.error("Uso: bun run calendar:import <directorio-csv> <archivo-json>");
	process.exitCode = 1;
} else {
	try {
		const snapshot = parseCalendarCsv(await readCalendarCsv(directory));
		await writeCalendarSnapshot(snapshot, file);
		console.log(`Series publicadas: ${snapshot.matches.length}`);
	} catch (error) {
		console.error(
			error instanceof Error ? error.message : "La importación falló",
		);
		process.exitCode = 1;
	}
}
