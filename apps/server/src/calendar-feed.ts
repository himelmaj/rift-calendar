export const maxFeedBytes = 5 * 1024 * 1024;

export async function readCalendarFeed(response: Response): Promise<unknown> {
	if (!response.ok || !response.body) throw new Error("Feed unavailable");
	const reader = response.body.getReader();
	const bytes = Buffer.alloc(maxFeedBytes);
	let size = 0;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			if (size + value.byteLength > maxFeedBytes) {
				await reader.cancel();
				throw new Error("Calendar feed exceeds the size limit");
			}
			bytes.set(value, size);
			size += value.byteLength;
		}
	} finally {
		reader.releaseLock();
	}
	return JSON.parse(bytes.toString("utf8", 0, size));
}
