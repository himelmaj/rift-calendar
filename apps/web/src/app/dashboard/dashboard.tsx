"use client";

import { Button } from "@clr/ui/components/button";
import { Skeleton } from "@clr/ui/components/skeleton";
import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { authClient, useAuthMethods } from "@/lib/auth-client";

function RiotConnection({
	userId,
	linkFailed,
}: {
	userId: string;
	linkFailed: boolean;
}) {
	const { data: methods } = useAuthMethods();
	const accounts = useQuery({
		queryKey: ["auth", "accounts", userId],
		enabled: Boolean(methods?.linkRiot || methods?.riot),
		queryFn: async () => {
			const { data, error } = await authClient.listAccounts();
			if (error)
				throw new Error("No se pudieron consultar las cuentas vinculadas.");
			return data;
		},
	});
	const [failure, setFailure] = useState("");
	const linkRiot = useMutation({
		mutationFn: () => {
			const origin = window.location.origin;
			return authClient.linkSocial({
				provider: "riot",
				callbackURL: `${origin}/dashboard`,
				errorCallbackURL: `${origin}/dashboard?error=riot`,
			});
		},
		onMutate: () => setFailure(""),
		onSuccess: ({ error }) => {
			if (error) setFailure("No se pudo vincular la cuenta Riot.");
		},
		onError: () => setFailure("No se pudo conectar con Riot."),
	});

	if (accounts.data?.some(({ providerId }) => providerId === "riot")) {
		return (
			<p className="text-muted-foreground text-sm">Cuenta Riot vinculada</p>
		);
	}

	return (
		<>
			{methods?.linkRiot && accounts.isSuccess && (
				<Button
					type="button"
					variant="outline"
					disabled={linkRiot.isPending}
					onClick={() => linkRiot.mutate()}
				>
					{linkRiot.isPending ? "Conectando…" : "Vincular cuenta Riot"}
				</Button>
			)}
			{(failure || linkFailed) && (
				<p role="alert" className="text-destructive text-sm">
					{failure || "No se pudo vincular la cuenta Riot."}
				</p>
			)}
		</>
	);
}

export default function Dashboard({ linkFailed }: { linkFailed: boolean }) {
	const { data: session, isPending } = authClient.useSession();
	return (
		<main className="mx-auto w-full max-w-md px-5 py-12 sm:py-20">
			<div className="bg-card grid gap-5 rounded-xl border p-6 sm:p-8">
				<h1 className="text-2xl font-semibold tracking-tight text-balance">
					Mi cuenta
				</h1>
				{isPending && (
					<Skeleton className="h-20 w-full" aria-label="Cargando cuenta" />
				)}
				{!isPending && !session && (
					<Button nativeButton={false} render={<Link href="/login" />}>
						Entrar
					</Button>
				)}
				{session && (
					<>
						<div className="grid gap-1">
							<p className="font-medium wrap-anywhere">{session.user.name}</p>
							{!session.user.email.endsWith(".invalid") && (
								<p className="text-muted-foreground text-sm break-all">
									{session.user.email}
								</p>
							)}
						</div>
						<RiotConnection userId={session.user.id} linkFailed={linkFailed} />
						<Link href="/" className="text-sm underline underline-offset-4">
							Volver al calendario
						</Link>
					</>
				)}
			</div>
		</main>
	);
}
