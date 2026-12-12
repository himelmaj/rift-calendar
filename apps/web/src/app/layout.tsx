import type { Metadata } from "next";
import localFont from "next/font/local";
import "../index.css";
import Header from "@/components/header";
import Providers from "@/components/providers";

const areal = localFont({
	src: "./ABCArealSuperfamilyVariable.woff2",
	weight: "400 700",
	display: "swap",
	adjustFontFallback: "Arial",
	variable: "--font-areal",
});

export const metadata: Metadata = {
	title: "Rift Calendar · LoL Esports",
	description:
		"Calendario de competiciones de League of Legends y de tus equipos favoritos.",
};

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html className={areal.variable} lang="es" suppressHydrationWarning>
			<body className="antialiased">
				<Providers>
					<Header />
					{children}
				</Providers>
			</body>
		</html>
	);
}
