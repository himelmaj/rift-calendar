"use client";

import { Button } from "@clr/ui/components/button";
import { MoonIcon, SunIcon } from "@phosphor-icons/react/dist/ssr";
import { useTheme } from "next-themes";

export function ModeToggle() {
	const { resolvedTheme, setTheme } = useTheme();

	return (
		<Button
			variant="ghost"
			size="icon"
			aria-label="Cambiar tema"
			onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
		>
			<SunIcon className="hidden dark:block" aria-hidden="true" />
			<MoonIcon className="block dark:hidden" aria-hidden="true" />
		</Button>
	);
}
