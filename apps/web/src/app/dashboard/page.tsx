import type { Metadata } from "next";
import Dashboard from "./dashboard";

export const metadata: Metadata = {
	title: "Mi cuenta",
};

export default function DashboardPage() {
	return <Dashboard />;
}
