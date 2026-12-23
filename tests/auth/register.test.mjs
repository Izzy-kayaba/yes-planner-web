import assert from "node:assert/strict";
import test from "node:test";
import { createRegistrationHandler } from "../../lib/auth/register-handler.ts";

const validBody = {
  firstName: "Sarah",
  lastName: "Mokoena",
  email: "SARAH@example.com",
  phoneNumber: "+27821234567",
  password: "Password!2026",
  accountType: "Couple",
};

function setup(overrides = {}) {
  const calls = { updates: [], signUps: 0, errors: 0 };
  const dependencies = {
    ensureIndexes: async () => {},
    isAllowedRole: (accountType) => ["Couple", "Venue", "Vendor"].includes(accountType),
    findUser: async () => null,
    signUp: async () => {
      calls.signUps += 1;
      return Response.json({ user: { id: "user-1" } });
    },
    updateUser: async (...details) => calls.updates.push(details),
    reportError: () => {
      calls.errors += 1;
    },
    ...overrides,
  };
  return { handler: createRegistrationHandler(dependencies), calls };
}

function request(body = validBody) {
  return new Request("http://localhost/api/v1/auth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("rejects malformed registration details", async () => {
  const { handler } = setup();
  const response = await handler(request({ ...validBody, email: "invalid" }));
  assert.equal(response.status, 400);
});

test("rejects account types that cannot self-register", async () => {
  const { handler } = setup();
  const response = await handler(request({ ...validBody, accountType: "SystemAdmin" }));
  assert.equal(response.status, 400);
});

test("rejects invalid phone numbers", async () => {
  const { handler } = setup();
  const response = await handler(request({ ...validBody, phoneNumber: "123" }));
  assert.equal(response.status, 400);
});

test("returns a clear response for an existing email", async () => {
  const { handler } = setup({
    findUser: async (query) => ("email" in query ? { id: "existing" } : null),
  });
  const response = await handler(request());
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), {
    message: "An account already exists with this email. Sign in instead.",
  });
});

test("rejects an existing normalized phone number", async () => {
  const { handler } = setup({
    findUser: async (query) => ("phoneNumber" in query ? { id: "existing" } : null),
  });
  const response = await handler(request());
  assert.equal(response.status, 409);
});

test("preserves Better Auth error responses", async () => {
  const { handler } = setup({
    signUp: async () => Response.json({ message: "Rejected" }, { status: 422 }),
  });
  const response = await handler(request());
  assert.equal(response.status, 422);
});

test("returns a controlled response when Better Auth throws", async () => {
  const { handler, calls } = setup({
    signUp: async () => {
      throw new Error("database unavailable");
    },
  });
  const response = await handler(request());
  assert.equal(response.status, 500);
  assert.equal(calls.errors, 1);
});

test("normalizes identity data and completes a successful registration", async () => {
  const { handler, calls } = setup();
  const response = await handler(request());
  assert.equal(response.status, 200);
  assert.equal(calls.signUps, 1);
  assert.equal(calls.updates[0][0], "sarah@example.com");
  assert.equal(calls.updates[0][1].phoneNumber, "+27821234567");
  assert.equal(calls.updates[0][1].accountType, "Couple");
  assert.equal(calls.updates[0][1].role, "Couple");
});

test("accepts venue as a primary account type", async () => {
  const { handler, calls } = setup();
  const response = await handler(request({ ...validBody, accountType: "Venue" }));
  assert.equal(response.status, 200);
  assert.equal(calls.updates[0][1].accountType, "Venue");
});

test("keeps the old role field readable during migration", async () => {
  const { handler, calls } = setup();
  const { accountType, ...legacyBody } = validBody;
  const response = await handler(
    request({ ...legacyBody, role: "Vendor", publicBusinessName: "Sarah Studio" }),
  );
  assert.equal(response.status, 200);
  assert.equal(calls.updates[0][1].accountType, "Vendor");
});

test("vendor signup provisions marketplace visibility without a listing choice", async () => {
  const listings = [];
  const { handler, calls } = setup({
    provisionVendorListing: async (email, businessName, phone) => {
      assert.equal(calls.updates[0][1].publicBusinessName, "Example Studio");
      listings.push({ email, businessName, phone });
    },
  });
  const response = await handler(
    request({
      ...validBody,
      accountType: "Vendor",
      publicBusinessName: " Example Studio ",
    }),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(listings, [
    { email: "sarah@example.com", businessName: "Example Studio", phone: "+27821234567" },
  ]);
});

test("requires a public business name, never falling back to the private account name", async () => {
  const { handler, calls } = setup();
  const response = await handler(request({ ...validBody, accountType: "Vendor" }));
  assert.equal(response.status, 400);
  assert.equal(calls.signUps, 0);
});

test("does not store a public business name or provision a listing for couple or venue registration", async () => {
  const { handler, calls } = setup({
    provisionVendorListing: async () => assert.fail("unexpected listing"),
  });
  for (const accountType of ["Couple", "Venue"]) {
    const response = await handler(
      request({ ...validBody, accountType, publicBusinessName: "Ignored Name" }),
    );
    assert.equal(response.status, 200);
    assert.equal(Object.hasOwn(calls.updates.at(-1)[1], "publicBusinessName"), false);
  }
});

test("keeps the saved vendor name for automatic recovery if provisioning fails", async () => {
  const { handler, calls } = setup({
    provisionVendorListing: async () => {
      throw new Error("Temporary listing storage outage");
    },
  });
  const response = await handler(
    request({
      ...validBody,
      accountType: "Vendor",
      publicBusinessName: "Example Studio",
    }),
  );
  assert.equal(response.status, 200);
  assert.equal(calls.updates[0][1].publicBusinessName, "Example Studio");
  assert.equal(calls.errors, 1);
});

test("all email and account types return through the verification completion route", async () => {
  for (const accountType of ["Vendor", "Couple", "Venue"]) {
    let callbackURL;
    const { handler } = setup({
      signUp: async (input) => {
        callbackURL = input.callbackURL;
        return Response.json({ user: { id: "user-1" } });
      },
    });
    const response = await handler(
      request({ ...validBody, accountType, publicBusinessName: "Example Studio" }),
    );
    assert.equal(response.status, 200);
    assert.equal(callbackURL, "/api/v1/auth/complete");
  }
});


test("vendor registration accepts blank or omitted hidden personal names", async () => {
  for (const names of [{ firstName: "", lastName: "  " }, { firstName: undefined, lastName: undefined }]) {
    const { handler, calls } = setup();
    const response = await handler(request({ ...validBody, ...names, accountType: "Vendor", publicBusinessName: "Test Studio" }));
    assert.equal(response.status, 200);
    assert.equal(calls.signUps, 1);
    assert.equal(calls.updates[0][1].firstName, undefined);
    assert.equal(calls.updates[0][1].lastName, undefined);
  }
});

test("couple and venue registration still require personal names", async () => {
  for (const accountType of ["Couple", "Venue"]) {
    const { handler, calls } = setup();
    const response = await handler(request({ ...validBody, accountType, firstName: "", lastName: " " }));
    assert.equal(response.status, 400);
    assert.equal(calls.signUps, 0);
  }
});
