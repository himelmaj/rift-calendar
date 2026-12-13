"use client";

import { Button } from "@clr/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@clr/ui/components/dropdown-menu";
import { GearIcon } from "@phosphor-icons/react/dist/ssr";
import { useTheme } from "next-themes";

export function ModeToggle() {
	const { resolvedTheme, setTheme } = useTheme();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label="Configuración"
				render={<Button variant="ghost" />}
			>
				<GearIcon data-icon="inline-start" />
				<span className="hidden sm:inline">Configuración</span>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="min-w-36">
				<DropdownMenuGroup>
					<DropdownMenuLabel>Apariencia</DropdownMenuLabel>
					<DropdownMenuRadioGroup
						aria-label="Tema"
						value={resolvedTheme}
						onValueChange={setTheme}
					>
						<DropdownMenuRadioItem value="light" closeOnClick>
							Claro
						</DropdownMenuRadioItem>
						<DropdownMenuRadioItem value="dark" closeOnClick>
							Oscuro
						</DropdownMenuRadioItem>
					</DropdownMenuRadioGroup>
				</DropdownMenuGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
