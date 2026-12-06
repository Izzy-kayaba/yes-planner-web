import { redirect } from "next/navigation";

// Keep older profile-completion links pointed at the single onboarding workflow.
export default function CompleteProfilePage() {
  redirect("/onboarding");
}
