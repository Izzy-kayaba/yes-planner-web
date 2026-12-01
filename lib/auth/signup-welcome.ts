export const welcomeCopy = {
  Couple: {
    subject: "Welcome to Yes Planner! How’s the planning going?",
    welcome: "Congratulations on your engagement, and welcome to Yes Planner!",
    benefit:
      "Yes Planner gives you one place to organise your wedding, from your guest list and budget to finding the people who’ll help bring it together. It will always be free for couples.",
    feedback:
      "Take a look around and try it with something you’re planning this week. Then reply and tell us how it went. What was helpful? Where did you get stuck? Is there a feature you wish you had?",
    referral:
      "If you know another couple planning their wedding, feel free to share Yes Planner with them.",
    action: "Explore your wedding workspace",
    path: "/dashboard",
  },
  Vendor: {
    subject: "Welcome to Yes Planner! Let’s help couples find your work",
    welcome: "Thanks for registering your business, and welcome to Yes Planner!",
    benefit:
      "Yes Planner gives you a place to showcase your work so couples can discover what you offer as they decide who to work with.",
    feedback:
      "Take a look around, especially at how your business appears to couples. Then reply and tell us how it went. Was anything hard to set up or find? What would you like to show couples that you can’t show today?",
    referral:
      "If you know another wedding vendor whose work couples should see, feel free to recommend Yes Planner. More vendors give couples more choice.",
    action: "Explore your vendor workspace",
    path: "/vendor",
  },
  Venue: {
    subject: "Welcome to Yes Planner! We’d love your venue’s feedback",
    welcome: "Thanks for registering your venue, and welcome to Yes Planner!",
    benefit:
      "We’re building Yes Planner to help couples discover wedding spaces, understand what makes yours different, and send enquiries with enough detail for you to respond.",
    feedback:
      "Take a look around, especially at how your venue appears to couples. Then reply and tell us how it went. What would you like couples to see on your listing? What information would make their enquiries more useful?",
    referral:
      "If you know another wedding venue that would be a good fit, feel free to share Yes Planner with them. More venues give couples a better chance of finding the right space.",
    action: "Explore your venue workspace",
    path: "/vendor",
  },
} as const;

export type WelcomeAccountType = keyof typeof welcomeCopy;

export function welcomeContent(accountType: WelcomeAccountType) {
  const copy = welcomeCopy[accountType];
  const origin =
    "Yes Planner started when a couple planning their own wedding found themselves juggling separate spreadsheets for their guest list, budget and suppliers. They built one place to bring it all together, then opened it to everyone when they realised other couples were facing the same problem.";
  return {
    subject: copy.subject,
    action: copy.action,
    path: copy.path,
    message: [
      "Hi there,",
      copy.welcome,
      origin,
      copy.benefit,
      copy.feedback,
      copy.referral,
      "Thanks for being here,\nThe Yes Planner Team",
    ].join("\n\n"),
  };
}

export function isNewSocialWelcomeRegistration(
  intent: string | undefined,
  createdAt: unknown,
  now = Date.now(),
): boolean {
  const match = /^register:(?:google|facebook):(\d+)$/.exec(intent ?? "");
  const started = Number(match?.[1]);
  const created = createdAt instanceof Date ? createdAt.getTime() : Number.NaN;
  return started <= created && created <= now && now - started <= 10 * 60 * 1000;
}

export async function deliverSignupWelcome(
  input: { email: string; accountType: WelcomeAccountType },
  dependencies: {
    claim(): Promise<boolean>;
    send(): Promise<void>;
    finish(status: "sent" | "failed"): Promise<void>;
    report(error: unknown): void;
  },
) {
  // Social providers can synthesize an address when the account has no mailbox.
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email) || email.endsWith(".invalid")) return;
  try {
    if (!(await dependencies.claim())) return;
    try {
      await dependencies.send();
    } catch (error) {
      await dependencies.finish("failed");
      throw error;
    }
    await dependencies.finish("sent");
  } catch (error) {
    dependencies.report(error);
  }
}
