"use client";

import { Button } from "@clr/ui/components/button";
import { Skeleton } from "@clr/ui/components/skeleton";
import Link from "next/link";

import { authClient } from "@/lib/auth-client";

export default function Dashboard() {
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
							<p className="text-muted-foreground text-sm break-all">
								{session.user.email}
							</p>
						</div>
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
