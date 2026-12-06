import { requirePageRole } from "@/lib/auth/session";
import { getLumiAccess } from "@/lib/assistant/access";
import { LumiAssistant } from "@/features/assistant/LumiAssistant";

export const metadata = { title: "AI assistant · Yes Planner", robots: { index: false, follow: false } };

export default async function AssistantPage() {
  const session = await requirePageRole(["Couple", "Vendor", "Venue"]);
  const access = await getLumiAccess(session);

  return (
    <LumiAssistant
      configured={Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL)}
      access={access}
    />
  );
}
