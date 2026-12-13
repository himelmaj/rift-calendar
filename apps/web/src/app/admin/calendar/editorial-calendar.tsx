"use client";

import { Button } from "@clr/ui/components/button";
import { Input } from "@clr/ui/components/input";
import { Label } from "@clr/ui/components/label";
import { Skeleton } from "@clr/ui/components/skeleton";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { z } from "zod";
import {
	authClient,
	editorialEndpoint,
	useEditorialAccess,
} from "@/lib/auth-client";
import { useTRPC } from "@/utils/trpc";

const files = [
	{ name: "teams.csv", label: "Equipos" },
	{ name: "competitions.csv", label: "Competiciones" },
	{ name: "matches.csv", label: "Series" },
	{ name: "events.csv", label: "Eventos sin series publicadas (opcional)" },
] as const;
const result = z.object({
	previewId: z.string(),
	teamCount: z.number(),
	competitions: z.array(z.string()),
	matchCount: z.number(),
	eventCount: z.number(),
});
const failure = z.object({ error: z.string() });
type Preview = z.infer<typeof result>;

type Upload = {
	form: HTMLFormElement;
	inputs: FormData;
	preview: Preview | undefined;
};

async function uploadCalendar({ inputs, preview }: Upload) {
	const entries = await Promise.all(
		files.map(async ({ name }) => {
			const file = inputs.get(name);
			if (name === "events.csv" && file instanceof File && !file.name) {
				return [name, undefined] as const;
			}
			if (!(file instanceof File) || !file.size || file.size > 512 * 1024) {
				throw new Error(`${name} debe pesar entre 1 byte y 512 KB.`);
			}
			return [name, await file.text()] as const;
		}),
	);
	const action = preview ? "publish" : "preview";
	const response = await fetch(`${editorialEndpoint}/${action}`, {
		credentials: "include",
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			...Object.fromEntries(entries),
			previewId: preview?.previewId,
		}),
	});
	const body: unknown = await response.json();
	if (!response.ok)
		return { error: failure.parse(body).error, stale: response.status === 409 };
	return { preview: result.parse(body) };
}

export default function EditorialCalendar() {
	const { data: session, isPending: sessionPending } = authClient.useSession();
	const { data: allowed, isPending: permissionPending } = useEditorialAccess(
		session?.user.id,
	);
	const queryClient = useQueryClient();
	const trpc = useTRPC();
	const [preview, setPreview] = useState<Preview>();
	const [error, setError] = useState("");
	const [published, setPublished] = useState(false);
	const pending = sessionPending || (Boolean(session) && permissionPending);
	const upload = useMutation({
		mutationFn: uploadCalendar,
		onMutate() {
			setError("");
			setPublished(false);
		},
		onSuccess(outcome, submission) {
			if (outcome.error) {
				if (outcome.stale) setPreview(undefined);
				setError(outcome.error);
				return;
			}
			if (!submission.preview) {
				setPreview(outcome.preview);
				return;
			}
			submission.form.reset();
			setPreview(undefined);
			setPublished(true);
			void queryClient.invalidateQueries({ queryKey: trpc.calendar.pathKey() });
		},
		onError(issue) {
			setError(
				issue instanceof z.ZodError || issue instanceof SyntaxError
					? "No se pudo completar la carga."
					: issue.message,
			);
		},
	});
	const busy = upload.isPending;

	function reset() {
		setPreview(undefined);
		setPublished(false);
		setError("");
	}

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = event.currentTarget;
		upload.mutate({ form, inputs: new FormData(form), preview });
	}

	return (
		<main className="mx-auto w-full max-w-xl px-4 py-12">
			<div className="border-border bg-background grid gap-6 border p-6 sm:p-8">
				<h1 className="text-xl font-medium tracking-tight text-balance">
					Carga editorial
				</h1>
				{pending && (
					<Skeleton className="h-20 w-full" aria-label="Comprobando permisos" />
				)}
				{!pending && !session && (
					<Button nativeButton={false} render={<Link href="/login" />}>
						Entrar
					</Button>
				)}
				{!pending && session && !allowed && (
					<p role="status" className="text-muted-foreground text-sm">
						Tu cuenta no tiene acceso editorial.
					</p>
				)}
				{allowed && (
					<form onSubmit={submit} className="grid gap-4" aria-busy={busy}>
						<p className="text-muted-foreground text-sm">
							La publicación sustituye la carga editorial anterior.
						</p>
						{files.map(({ name, label }) => (
							<div key={name} className="grid gap-2">
								<Label htmlFor={name} className="text-muted-foreground text-xs">
									{label}
								</Label>
								<Input
									id={name}
									name={name}
									type="file"
									accept=".csv,text/csv"
									className="h-auto py-1.5"
									required={name !== "events.csv"}
									onChange={reset}
									disabled={busy}
								/>
							</div>
						))}
						{preview && (
							<div
								className="border-border bg-muted/40 grid gap-1.5 border p-3.5 text-sm"
								role="status"
							>
								<strong className="font-medium">
									{preview.matchCount} series · {preview.teamCount} equipos
									{preview.eventCount > 0 && ` · ${preview.eventCount} eventos`}
								</strong>
								<p className="text-muted-foreground wrap-anywhere">
									{preview.competitions.join(", ")}
								</p>
							</div>
						)}
						{error && (
							<p role="alert" className="text-destructive text-sm">
								{error}
							</p>
						)}
						{published && (
							<p role="status" className="text-sm">
								Calendario publicado.
							</p>
						)}
						<Button type="submit" disabled={busy}>
							{busy
								? "Un momento…"
								: preview
									? "Publicar calendario"
									: "Vista previa"}
						</Button>
					</form>
				)}
				<div className="border-border border-t pt-4">
					<Link
						href="/"
						className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-4 transition-colors"
					>
						Volver al calendario
					</Link>
				</div>
			</div>
		</main>
	);
}
