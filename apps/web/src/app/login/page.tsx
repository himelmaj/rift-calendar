import type { Metadata } from "next";
import LoginForm from "./login-form";

export const metadata: Metadata = {
	title: "Acceso",
	referrer: "no-referrer",
};

export default async function LoginPage({
	searchParams,
}: {
	searchParams: Promise<{ error?: string }>;
}) {
	const { error } = await searchParams;
	return <LoginForm callbackFailed={typeof error === "string"} />;
}
