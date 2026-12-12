import type { Metadata } from "next";
import Dashboard from "./dashboard";

export const metadata: Metadata = {
	title: "Mi cuenta",
};

export default async function DashboardPage({
	searchParams,
}: {
	searchParams: Promise<{ error?: string }>;
}) {
	const { error } = await searchParams;
	return <Dashboard linkFailed={typeof error === "string"} />;
}
