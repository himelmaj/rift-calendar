import { expect, test } from "bun:test";
import { calendarDataSchema, createDemoCalendar } from "../src/calendar";

test("demo calendar remains valid and oversized collections are rejected", () => {
	const calendar = createDemoCalendar();
	expect(calendarDataSchema.safeParse(calendar).success).toBe(true);
	for (const [key, limit] of Object.entries({
		teams: 2_000,
		competitions: 1_000,
		matches: 20_000,
		events: 5_000,
	})) {
		const result = calendarDataSchema.safeParse({
			...calendar,
			[key]: Array(limit + 1).fill({}),
		});
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(
				result.error.issues.some(
					(issue) => issue.code === "too_big" && issue.path[0] === key,
				),
			).toBe(true);
		}
	}
});
