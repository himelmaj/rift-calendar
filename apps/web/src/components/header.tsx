import Link from "next/link";
import { ModeToggle } from "./mode-toggle";
import UserMenu from "./user-menu";

export default function Header() {
	return (
		<header className="border-border bg-background/85 sticky top-0 z-40 border-b backdrop-blur-md">
			<div className="mx-auto flex h-14 w-full max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
				<Link
					href="/"
					aria-label="Rift Calendar"
					className="text-foreground text-base font-medium tracking-tight transition-opacity hover:opacity-80"
				>
					Rift Calendar
				</Link>
				<div className="flex items-center gap-2">
					<ModeToggle />
					<UserMenu />
				</div>
			</div>
		</header>
	);
}
