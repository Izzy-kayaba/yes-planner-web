import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { MongoClient } from "mongodb";
import {
  notesFingerprint,
  productionOrigin,
  readNotes,
  renderRelease,
} from "../../lib/releases/content.ts";
import { attemptDelivery } from "../../lib/releases/delivery.ts";
import {
  audienceDecision,
  emailFingerprint,
  providerSuppressions,
} from "../../lib/releases/recipients.ts";
import {
  productionRuntime,
  promotionEvent,
  resendEvent,
  verifyLiveDeployment,
} from "../../lib/releases/triggers.ts";
import {
  claimTestRecipient,
  previewCounts,
  reconcileDelivery,
  releaseCollections,
  rememberPromotion,
  setReleasePause,
  withReleaseLock,
} from "../../lib/releases/store.ts";

const entry = {
  type: "feature",
  change: "A shared planning list",
  benefit: "Keep tasks & deadlines together.",
};
const fr = {
  type: "feature",
  change: "Une liste partagée",
  benefit: "Retrouvez tâches et dates au même endroit.",
};
const notes = readNotes({ version: "0.2.0", en: [entry], fr: [fr] }, "0.2.0");
const now = Date.now();
const startAt = now - 60_000;
const id = "dpl_release123";
const projectId = "prj_yesplanner";
const env = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  VERCEL_PROJECT_ID: projectId,
  VERCEL_DEPLOYMENT_ID: id,
  RELEASE_EMAIL_VERCEL_PROJECT_ID: projectId,
  RELEASE_EMAIL_VERCEL_API_TOKEN: "fake-vercel",
  CRON_SECRET: "fake-cron",
};
const user = {
  email: "couple@fixture-mail.co.za",
  emailVerified: true,
  role: "Couple",
  releaseUpdates: true,
  createdAt: new Date(now - 120_000),
};

test("validates the build version, substantive notes and complete translations", () => {
  assert.equal(readNotes({ version: "0.2.0", en: [] }, "0.2.0"), null);
  assert.equal(readNotes({ version: "0.2.0", en: [entry] }, "0.2.1"), null);
  assert.equal(
    readNotes({ version: "0.2.0", en: [entry], fr: [{ ...fr, type: "fix" }] }, "0.2.0"),
    null,
  );
  assert.equal(
    readNotes(
      { version: "0.2.0", en: [{ ...entry, change: "<script>alert(1)</script>" }] },
      "0.2.0",
    ),
    null,
  );
  assert.equal(
    notesFingerprint(notes),
    notesFingerprint({ ...notes, version: "0.2.1", fr: undefined }),
  );
});

test("renders the exact subject and one production button in Verdana with readable plain text", () => {
  const english = renderRelease(notes, "en");
  assert.equal(english.subject, "What’s new in Yes Planner · v0.2.0");
  assert.match(english.html, /font-family:Verdana/);
  assert.match(english.html, /Keep tasks &amp; deadlines together/);
  assert.equal(english.html.match(/>Open Yes Planner<\/a>/g).length, 1);
  assert.ok(english.html.includes(`href="${productionOrigin}">Open Yes Planner`));
  assert.ok(english.text.includes(`Open Yes Planner: ${productionOrigin}`));
  assert.match(english.text, /A shared planning list — Keep tasks & deadlines/);
  assert.match(renderRelease(notes, "fr").html, /lang="fr".*Ouvrir Yes Planner/);
  assert.match(renderRelease({ ...notes, fr: undefined }, "fr").html, /lang="en"/);
});

test("accepts only fresh, signed production promotions from the configured Vercel project", () => {
  const event = {
    id: "evt_release",
    createdAt: new Date(now).toISOString(),
    type: "deployment.promoted",
    payload: { project: { id: projectId }, team: { id: "team_yes" }, deployment: { id } },
  };
  function check(value, signature) {
    const raw = JSON.stringify(value);
    return promotionEvent(
      raw,
      signature ?? createHmac("sha1", "secret").update(raw).digest("hex"),
      "secret",
      projectId,
      "team_yes",
      startAt,
      now,
    ).status;
  }
  assert.equal(check(event), "candidate");
  assert.equal(check(event, "bad-signature"), "unauthorized");
  for (const type of [
    "deployment.ready",
    "deployment.error",
    "deployment.canceled",
    "deployment.rollback",
  ]) {
    assert.equal(check({ ...event, type }), "ignored_event");
  }
  assert.equal(
    check({ ...event, payload: { ...event.payload, target: "staging" } }),
    "ignored_deployment",
  );
  assert.equal(
    check({ ...event, payload: { ...event.payload, project: { id: "other" } } }),
    "ignored_deployment",
  );
  assert.equal(check({ ...event, createdAt: startAt }), "outside_release_window");
  assert.equal(productionRuntime({ ...env, VERCEL_ENV: "preview" }), false);
  assert.equal(productionRuntime({ ...env, VERCEL: undefined }), false);
});

function vercelTransport({
  deploymentId = id,
  aliasId = deploymentId,
  probeId = deploymentId,
  target = "production",
  readyState = "READY",
  createdAt = now - 1000,
} = {}) {
  return async (input) => {
    const url = new URL(input);
    if (url.pathname.startsWith("/v4/aliases/"))
      return Response.json({
        alias: "www.yes-planner.com",
        projectId,
        deploymentId: aliasId,
      });
    if (url.pathname.startsWith("/v13/deployments/"))
      return Response.json({ id: deploymentId, target, readyState, createdAt });
    if (url.href === `${productionOrigin}/api/v1/release-emails/identity`) {
      return Response.json({ deploymentId: probeId, projectId });
    }
    throw new Error("Unexpected network destination");
  };
}

test("requires a production-ready build, the correct alias and the live deployment response", async () => {
  assert.equal(await verifyLiveDeployment(id, startAt, env, vercelTransport()), "live");
  assert.equal(
    await verifyLiveDeployment(id, startAt, env, vercelTransport({ aliasId: "dpl_old" })),
    "not_live",
  );
  assert.equal(
    await verifyLiveDeployment(id, startAt, env, vercelTransport({ probeId: "dpl_old" })),
    "not_live",
  );
  assert.equal(
    await verifyLiveDeployment(id, startAt, env, vercelTransport({ target: null })),
    "not_production_ready",
  );
  assert.equal(
    await verifyLiveDeployment(id, startAt, env, vercelTransport({ readyState: "ERROR" })),
    "not_production_ready",
  );
  assert.equal(
    await verifyLiveDeployment(id, startAt, env, vercelTransport({ createdAt: startAt })),
    "before_activation",
  );
});

test("filters opted-out, unverified, disabled, test and suppressed accounts", async () => {
  const none = new Set();
  for (const role of ["Couple", "Vendor", "Venue", "Planner"]) {
    assert.equal(audienceDecision({ ...user, role }, none, none).reason, "eligible");
  }
  assert.equal(
    audienceDecision({ ...user, releaseUpdates: false }, none, none).reason,
    "opted_out",
  );
  assert.equal(
    audienceDecision({ ...user, releaseUpdates: undefined }, none, none).reason,
    "no_opt_in",
  );
  for (const flag of ["isTest", "isTestAccount", "testAccount", "banned", "disabled"]) {
    assert.notEqual(audienceDecision({ ...user, [flag]: true }, none, none).reason, "eligible");
  }
  assert.equal(
    audienceDecision({ ...user, emailVerified: false }, none, none).reason,
    "ineligible",
  );
  assert.equal(
    audienceDecision({ ...user, email: "test@example.test" }, none, none).reason,
    "test_or_invalid",
  );
  const suppressed = await providerSuppressions("fake-resend", async (url) =>
    Response.json(
      url.searchParams.get("after") === "s1"
        ? { has_more: false, data: [{ id: "s2", email: user.email }] }
        : { has_more: true, data: [{ id: "s1", email: "other@fixture-mail.co.za" }] },
    ),
  );
  assert.equal(audienceDecision(user, none, suppressed).reason, "suppressed");
  await assert.rejects(
    providerSuppressions("fake-resend", async () => new Response(null, { status: 403 })),
  );
});

test("checks the Resend raw-body signature and holds unknown provider outcomes", async () => {
  const raw = JSON.stringify({ type: "email.sent" });
  const webhookKey = randomBytes(32);
  const secret = `whsec_${webhookKey.toString("base64")}`;
  const timestamp = Math.floor(now / 1000);
  const sig = createHmac("sha256", webhookKey).update(`msg_1.${timestamp}.${raw}`).digest("base64");
  const headers = new Headers({
    "svix-id": "msg_1",
    "svix-timestamp": String(timestamp),
    "svix-signature": `v1,${sig}`,
  });
  assert.equal(resendEvent(raw, headers, secret, now).type, "email.sent");
  assert.equal(resendEvent(raw + " ", headers, secret, now), null);
  assert.equal(resendEvent(raw, headers, secret, now + 310_000), null);
  const outcome = await attemptDelivery(async () => {
    throw new Error("timed out");
  }, 1);
  assert.equal(outcome.state, "uncertain");
  assert.equal(
    (
      await attemptDelivery(async () => {
        throw { kind: "provider_rejected", status: 422 };
      }, 1)
    ).state,
    "failed",
  );
});

async function isolatedDatabase(t) {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  const root = await mkdtemp(join(tmpdir(), "yes-planner-release-test-"));
  const child = spawn(
    process.env.RELEASE_TEST_MONGOD,
    ["--dbpath", root, "--port", String(port), "--bind_ip", "127.0.0.1", "--quiet"],
    { stdio: "ignore", windowsHide: true },
  );
  const stopped = new Promise((resolve) => {
    child.once("exit", resolve);
    child.once("error", resolve);
  });
  const client = new MongoClient(`mongodb://127.0.0.1:${port}/?directConnection=true`, {
    serverSelectionTimeoutMS: 8000,
  });
  t.after(async () => {
    await client.close();
    child.kill();
    await stopped;
    if (dirname(root) === tmpdir()) await rm(root, { recursive: true, force: true, maxRetries: 3 });
  });
  await client.connect();
  await client.db("admin").command({ ping: 1 });
  return client.db("release_test");
}

test(
  "isolated MongoDB and captured APIs exercise admission, deduplication, retries and reconciliation",
  {
    skip: !process.env.RELEASE_TEST_MONGOD && "Set RELEASE_TEST_MONGOD to a local mongod binary.",
  },
  async (t) => {
    const db = await isolatedDatabase(t);
    const { users, events, campaigns, recipients, controls } = releaseCollections(db);
    const originalEnv = process.env;
    const originalFetch = globalThis.fetch;
    t.after(() => {
      process.env = originalEnv;
      globalThis.fetch = originalFetch;
    });
    const runtimeEnv = {
      ...env,
      NODE_ENV: "test",
      RELEASE_EMAILS_ENABLED: "true",
      RELEASE_EMAILS_START_AT: new Date(startAt).toISOString(),
      RELEASE_EMAIL_BASELINE_VERSION: "0.1.0",
      RESEND_API_KEY: "fake-resend",
      AUTH_EMAIL_FROM: "Yes Planner <sender@fixture-mail.co.za>",
      RELEASE_EMAIL_RESEND_WEBHOOK_SECRET: `whsec_${randomBytes(32).toString("base64")}`,
    };
    process.env = { ...runtimeEnv };
    const { runReleaseWorker } = await import("../../lib/releases/runtime.ts");
    let live = false;
    const payloads = [];
    const seen = new Set();
    const providerId = "6fa1fac3-d10b-43bc-88ab-b834336a7118";
    globalThis.fetch = async (input, options) => {
      const url = new URL(input);
      if (url.pathname === "/suppressions") {
        return Response.json({
          has_more: false,
          data: [{ id: "s1", email: "suppressed@fixture-mail.co.za" }],
        });
      }
      if (url.pathname === "/emails") {
        const request = JSON.parse(options.body);
        const recipient = request.to[0];
        const key = new Headers(options.headers).get("Idempotency-Key");
        payloads.push({ request, key });
        if (recipient.startsWith("uncertain")) throw new TypeError("network lost after submit");
        if (recipient.startsWith("retry") && !seen.has(key)) {
          seen.add(key);
          return new Response(null, { status: 429, headers: { "retry-after": "120" } });
        }
        return Response.json({ id: providerId });
      }
      const current = process.env.VERCEL_DEPLOYMENT_ID;
      return vercelTransport({ deploymentId: current, probeId: live ? current : "dpl_previous" })(
        url,
      );
    };
    await users.insertMany([
      user,
      { ...user, email: user.email.toUpperCase(), role: "Vendor" },
      { ...user, email: "retry@fixture-mail.co.za", role: "Venue", releaseLanguage: "fr" },
      { ...user, email: "uncertain@fixture-mail.co.za" },
      { ...user, email: "suppressed@fixture-mail.co.za" },
      { ...user, email: "optout@fixture-mail.co.za" },
      { ...user, email: "OPTOUT@fixture-mail.co.za", releaseUpdates: false },
      { ...user, email: "disabled@fixture-mail.co.za", banned: true },
      { ...user, email: "qa@fixture-mail.co.za", isTest: true },
      { ...user, email: "postrelease@fixture-mail.co.za", createdAt: new Date(now + 60_000) },
    ]);
    await db.collection("vendorProfiles").insertOne({ email: "seed-only@fixture-mail.co.za" });
    const run = (manifest = notes) => runReleaseWorker(db, manifest, 0);
    assert.equal((await run()).status, "no_promotion");
    assert.equal(await rememberPromotion(db, id, "evt_once", new Date(now)), true);
    assert.equal(await rememberPromotion(db, id, "evt_same", new Date(now)), false);
    assert.equal((await run()).status, "not_live");
    assert.equal(await campaigns.countDocuments(), 0);
    assert.equal(payloads.length, 0);
    live = true;
    assert.equal(await withReleaseLock(db, async () => (await run()).status), "worker_busy");
    assert.equal((await run()).status, "preparing");
    assert.equal((await events.findOne({ _id: id })).status, "queued");
    assert.equal(payloads.length, 0);
    await setReleasePause(db, true);
    assert.equal((await run()).status, "paused");
    assert.equal(payloads.length, 0);
    await setReleasePause(db, false);
    await Promise.all([run(), run()]);
    const prior = await recipients.findOne({ state: "retry" });
    assert.ok(prior.availableAt.getTime() >= now + 120_000);
    if (await recipients.countDocuments({ state: "queued", userId: { $exists: true } })) {
      assert.equal((await run()).status, "rate_limited");
    }
    await recipients.updateOne({ _id: prior._id }, { $set: { availableAt: new Date(0) } });
    await controls.updateOne({ _id: "sending" }, { $set: { retryAt: new Date(0) } });
    const completed = await run();
    assert.equal(completed.accepted, 2);
    assert.equal(completed.uncertain, 1);
    assert.equal(completed.skipped, 6);
    assert.equal(completed.queued, 0);
    assert.deepEqual(
      payloads.map(({ request }) => request.to[0]).sort(),
      [
        user.email,
        "retry@fixture-mail.co.za",
        "retry@fixture-mail.co.za",
        "uncertain@fixture-mail.co.za",
      ].sort(),
    );
    for (const { request, key } of payloads) {
      assert.equal(request.to.length, 1);
      assert.equal(request.from, runtimeEnv.AUTH_EMAIL_FROM);
      assert.ok(request.html.includes(productionOrigin) && request.text.includes(productionOrigin));
      assert.equal(key, `release-${request.tags[0].value}`);
      if (request.to[0].startsWith("retry")) assert.match(request.html, /lang="fr"/);
    }
    const retryKeys = payloads
      .filter(({ request }) => request.to[0].startsWith("retry"))
      .map(({ key }) => key);
    assert.equal(new Set(retryKeys).size, 1);
    const uncertain = await recipients.findOne({ state: "uncertain" });
    assert.equal(
      await reconcileDelivery(
        db,
        uncertain._id,
        emailFingerprint(user.email),
        providerId,
        "accepted",
      ),
      false,
    );
    assert.equal(
      await reconcileDelivery(db, uncertain._id, uncertain.addressHash, providerId, "accepted"),
      true,
    );
    assert.equal((await run()).accepted, 3);
    assert.equal(payloads.length, 4);
    const cases = [
      ["dpl_redeploy1", notes, "already_announced_or_older"],
      ["dpl_rollback1", { ...notes, version: "0.1.0" }, "already_announced_or_older"],
      ["dpl_samecopy1", { ...notes, version: "0.2.1" }, "unchanged_notes"],
      ["dpl_missing1", null, "missing_notes"],
    ];
    for (const [deployment, manifest, reason] of cases) {
      process.env.VERCEL_DEPLOYMENT_ID = deployment;
      await rememberPromotion(db, deployment, "evt_next", new Date(now));
      await run(manifest);
      assert.equal((await events.findOne({ _id: deployment })).status, reason);
    }
    assert.equal(await campaigns.countDocuments(), 1);
    assert.equal(payloads.length, 4);
    assert.equal(
      await claimTestRecipient(db, notes.version, "registered-test", user.email),
      "registered_address",
    );
    assert.equal(
      await claimTestRecipient(db, notes.version, "test-id", "delivery@resend.dev"),
      "send",
    );
    assert.equal(
      await claimTestRecipient(db, notes.version, "test-id", "delivery@resend.dev"),
      "already_attempted",
    );
    const preview = await previewCounts(db, {
      excluded: new Set(),
      suppressed: new Set([emailFingerprint("suppressed@fixture-mail.co.za")]),
    });
    assert.deepEqual(preview, { scanned: 10, eligible: 4, skipped: 6 });
  },
);
