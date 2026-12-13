import { z } from "zod";

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/);
const displayText = z.string().trim().min(1).max(120);
const publicUrl = z.url({ protocol: /^https?$/ });

export const calendarDataSchema = z
	.object({
		teams: z
			.array(
				z.object({
					id,
					name: displayText,
					code: displayText.max(12),
					region: displayText,
					aliases: z.array(displayText).max(20).optional(),
				}),
			)
			.max(2_000),
		competitions: z
			.array(
				z.object({
					id,
					name: displayText,
					region: displayText,
					type: z.enum(["league", "international", "offseason"]),
					coverage: z.enum(["published", "pending"]).optional(),
				}),
			)
			.max(1_000),
		matches: z
			.array(
				z.object({
					id,
					competitionId: id,
					homeTeamId: id.nullable(),
					awayTeamId: id.nullable(),
					date: z.iso.date(),
					startTime: z.iso.datetime().nullable(),
					format: displayText.nullable(),
					status: z.enum(["scheduled", "completed", "postponed", "cancelled"]),
					sourceUrl: publicUrl.nullable(),
					streamUrl: publicUrl.nullable(),
				}),
			)
			.max(20_000),
		events: z
			.array(
				z.object({
					id,
					competitionId: id,
					name: displayText,
					startDate: z.iso.date(),
					endDate: z.iso.date(),
					sourceUrl: publicUrl.nullable(),
				}),
			)
			.max(5_000)
			.default([]),
	})
	.superRefine(({ teams, competitions, matches, events }, context) => {
		const teamIds = new Set(teams.map((team) => team.id));
		const competitionIds = new Set(
			competitions.map((competition) => competition.id),
		);
		const matchIds = new Set(matches.map((match) => match.id));
		const eventIds = new Set(events.map((event) => event.id));
		if (
			teamIds.size !== teams.length ||
			competitionIds.size !== competitions.length ||
			matchIds.size !== matches.length ||
			eventIds.size !== events.length
		) {
			context.addIssue({
				code: "custom",
				message: "Duplicate team, competition, series or event ID",
			});
		}

		matches.forEach((match, index) => {
			const { competitionId, homeTeamId, awayTeamId } = match;
			if (
				!competitionIds.has(competitionId) ||
				(homeTeamId !== null && !teamIds.has(homeTeamId)) ||
				(awayTeamId !== null && !teamIds.has(awayTeamId)) ||
				(homeTeamId !== null && homeTeamId === awayTeamId)
			) {
				context.addIssue({
					code: "custom",
					path: ["matches", index],
					message: "Invalid competition or team reference",
				});
			}
		});
		events.forEach((event, index) => {
			if (
				!competitionIds.has(event.competitionId) ||
				event.endDate < event.startDate
			) {
				context.addIssue({
					code: "custom",
					path: ["events", index],
					message: "Invalid competition or event date range",
				});
			}
		});
	});

export type CalendarData = z.infer<typeof calendarDataSchema>;
export type CalendarSnapshot = CalendarData & { source: "demo" | "live" };

export function parseLiveCalendar(input: unknown): CalendarData {
	const data = calendarDataSchema.parse(input);
	if ([...data.matches, ...data.events].some((entry) => !entry.sourceUrl)) {
		throw new Error(
			"Every published series and event must include a source URL",
		);
	}
	return data;
}

export function createDemoCalendar(now = new Date()): CalendarSnapshot {
	const teams: CalendarData["teams"] = [
		{ id: "g2", name: "G2 Esports", code: "G2", region: "EMEA" },
		{ id: "fnc", name: "Fnatic", code: "FNC", region: "EMEA" },
		{ id: "koi", name: "Movistar KOI", code: "KOI", region: "EMEA" },
		{ id: "kc", name: "Karmine Corp", code: "KC", region: "EMEA" },
		{
			id: "t1",
			name: "T1",
			code: "T1",
			region: "Corea",
			aliases: ["SK Telecom T1", "SKT"],
		},
		{ id: "gen", name: "Gen.G", code: "GEN", region: "Corea" },
		{ id: "hle", name: "Hanwha Life Esports", code: "HLE", region: "Corea" },
		{ id: "blg", name: "Bilibili Gaming", code: "BLG", region: "China" },
		{ id: "tes", name: "Top Esports", code: "TES", region: "China" },
		{ id: "jdg", name: "JD Gaming", code: "JDG", region: "China" },
		{ id: "c9", name: "Cloud9", code: "C9", region: "Norteamérica" },
		{ id: "tl", name: "Team Liquid", code: "TL", region: "Norteamérica" },
		{ id: "loud", name: "LOUD", code: "LOUD", region: "Latinoamérica" },
		{ id: "pain", name: "paiN Gaming", code: "PNG", region: "Latinoamérica" },
		{
			id: "cfo",
			name: "CTBC Flying Oyster",
			code: "CFO",
			region: "Asia-Pacífico",
		},
		{
			id: "tsw",
			name: "Team Secret Whales",
			code: "TSW",
			region: "Asia-Pacífico",
		},
	];
	const competitions: CalendarData["competitions"] = [
		{ id: "lec", name: "LEC", region: "EMEA", type: "league" },
		{ id: "lck", name: "LCK", region: "Corea", type: "league" },
		{ id: "lpl", name: "LPL", region: "China", type: "league" },
		{ id: "lcs", name: "LCS", region: "Norteamérica", type: "league" },
		{ id: "cblol", name: "CBLOL", region: "Latinoamérica", type: "league" },
		{ id: "lcp", name: "LCP", region: "Asia-Pacífico", type: "league" },
		{
			id: "emea-masters",
			name: "EMEA Masters",
			region: "EMEA",
			type: "international",
		},
		{
			id: "worlds",
			name: "Worlds",
			region: "Internacional",
			type: "international",
		},
		{
			id: "offseason-cup",
			name: "Offseason Invitational",
			region: "Internacional",
			type: "offseason",
		},
	];
	const schedule = [
		[2, "lpl", "blg", "tes", 10],
		[3, "lck", "t1", "gen", 9],
		[4, "lcp", "cfo", "tsw", 11],
		[5, "lec", "koi", "fnc", 17],
		[5, "lcs", "c9", "tl", 20],
		[7, "lec", "kc", "g2", 16],
		[8, "lpl", "jdg", "blg", 11],
		[9, "cblol", "pain", "loud", 19],
		[11, "lck", "hle", "t1", 10],
		[12, "lec", "g2", "koi", 17],
		[12, "lcp", "cfo", "tsw", 11],
		[13, "lcs", "tl", "c9", 21],
		[15, "offseason-cup", "t1", "g2", 18],
		[16, "lck", "gen", "hle", 9],
		[18, "lpl", "tes", "jdg", 12],
		[19, "lec", "fnc", "kc", 17],
		[19, "cblol", "loud", "pain", 20],
		[20, "emea-masters", "koi", null, 18],
		[21, "worlds", "blg", "t1", 12],
		[23, "lck", "gen", "t1", 10],
		[24, "lcp", "tsw", "cfo", 11],
		[25, "lcs", "c9", "tl", 20],
		[26, "lec", "g2", "fnc", 18],
		[27, "offseason-cup", "kc", null, null],
		[28, "cblol", "pain", "loud", 19],
	] as const;
	const month = now.getUTCMonth();
	const year = now.getUTCFullYear();
	const matches: CalendarData["matches"] = [-1, 0, 1].flatMap((offset) =>
		schedule.map(
			([day, competitionId, homeTeamId, awayTeamId, hour], index) => {
				const start = new Date(Date.UTC(year, month + offset, day, hour ?? 0));
				const date = start.toISOString().slice(0, 10);
				return {
					id: `demo-${date}-${index}`,
					date,
					competitionId,
					homeTeamId,
					awayTeamId,
					startTime: hour === null ? null : start.toISOString(),
					format: competitionId === "worlds" ? "Bo5" : "Bo3",
					status: start < now && hour !== null ? "completed" : "scheduled",
					sourceUrl: null,
					streamUrl: null,
				};
			},
		),
	);
	const today = now.toISOString().slice(0, 10);
	if (!matches.some((match) => match.date === today)) {
		const startTime = `${today}T18:00:00.000Z`;
		matches.push({
			id: `demo-${today}-offseason`,
			competitionId: "offseason-cup",
			homeTeamId: "t1",
			awayTeamId: "g2",
			date: today,
			startTime,
			format: "Bo3",
			status: startTime < now.toISOString() ? "completed" : "scheduled",
			sourceUrl: null,
			streamUrl: null,
		});
	}
	const eventDate = new Date(Date.UTC(year, month, 10))
		.toISOString()
		.slice(0, 10);
	return {
		source: "demo",
		teams,
		competitions,
		matches,
		events: [
			{
				id: "demo-offseason-announcement",
				competitionId: "offseason-cup",
				name: "Copa de exhibición",
				startDate: eventDate,
				endDate: eventDate,
				sourceUrl: null,
			},
		],
	};
}
