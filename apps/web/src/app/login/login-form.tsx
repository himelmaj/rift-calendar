"use client";

import { Button } from "@clr/ui/components/button";
import { Input } from "@clr/ui/components/input";
import { Label } from "@clr/ui/components/label";
import { Skeleton } from "@clr/ui/components/skeleton";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { authClient, useAuthMethods } from "@/lib/auth-client";

const titles = {
	signIn: "Entrar",
	signUp: "Crear cuenta",
	recover: "Recuperar contraseña",
	reset: "Nueva contraseña",
} as const;

const actions = {
	...titles,
	recover: "Enviar enlace",
	reset: "Guardar contraseña",
};

type Mode = keyof typeof titles;
type Outcome =
	| { href: "/" | "/login?view=updated" }
	| { notice: string }
	| { error: string };

function selectMode(
	view: string | undefined,
	token: string | undefined,
	callbackFailed: boolean,
	methods: ReturnType<typeof useAuthMethods>["data"],
): Mode {
	if (view === "signUp" && methods?.emailSignUp) return "signUp";
	if (view === "recover" && methods?.emailRecovery) return "recover";
	if (view === "reset" && methods?.emailRecovery && token && !callbackFailed)
		return "reset";
	return "signIn";
}

async function submitCredentials(
	mode: Mode,
	form: FormData,
	token?: string,
): Promise<Outcome> {
	const email = String(form.get("email") ?? "").trim();
	const password = String(form.get("password") ?? "");
	const origin = window.location.origin;

	switch (mode) {
		case "recover": {
			const { error } = await authClient.requestPasswordReset({
				email,
				redirectTo: `${origin}/login?view=reset`,
			});
			return error
				? { error: "No se pudo enviar el enlace. Inténtalo de nuevo." }
				: {
						notice: "Si existe una cuenta con ese correo, recibirás un enlace.",
					};
		}
		case "reset": {
			const { error } = await authClient.resetPassword({
				token,
				newPassword: password,
			});
			return error
				? { error: "No se pudo guardar la contraseña. Pide un enlace nuevo." }
				: { href: "/login?view=updated" };
		}
		case "signUp": {
			const { data, error } = await authClient.signUp.email({
				name: String(form.get("name") ?? "").trim(),
				email,
				password,
				callbackURL: `${origin}/login?view=verified`,
			});
			if (error)
				return {
					error:
						"No se pudo crear la cuenta. Revisa los datos o intenta entrar.",
				};
			return data?.token
				? { href: "/" }
				: { notice: "Revisa tu correo para verificar la cuenta." };
		}
		case "signIn": {
			const { error } = await authClient.signIn.email({
				email,
				password,
				callbackURL: `${origin}/`,
			});
			if (error?.code === "EMAIL_NOT_VERIFIED")
				return { error: "Verifica tu correo antes de entrar." };
			return error
				? { error: "Revisa el correo y la contraseña." }
				: { href: "/" };
		}
	}
}

async function startRiotSignIn() {
	const origin = window.location.origin;
	return authClient.signIn.social({
		provider: "riot",
		callbackURL: `${origin}/`,
		errorCallbackURL: `${origin}/login?error=riot`,
	});
}

function CredentialFields({ mode }: { mode: Mode }) {
	return (
		<>
			{mode === "signUp" && (
				<div className="grid gap-2">
					<Label htmlFor="auth-name" className="text-muted-foreground text-xs">
						Nombre
					</Label>
					<Input
						id="auth-name"
						name="name"
						autoComplete="name"
						minLength={2}
						maxLength={100}
						required
					/>
				</div>
			)}
			{mode !== "reset" && (
				<div className="grid gap-2">
					<Label htmlFor="auth-email" className="text-muted-foreground text-xs">
						Correo electrónico
					</Label>
					<Input
						id="auth-email"
						name="email"
						type="email"
						autoComplete="email"
						required
					/>
				</div>
			)}
			{mode !== "recover" && (
				<div className="grid gap-2">
					<Label
						htmlFor="auth-password"
						className="text-muted-foreground text-xs"
					>
						Contraseña
					</Label>
					<Input
						id="auth-password"
						name="password"
						type="password"
						autoComplete={
							mode === "signIn" ? "current-password" : "new-password"
						}
						minLength={mode === "signIn" ? undefined : 10}
						maxLength={128}
						required
					/>
				</div>
			)}
		</>
	);
}

export default function LoginForm({
	view,
	token,
	callbackFailed,
}: {
	view?: string;
	token?: string;
	callbackFailed: boolean;
}) {
	const router = useRouter();
	const {
		data: methods,
		isPending: loadingMethods,
		refetch,
	} = useAuthMethods();
	const [notice, setNotice] = useState("");
	const [formError, setFormError] = useState("");
	const mode = selectMode(view, token, callbackFailed, methods);
	const credentials = useMutation({
		mutationFn: (form: FormData) => submitCredentials(mode, form, token),
		onMutate() {
			setNotice("");
			setFormError("");
		},
		onSuccess(outcome) {
			if ("error" in outcome) setFormError(outcome.error);
			if ("notice" in outcome) setNotice(outcome.notice);
			if ("href" in outcome) router.replace(outcome.href);
		},
		onError: () => setFormError("No se pudo conectar. Inténtalo de nuevo."),
	});
	const riot = useMutation({
		mutationFn: startRiotSignIn,
		onMutate: () => setFormError(""),
		onSuccess: ({ error }) => {
			if (error) setFormError("No se pudo iniciar sesión con Riot.");
		},
		onError: () => setFormError("No se pudo conectar con Riot."),
	});
	const isSubmitting = credentials.isPending || riot.isPending;
	const callbackError =
		view === "reset"
			? "El enlace ha caducado o no es válido."
			: "No se pudo completar el acceso.";
	const successMessage =
		view === "verified" ? "Correo verificado. Ya puedes entrar." : notice;

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		credentials.mutate(new FormData(event.currentTarget));
	}

	return (
		<main className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
			<div className="border-border bg-background grid gap-6 border p-6 sm:p-8">
				<h1 className="text-xl font-medium tracking-tight text-balance">
					{titles[mode]}
				</h1>
				{loadingMethods && (
					<Skeleton
						className="h-28 w-full"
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
				{methods?.emailPassword && (
					<form
						onSubmit={submit}
						className="grid gap-4"
						aria-busy={isSubmitting}
					>
						<CredentialFields mode={mode} />
						<Button type="submit" disabled={isSubmitting}>
							{isSubmitting ? "Un momento…" : actions[mode]}
						</Button>
					</form>
				)}
				{methods?.riot && mode === "signIn" && (
					<Button
						type="button"
						variant={methods.emailPassword ? "outline" : "default"}
						disabled={isSubmitting}
						onClick={() => riot.mutate()}
					>
						Entrar con Riot
					</Button>
				)}
				{(formError || callbackFailed) && (
					<p role="alert" className="text-destructive text-sm">
						{formError || callbackError}
					</p>
				)}
				{(successMessage || view === "updated") && (
					<p role="status" className="text-muted-foreground text-sm">
						{successMessage || "Contraseña actualizada. Ya puedes entrar."}
					</p>
				)}
				{methods?.emailPassword && (
					<div className="border-border text-muted-foreground flex flex-wrap gap-x-4 gap-y-2 border-t pt-4 text-sm">
						{mode === "signIn" ? (
							<>
								{methods.emailSignUp && (
									<Link
										className="hover:text-foreground underline underline-offset-4 transition-colors"
										href="/login?view=signUp"
									>
										Crear cuenta
									</Link>
								)}
								{methods.emailRecovery && (
									<Link
										className="hover:text-foreground underline underline-offset-4 transition-colors"
										href="/login?view=recover"
									>
										Olvidé mi contraseña
									</Link>
								)}
							</>
						) : (
							<Link
								className="hover:text-foreground underline underline-offset-4 transition-colors"
								href="/login"
							>
								Volver a entrar
							</Link>
						)}
					</div>
				)}
			</div>
		</main>
	);
}
