"use client";

import { Button } from "@clr/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@clr/ui/components/dropdown-menu";
import { Skeleton } from "@clr/ui/components/skeleton";
import {
	FileArrowUpIcon,
	SignOutIcon,
	UserCircleIcon,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { authClient, useEditorialAccess } from "@/lib/auth-client";

export default function UserMenu() {
	const router = useRouter();
	const { data: session, isPending } = authClient.useSession();
	const { data: editorialAccess } = useEditorialAccess(session?.user.id);

	if (isPending) {
		return <Skeleton className="h-8 w-20" />;
	}

	if (!session) {
		return (
			<Button
				variant="outline"
				nativeButton={false}
				render={<Link href="/login" />}
				className="rounded-md"
			>
				<UserCircleIcon data-icon="inline-start" />
				Entrar
			</Button>
		);
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={<Button variant="outline" className="rounded-md" />}
			>
				<UserCircleIcon data-icon="inline-start" />
				<span className="max-w-28 truncate">{session.user.name}</span>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="min-w-40">
				<DropdownMenuGroup>
					<DropdownMenuLabel>Sesión</DropdownMenuLabel>
					<DropdownMenuSeparator />
					<DropdownMenuItem
						nativeButton={false}
						render={<Link href="/dashboard" />}
					>
						<UserCircleIcon data-icon="inline-start" />
						Mi cuenta
					</DropdownMenuItem>
					{editorialAccess && (
						<DropdownMenuItem
							nativeButton={false}
							render={<Link href="/admin/calendar" />}
						>
							<FileArrowUpIcon data-icon="inline-start" />
							Carga editorial
						</DropdownMenuItem>
					)}
					<DropdownMenuItem
						onClick={async () => {
							try {
								const { error } = await authClient.signOut();
								if (error) toast.error("No se pudo cerrar la sesión.");
								else router.replace("/");
							} catch {
								toast.error("No se pudo cerrar la sesión.");
							}
						}}
					>
						<SignOutIcon data-icon="inline-start" />
						Cerrar sesión
					</DropdownMenuItem>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
