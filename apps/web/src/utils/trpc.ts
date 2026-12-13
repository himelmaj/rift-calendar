import type { AppRouter } from "@clr/api/routers/index";
import { environmentManager, QueryClient } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import { createTRPCContext } from "@trpc/tanstack-react-query";

export const { TRPCProvider, useTRPC, useTRPCClient } =
	createTRPCContext<AppRouter>();

function makeQueryClient() {
	return new QueryClient();
}

let browserQueryClient: QueryClient | undefined;

export function getQueryClient() {
	if (environmentManager.isServer()) {
		return makeQueryClient();
	}

	browserQueryClient ??= makeQueryClient();
	return browserQueryClient;
}

export function makeTRPCClient() {
	const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL?.replace(/\/$/, "");
	if (!serverUrl) throw new Error("Falta configurar NEXT_PUBLIC_SERVER_URL.");

	return createTRPCClient<AppRouter>({
		links: [
			httpBatchLink({
				url: `${serverUrl}/trpc`,
				maxItems: 10,
				fetch(url, options) {
					return fetch(url, {
						...options,
						credentials: "include",
					});
				},
			}),
		],
	});
}
