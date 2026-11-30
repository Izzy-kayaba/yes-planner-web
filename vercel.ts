// Set only in the Production project on a plan that supports minute-level schedules.
export const config =
  process.env.RELEASE_EMAIL_VERCEL_CRON === "true"
    ? { crons: [{ path: "/api/v1/release-emails/worker", schedule: "* * * * *" }] }
    : {};
