import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";

process.env.NODE_ENV = "test";
process.env.RESEND_API_KEY = "captured-test-key";
process.env.AUTH_EMAIL_FROM = "Yes Planner <no-reply@example.test>";
process.env.EMAIL_BRAND_NAME = "Yes Planner";

const {
  EmailDeliveryError,
  sendPasswordResetEmail,
  sendPlatformStaffInvitationEmail,
  sendVerificationEmail,
  sendSignupWelcomeEmail,
  sendVendorConnectionRequestEmail,
} = await import("../../lib/email.ts");

const originalFetch = globalThis.fetch;
let requests = [];

function installFetch(
  handler = () => new Response(JSON.stringify({ id: "captured-id" }), { status: 200 }),
) {
  requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push({ url: String(url), init, body: JSON.parse(init.body) });
    return handler(url, init);
  };
}

function clearTemplateConfiguration() {
  delete process.env.RESEND_VERIFICATION_TEMPLATE_ID;
  delete process.env.RESEND_PASSWORD_RESET_TEMPLATE_ID;
  delete process.env.RESEND_PLATFORM_INVITATION_TEMPLATE_ID;
  delete process.env.RESEND_WELCOME_COUPLE_TEMPLATE_ID;
  delete process.env.RESEND_WELCOME_VENDOR_TEMPLATE_ID;
  delete process.env.RESEND_WELCOME_VENUE_TEMPLATE_ID;
  delete process.env.RESEND_VENDOR_CONNECTION_REQUEST_TEMPLATE_ID;
  process.env.WELCOME_EMAIL_REPLY_TO = "help@example.test";
  process.env.NEXT_PUBLIC_SITE_URL = "https://staging.example.test";
}

beforeEach(() => {
  clearTemplateConfiguration();
  installFetch();
});

after(() => {
  globalThis.fetch = originalFetch;
  delete process.env.RESEND_API_KEY;
  delete process.env.AUTH_EMAIL_FROM;
  delete process.env.EMAIL_BRAND_NAME;
});

test("verification hosted template receives the exact recipient and VERIFY_URL", async () => {
  process.env.RESEND_VERIFICATION_TEMPLATE_ID = "verify-template-alias";
  const url = "http://localhost:3000/api/auth/verify-email?token=disposable-verification-token";

  await sendVerificationEmail("couple@example.test", url);

  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].body.to, ["couple@example.test"]);
  assert.deepEqual(requests[0].body.template, {
    id: "verify-template-alias",
    variables: { VERIFY_URL: url },
  });
  assert.equal("subject" in requests[0].body, false);
  assert.equal("html" in requests[0].body, false);
  assert.equal("text" in requests[0].body, false);
});

test("password reset hosted template receives the exact RESET_URL", async () => {
  process.env.RESEND_PASSWORD_RESET_TEMPLATE_ID = "reset-template-id";
  const url = "http://localhost:3000/reset-password?token=disposable-reset-token";

  await sendPasswordResetEmail("couple@example.test", url);

  assert.deepEqual(requests[0].body.template, {
    id: "reset-template-id",
    variables: { RESET_URL: url },
  });
  assert.deepEqual(requests[0].body.to, ["couple@example.test"]);
});

test("platform invitation hosted template receives all exact variables", async () => {
  process.env.RESEND_PLATFORM_INVITATION_TEMPLATE_ID = "staff-invite-template";
  const url = "http://localhost:3000/platform-invite/disposable-invitation-token";

  await sendPlatformStaffInvitationEmail(
    "staff@example.test",
    "A Yes Planner administrator",
    "admin",
    url,
  );

  assert.deepEqual(requests[0].body.template, {
    id: "staff-invite-template",
    variables: {
      INVITER_NAME: "A Yes Planner administrator",
      ROLE: "admin",
      INVITATION_URL: url,
    },
  });
  assert.deepEqual(requests[0].body.to, ["staff@example.test"]);
});

test("all fixed senders preserve the original inline subjects, copy, and links when unset", async () => {
  const verificationUrl = "http://localhost:3000/verify?token=inline-verification";
  const resetUrl = "http://localhost:3000/reset?token=inline-reset";
  const invitationUrl = "http://localhost:3000/platform-invite/inline-invitation";

  await sendVerificationEmail("couple@example.test", verificationUrl);
  await sendPasswordResetEmail("couple@example.test", resetUrl);
  await sendPlatformStaffInvitationEmail("staff@example.test", "Izzy", "moderator", invitationUrl);

  assert.equal(requests.length, 3);
  assert.deepEqual(
    requests.map(({ body }) => ({ to: body.to, subject: body.subject })),
    [
      { to: ["couple@example.test"], subject: "Verify your Yes Planner email" },
      { to: ["couple@example.test"], subject: "Reset your Yes Planner password" },
      { to: ["staff@example.test"], subject: "You are invited to join Yes Planner" },
    ],
  );
  assert.match(
    requests[0].body.text,
    /Confirm your email address to secure your account and connect sign-in methods\./,
  );
  assert.match(
    requests[0].body.text,
    new RegExp(verificationUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
  assert.match(requests[1].body.text, /This link expires in one hour\./);
  assert.match(requests[1].body.text, new RegExp(resetUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(
    requests[2].body.text,
    /Izzy invited you to join Yes Planner as a moderator\. This invitation expires in 7 days\./,
  );
  assert.match(
    requests[2].body.text,
    new RegExp(invitationUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
  assert.equal("template" in requests[0].body, false);
  assert.equal("template" in requests[1].body, false);
  assert.equal("template" in requests[2].body, false);
});

test("a configured provider rejection is terminal and does not expose the response body", async () => {
  process.env.RESEND_VERIFICATION_TEMPLATE_ID = "verify-template-alias";
  installFetch(
    () => new Response("secret provider detail and recipient@example.test", { status: 422 }),
  );

  await assert.rejects(
    () =>
      sendVerificationEmail(
        "recipient@example.test",
        "http://localhost:3000/verify?token=secret-token",
      ),
    (error) => {
      assert.ok(error instanceof EmailDeliveryError);
      assert.equal(error.kind, "provider_rejected");
      assert.equal(error.status, 422);
      assert.doesNotMatch(
        error.message,
        /secret provider detail|recipient@example\.test|secret-token/,
      );
      return true;
    },
  );
  assert.equal(requests.length, 1);
});

test("an uncertain transport result is terminal and does not retry or fall back", async () => {
  process.env.RESEND_PASSWORD_RESET_TEMPLATE_ID = "reset-template-id";
  installFetch(() => {
    throw new Error("socket reset with secret token");
  });

  await assert.rejects(
    () =>
      sendPasswordResetEmail(
        "recipient@example.test",
        "http://localhost:3000/reset?token=secret-token",
      ),
    (error) => {
      assert.ok(error instanceof EmailDeliveryError);
      assert.equal(error.kind, "delivery_unknown");
      assert.doesNotMatch(error.message, /socket reset|secret-token|recipient@example\.test/);
      return true;
    },
  );
  assert.equal(requests.length, 1);
});

test("all three hosted welcome emails receive the right workspace and reply-to", async () => {
  process.env.RESEND_WELCOME_COUPLE_TEMPLATE_ID = "yes-planner-welcome-couples";
  process.env.RESEND_WELCOME_VENDOR_TEMPLATE_ID = "yes-planner-welcome-vendors";
  process.env.RESEND_WELCOME_VENUE_TEMPLATE_ID = "yes-planner-welcome-venues";
  for (const account of ["Couple", "Vendor", "Venue"]) {
    await sendSignupWelcomeEmail("account@example.test", account);
  }
  assert.deepEqual(
    requests.map(({ body }) => [body.template.id, body.template.variables.WORKSPACE_URL]),
    [
      ["yes-planner-welcome-couples", "https://staging.example.test/dashboard"],
      ["yes-planner-welcome-vendors", "https://staging.example.test/vendor"],
      ["yes-planner-welcome-venues", "https://staging.example.test/vendor"],
    ],
  );
  assert.ok(
    requests.every(({ body }) => body.reply_to === "help@example.test" && !("html" in body)),
  );
});

test("a welcome without a hosted template uses the inline copy", async () => {
  await sendSignupWelcomeEmail("account@example.test", "Venue");
  assert.equal(requests[0].body.reply_to, "help@example.test");
  assert.match(requests[0].body.text, /https:\/\/staging\.example\.test\/vendor/);
  assert.equal("template" in requests[0].body, false);
});

test("vendor connection requests use the approved event and one workspace link", async () => {
  await sendVendorConnectionRequestEmail("vendor@example.test", "Sam & Jo", "Photography");
  assert.match(requests[0].body.html, /Sam &amp; Jo/);
  assert.match(requests[0].body.text, /View requests: https:\/\/staging\.example\.test\/vendor/);
  process.env.RESEND_VENDOR_CONNECTION_REQUEST_TEMPLATE_ID =
    "yes-planner-vendor-connection-request";
  await sendVendorConnectionRequestEmail("vendor@example.test", "Sam & Jo", "Photography");
  assert.deepEqual(requests[1].body.template, {
    id: "yes-planner-vendor-connection-request",
    variables: {
      COUPLE_NAME: "Sam & Jo",
      SERVICE: "Photography",
      REQUESTS_URL: "https://staging.example.test/vendor",
    },
  });
});
