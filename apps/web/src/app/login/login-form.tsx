"use client";

import { Button } from "@clr/ui/components/button";
import { Skeleton } from "@clr/ui/components/skeleton";
import { DiscordLogoIcon } from "@phosphor-icons/react/dist/ssr";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { authClient, useAuthMethods } from "@/lib/auth-client";

async function startDiscordSignIn() {
	const origin = window.location.origin;
	return authClient.signIn.social({
		provider: "discord",
		callbackURL: `${origin}/`,
		errorCallbackURL: `${origin}/login`,
	});
}

export default function LoginForm({
	callbackFailed,
}: {
	callbackFailed: boolean;
}) {
	const {
		data: methods,
		isPending: loadingMethods,
		refetch,
	} = useAuthMethods();
	const [formError, setFormError] = useState("");
	const signIn = useMutation({
		mutationFn: startDiscordSignIn,
		onMutate: () => setFormError(""),
		onSuccess: ({ error }) => {
			if (error) setFormError("No se pudo iniciar sesión con Discord.");
		},
		onError: () => setFormError("No se pudo conectar con Discord."),
	});

	return (
		<main className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
			<div className="border-border bg-background grid gap-6 border p-6 sm:p-8">
				<h1 className="text-xl font-medium tracking-tight text-balance">
					Entrar
				</h1>
				{loadingMethods && (
					<Skeleton
						className="h-10 w-full"
						aria-label="Cargando opciones de acceso"
					/>
				)}
				{!loadingMethods && !methods && (
					<div className="grid gap-3">
						<p role="alert" className="text-muted-foreground text-sm">
							No se pudo cargar el acceso.
						</p>
						<Button
							type="button"
							variant="outline"
							onClick={() => void refetch()}
						>
							Reintentar
						</Button>
					</div>
				)}
				{methods && !methods.discord && (
					<p role="status" className="text-muted-foreground text-sm">
						El acceso con Discord no está configurado.
					</p>
				)}
				{methods?.discord && (
					<Button
						type="button"
						disabled={signIn.isPending}
						onClick={() => signIn.mutate()}
					>
						<DiscordLogoIcon data-icon="inline-start" aria-hidden="true" />
						{signIn.isPending ? "Conectando…" : "Entrar con Discord"}
					</Button>
				)}
				{(formError || callbackFailed) && (
					<p role="alert" className="text-destructive text-sm">
						{formError || "No se pudo completar el acceso."}
					</p>
				)}
			</div>
		</main>
	);
}
