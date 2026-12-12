import Link from "next/link";
import { ModeToggle } from "./mode-toggle";
import UserMenu from "./user-menu";

export default function Header() {
	return (
		<header className="rift-header">
			<div className="rift-container rift-masthead">
				<Link href="/" aria-label="Rift Calendar" className="rift-wordmark">
					<span>Rift</span>
					<span className="rift-wordmark-slash" aria-hidden="true" />
					<span>Calendar</span>
				</Link>
				<div className="flex items-center gap-1.5">
					<ModeToggle />
					<UserMenu />
				</div>
			</div>
		</header>
	);
}
