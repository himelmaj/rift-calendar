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
			<div className="border-border border-t pt-4">
				<p className="text-muted-foreground text-sm">Cuenta Riot vinculada</p>
			</div>
		);
	}

	const canLink = Boolean(methods?.linkRiot && accounts.isSuccess);
	const hasError = Boolean(failure || linkFailed);
	if (!canLink && !hasError) return null;

	return (
		<div className="border-border grid gap-3 border-t pt-4">
			{canLink && (
				<Button
					type="button"
					variant="outline"
					disabled={linkRiot.isPending}
					onClick={() => linkRiot.mutate()}
				>
					{linkRiot.isPending ? "Conectando…" : "Vincular cuenta Riot"}
				</Button>
			)}
			{hasError && (
				<p role="alert" className="text-destructive text-sm">
					{failure || "No se pudo vincular la cuenta Riot."}
				</p>
			)}
		</div>
	);
}

export default function Dashboard({ linkFailed }: { linkFailed: boolean }) {
	const { data: session, isPending } = authClient.useSession();
	return (
		<main className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
			<div className="border-border bg-background grid gap-6 border p-6 sm:p-8">
				<h1 className="text-xl font-medium tracking-tight text-balance">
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
						<div className="border-border border-t pt-4">
							<Link
								href="/"
								className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-4 transition-colors"
							>
								Volver al calendario
							</Link>
						</div>
					</>
				)}
			</div>
		</main>
	);
}
