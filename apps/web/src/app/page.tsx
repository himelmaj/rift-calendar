import { connection } from "next/server";
import Calendar from "@/components/calendar";
import { dateInZone } from "@/lib/calendar-dates";

export default async function Home() {
	await connection();
	const initialDay = dateInZone(new Date(), "UTC");
	return <Calendar initialDay={initialDay} />;
}
