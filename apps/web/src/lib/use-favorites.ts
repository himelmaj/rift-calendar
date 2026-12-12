"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth-client";
import { useTRPC, useTRPCClient } from "@/utils/trpc";

const storageKey = "rift:favorites";
const storageEvent = "rift:favorites-changed";
const empty: string[] = [];

function subscribe(listener: () => void) {
	window.addEventListener("storage", listener);
	window.addEventListener(storageEvent, listener);
	return () => {
		window.removeEventListener("storage", listener);
		window.removeEventListener(storageEvent, listener);
	};
}

function read() {
	try {
		return window.localStorage.getItem(storageKey) ?? "[]";
	} catch {
		return "[]";
	}
}

function parse(value: string) {
	try {
		const ids: unknown = JSON.parse(value);
		return Array.isArray(ids)
			? [...new Set(ids.filter((id): id is string => typeof id === "string"))]
			: empty;
	} catch {
		return empty;
	}
}

function write(ids: string[]) {
	try {
		if (ids.length)
			window.localStorage.setItem(storageKey, JSON.stringify(ids));
		else window.localStorage.removeItem(storageKey);
		window.dispatchEvent(new Event(storageEvent));
	} catch {
		// The browser may disable access to local storage.
	}
}

export function useFavorites(teamIds: Set<string> | undefined) {
	const localSnapshot = useSyncExternalStore(subscribe, read, () => "[]");
	const local = parse(localSnapshot);
	const { data: session } = authClient.useSession();
	const userId = session?.user.id;
	const trpc = useTRPC();
	const rpc = useTRPCClient();
	const client = useQueryClient();
	const queryKey = ["favorite-teams", userId] as const;
	const remote = useQuery({
		queryKey,
		queryFn: () => rpc.favorites.list.query(),
		enabled: Boolean(userId),
	});
	const merge = useMutation(trpc.favorites.merge.mutationOptions({ retry: 1 }));
	const set = useMutation(trpc.favorites.set.mutationOptions());
	const attempted = useRef("");
	const mergeKey =
		userId && remote.isSuccess && teamIds && local.length > 0
			? `${userId}:${localSnapshot}`
			: "";
	const { mutate: mergeFavorites } = merge;

	useEffect(() => {
		if (!mergeKey) {
			attempted.current = "";
			return;
		}
		if (attempted.current === mergeKey) return;
		attempted.current = mergeKey;
		const ids = parse(localSnapshot).filter((id) => teamIds?.has(id));
		if (!ids.length) return;
		const mergedIds = new Set(ids);
		mergeFavorites(
			{ teamIds: ids },
			{
				onSuccess(merged) {
					client.setQueryData(["favorite-teams", userId], merged);
					write(parse(read()).filter((id) => !mergedIds.has(id)));
				},
			},
		);
	}, [client, localSnapshot, mergeFavorites, mergeKey, teamIds, userId]);

	function toggle(teamId: string) {
		if (!userId) {
			const current = parse(read());
			write(
				current.includes(teamId)
					? current.filter((id) => id !== teamId)
					: [...current, teamId],
			);
			return;
		}

		const followed = !(remote.data ?? empty).includes(teamId);
		set.mutate(
			{ teamId, followed },
			{
				onSuccess() {
					client.setQueryData<string[]>(queryKey, (ids = []) =>
						followed
							? [...new Set([...ids, teamId])]
							: ids.filter((id) => id !== teamId),
					);
				},
			},
		);
	}

	return {
		ids: userId ? (remote.data ?? empty) : local,
		toggle,
		busy:
			Boolean(userId) &&
			(!remote.isSuccess || set.isPending || merge.isPending),
		error: Boolean(userId) && (remote.isError || set.isError || merge.isError),
	};
}
