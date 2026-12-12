const utc = { timeZone: "UTC" };
const dayFormatter = new Intl.DateTimeFormat("es", {
	...utc,
	weekday: "long",
	day: "numeric",
	month: "long",
});
const monthFormatter = new Intl.DateTimeFormat("es", {
	...utc,
	month: "long",
	year: "numeric",
});
const monthNameFormatter = new Intl.DateTimeFormat("es", {
	...utc,
	month: "long",
});
const dayCaptionFormatter = new Intl.DateTimeFormat("es", {
	...utc,
	weekday: "long",
	month: "long",
});
const zoneDateFormatters = new Map<string, Intl.DateTimeFormat>();
const zoneTimeFormatters = new Map<string, Intl.DateTimeFormat>();

function zoneFormatter(
	cache: Map<string, Intl.DateTimeFormat>,
	zone: string,
	options: Intl.DateTimeFormatOptions,
) {
	let formatter = cache.get(zone);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat("es", { ...options, timeZone: zone });
		cache.set(zone, formatter);
	}
	return formatter;
}

function dateValue(key: string) {
	return new Date(`${key}T00:00:00Z`);
}

function keyOf(date: Date) {
	return date.toISOString().slice(0, 10);
}

export function offsetDay(day: string, delta: number) {
	const date = dateValue(day);
	date.setUTCDate(date.getUTCDate() + delta);
	return keyOf(date);
}

export function dateInZone(date: Date, zone: string) {
	const values = zoneFormatter(zoneDateFormatters, zone, {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(date);
	const piece = (type: string) =>
		values.find((part) => part.type === type)?.value;
	return `${piece("year")}-${piece("month")}-${piece("day")}`;
}

export function timeInZone(date: Date, zone: string) {
	return zoneFormatter(zoneTimeFormatters, zone, {
		hour: "2-digit",
		minute: "2-digit",
	}).format(date);
}

export function monthLabel(month: string) {
	return monthFormatter.format(dateValue(`${month}-01`));
}

export function monthName(month: string) {
	return monthNameFormatter.format(dateValue(`${month}-01`));
}

export function dayCaption(day: string) {
	const parts = dayCaptionFormatter.formatToParts(dateValue(day));
	const weekday = parts.find(({ type }) => type === "weekday")?.value;
	const month = parts.find(({ type }) => type === "month")?.value;
	return `${weekday} · ${month}`;
}

export function dayLabel(day: string) {
	return dayFormatter.format(dateValue(day));
}

export function moveMonth(month: string, delta: number) {
	const date = dateValue(`${month}-01`);
	date.setUTCMonth(date.getUTCMonth() + delta);
	return keyOf(date).slice(0, 7);
}

export function calendarDays(month: string) {
	const first = dateValue(`${month}-01`);
	const offset = (first.getUTCDay() + 6) % 7;
	const last = dateValue(`${moveMonth(month, 1)}-01`);
	last.setUTCDate(0);
	const size = Math.ceil((offset + last.getUTCDate()) / 7) * 7;

	return Array.from({ length: size }, (_, index) => {
		const date = new Date(first);
		date.setUTCDate(index - offset + 1);
		return keyOf(date);
	});
}
