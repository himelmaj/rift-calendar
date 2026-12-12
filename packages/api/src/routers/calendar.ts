import { z } from "zod";
import { createDemoCalendar } from "../calendar";
import { publicProcedure, router } from "../index";

const dateWindow = z
	.object({ from: z.iso.date().optional(), to: z.iso.date().optional() })
	.refine(({ from, to }) => !from || !to || from <= to, "Invalid date window")
	.optional();

export const calendarRouter = router({
	snapshot: publicProcedure.input(dateWindow).query(async ({ ctx, input }) => {
		const snapshot = ctx.readCalendar
			? await ctx.readCalendar()
			: createDemoCalendar();
		const { from, to } = input ?? {};
		const publishedIds = new Set([
			...snapshot.matches.map(({ competitionId }) => competitionId),
			...snapshot.events.map(({ competitionId }) => competitionId),
		]);
		return {
			...snapshot,
			competitions: snapshot.competitions.map((competition) => ({
				...competition,
				coverage:
					competition.coverage ??
					(publishedIds.has(competition.id)
						? ("published" as const)
						: ("pending" as const)),
			})),
			matches:
				from || to
					? snapshot.matches.filter(({ date, startTime }) => {
							const day = startTime?.slice(0, 10) ?? date;
							return (!from || day >= from) && (!to || day <= to);
						})
					: snapshot.matches,
			events:
				from || to
					? snapshot.events.filter(
							({ startDate, endDate }) =>
								(!from || endDate >= from) && (!to || startDate <= to),
						)
					: snapshot.events,
		};
	}),
});
