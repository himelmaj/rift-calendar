import type { Metadata } from "next";
import LoginForm from "./login-form";

export const metadata: Metadata = {
	title: "Acceso",
	referrer: "no-referrer",
};

export default async function LoginPage({
	searchParams,
}: {
	searchParams: Promise<{ view?: string; token?: string; error?: string }>;
}) {
	const { view, token, error } = await searchParams;
	return (
		<LoginForm
			key={view ?? "signIn"}
			view={view}
			token={token}
			callbackFailed={typeof error === "string"}
		/>
	);
}
