import type { Metadata } from "next";
import { ConfirmEmailForm } from "@/features/auth/ConfirmEmailForm";
import { getTextTranslator } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getTextTranslator();
  return { title: text("Verify your email address"), robots: { index: false, follow: false } };
}

export default function ConfirmEmailPage() {
  return <ConfirmEmailForm />;
}