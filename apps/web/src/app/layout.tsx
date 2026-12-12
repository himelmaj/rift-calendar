import type { Metadata } from "next";
import "../index.css";
import Header from "@/components/header";
import Providers from "@/components/providers";
import "@fontsource/barlow-condensed/latin-400.css";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";

export const metadata: Metadata = {
	title: "Rift Calendar · LoL Esports",
	description:
		"Calendario de competiciones de League of Legends y de tus equipos favoritos.",
};

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="es" suppressHydrationWarning>
			<body className="antialiased">
				<Providers>
					<Header />
					{children}
				</Providers>
			</body>
		</html>
	);
}
