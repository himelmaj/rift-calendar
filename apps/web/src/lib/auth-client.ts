import { useQuery } from "@tanstack/react-query";
import { createAuthClient } from "better-auth/react";
import { z } from "zod";

const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL?.replace(/\/$/, "");
if (!serverUrl) throw new Error("Falta configurar NEXT_PUBLIC_SERVER_URL.");

export const authClient = createAuthClient({
	baseURL: serverUrl,
});

export const editorialEndpoint = `${serverUrl}/api/editorial`;

export function useEditorialAccess(userId: string | undefined) {
	return useQuery({
		queryKey: ["calendar", "editorial-permission", userId],
		enabled: Boolean(userId),
		queryFn: async ({ signal }) => {
			try {
				return (
					await fetch(editorialEndpoint, { credentials: "include", signal })
				).ok;
			} catch {
				return false;
			}
		},
	});
}

const authMethods = z.object({
	emailPassword: z.boolean(),
	emailSignUp: z.boolean(),
	riot: z.boolean(),
	linkRiot: z.boolean(),
	emailRecovery: z.boolean(),
});

export function useAuthMethods() {
	return useQuery({
		queryKey: ["auth", "methods"],
		queryFn: async ({ signal }) => {
			const response = await fetch(`${serverUrl}/api/auth/methods`, { signal });
			if (!response.ok) throw new Error("No se pudo consultar el acceso.");
			return authMethods.parse(await response.json());
		},
		staleTime: 60_000,
	});
}
