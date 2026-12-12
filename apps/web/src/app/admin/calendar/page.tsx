import type { Metadata } from "next";
import EditorialCalendar from "./editorial-calendar";

export const metadata: Metadata = {
	title: "Carga editorial",
	robots: { index: false, follow: false },
};

export default function EditorialCalendarPage() {
	return <EditorialCalendar />;
}
