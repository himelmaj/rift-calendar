import { createEnv } from "@t3-oss/env-core";
import * as z from "zod";

export const env = createEnv({
	clientPrefix: "NEXT_PUBLIC_",
	client: {
		NEXT_PUBLIC_SERVER_URL: z
			.url({ protocol: /^https?$/ })
			.transform((value) => value.replace(/\/+$/, "")),
	},
	runtimeEnvStrict: {
		NEXT_PUBLIC_SERVER_URL: process.env.NEXT_PUBLIC_SERVER_URL,
	},
	emptyStringAsUndefined: true,
});
