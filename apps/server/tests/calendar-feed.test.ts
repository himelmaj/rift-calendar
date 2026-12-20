import { describe, expect, test } from "bun:test";
import { maxFeedBytes, readCalendarFeed } from "../src/calendar-feed";

describe("calendar feed byte limit", () => {
	test("reads UTF-8 JSON across chunks without relying on Content-Length", async () => {
		const bytes = new TextEncoder().encode('{"name":"España"}');
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(bytes.slice(0, 12));
				controller.enqueue(bytes.slice(12));
				controller.close();
			},
		});
		expect(await readCalendarFeed(new Response(body))).toEqual({
			name: "España",
		});
	});

	test("accepts JSON exactly at the byte limit", async () => {
		const json = `"${"a".repeat(maxFeedBytes - 2)}"`;
		expect((await readCalendarFeed(new Response(json))) as string).toHaveLength(
			maxFeedBytes - 2,
		);
	});

	test("rejects and cancels oversized streams, including misleading headers", async () => {
		let cancelled = false;
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(new Uint8Array(maxFeedBytes));
				controller.enqueue(new Uint8Array(1));
			},
			cancel() {
				cancelled = true;
			},
		});
		await expect(
			readCalendarFeed(
				new Response(body, { headers: { "Content-Length": "1" } }),
			),
		).rejects.toThrow("size limit");
		expect(cancelled).toBe(true);
	});

	test("rejects failed responses and invalid JSON", async () => {
		await expect(
			readCalendarFeed(new Response("{}", { status: 503 })),
		).rejects.toThrow("unavailable");
		await expect(readCalendarFeed(new Response("invalid"))).rejects.toThrow();
	});
});
