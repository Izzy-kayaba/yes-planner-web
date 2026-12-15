import "server-only";

import { MongoClient, type Db } from "mongodb";

function databaseConfiguration() {
  const production = process.env.NODE_ENV === "production";
  const productionRuntime = production && process.env.NEXT_PHASE !== "phase-production-build";
  const uri = production ? process.env.MONGODB_PRODUCTION_URI : process.env.MONGODB_DEVELOPMENT_URI;
  const databaseName = production
    ? process.env.MONGODB_PRODUCTION_DATABASE
    : process.env.MONGODB_DEVELOPMENT_DATABASE;

  if (productionRuntime && (!uri || !databaseName)) {
    throw new Error(
      "MONGODB_PRODUCTION_URI and MONGODB_PRODUCTION_DATABASE are required in production.",
    );
  }

  return {
    uri: uri ?? "mongodb://127.0.0.1:27017",
    databaseName: databaseName ?? (production ? "yes_planner" : "yes_planner_development"),
  };
}

const configuration = databaseConfiguration();

declare global {
  // eslint-disable-next-line no-var
  var yesPlannerMongoClient: MongoClient | undefined;
}

export const mongoClient = global.yesPlannerMongoClient ?? new MongoClient(configuration.uri);

if (process.env.NODE_ENV !== "production") global.yesPlannerMongoClient = mongoClient;

export const mongoDb: Db = mongoClient.db(configuration.databaseName);

export async function ensureMongoIndexes() {
  await Promise.all([
    mongoDb
      .collection("workspaceItems")
      .createIndex(
        { ownerUserId: 1, weddingKey: 1, module: 1, createdAt: 1 },
        { name: "workspace_owner_wedding_module" },
      ),
    mongoDb
      .collection("workspaceItems")
      .createIndex(
        { ownerUserId: 1, weddingKey: 1, module: 1, deletedAt: 1, createdAt: 1, _id: 1 },
        { name: "workspace_collection_page_v1" },
      ),
    mongoDb
      .collection("workspaceItems")
      .createIndex(
        { ownerUserId: 1, weddingKey: 1, module: 1, recordId: 1 },
        { name: "workspace_record", unique: true },
      ),
    mongoDb.collection("workspaceItems").createIndex(
      { ownerUserId: 1, weddingKey: 1, module: 1, "data.table": 1, "data.seatIndex": 1 },
      {
        name: "workspace_guest_seat",
        unique: true,
        partialFilterExpression: {
          module: "guests",
          "data.seatIndex": { $type: "number" },
          deletedAt: null,
        },
      },
    ),
    mongoDb
      .collection("user")
      .createIndex({ phoneNumber: 1 }, { name: "user_phone_number", unique: true, sparse: true }),
    mongoDb
      .collection("billingPayments")
      .createIndex({ paymentId: 1 }, { name: "billing_payment_id", unique: true }),
    mongoDb
      .collection("subscriptions")
      .createIndex({ userId: 1 }, { name: "subscription_user", unique: true }),
    mongoDb
      .collection("billingEvents")
      .createIndex(
        { providerTransactionId: 1 },
        { name: "billing_provider_transaction", unique: true },
      ),
    mongoDb.collection("billingEvents").createIndex(
      { userId: 1, state: 1, paymentStatus: 1, confirmedAt: -1 },
      { name: "billing_user_confirmed_events" },
    ),
    mongoDb.collection("billingInvoices").createIndex(
      { providerTransactionId: 1 },
      { name: "billing_invoice_transaction", unique: true },
    ),
    mongoDb.collection("billingInvoices").createIndex(
      { invoiceNumber: 1 },
      { name: "billing_invoice_number", unique: true },
    ),
    mongoDb.collection("billingInvoices").createIndex(
      { userId: 1, issuedAt: -1 },
      { name: "billing_user_invoices" },
    ),
    mongoDb
      .collection("weddingProfiles")
      .createIndex({ ownerUserId: 1 }, { name: "wedding_profile_owner", unique: true }),
    mongoDb
      .collection("weddingProfiles")
      .createIndex({ weddingKey: 1 }, { name: "wedding_profile_key", unique: true }),
    mongoDb
      .collection("weddingProfiles")
      .createIndex(
        { publicSlug: 1 },
        { name: "wedding_profile_public_slug", unique: true, sparse: true },
      ),
    mongoDb
      .collection("weddingMedia.files")
      .createIndex(
        { "metadata.ownerUserId": 1, "metadata.weddingKey": 1, uploadDate: -1 },
        { name: "wedding_media_owner_wedding" },
      ),
    mongoDb.collection("vendorProfiles").createIndex(
      { adminSetupKey: 1 },
      {
        name: "vendor_admin_setup_key",
        unique: true,
        partialFilterExpression: { adminSetupKey: { $type: "string" } },
      },
    ),
    mongoDb.collection("vendorProfiles").createIndex(
      { ownerUserId: 1 },
      {
        name: "vendor_profile_owner",
        unique: true,
        partialFilterExpression: { ownerUserId: { $type: "string" } },
      },
    ),
    mongoDb
      .collection("plannerProfiles")
      .createIndex({ ownerUserId: 1 }, { name: "planner_profile_owner", unique: true }),
    mongoDb
      .collection("vendorRequests")
      .createIndex(
        { coupleUserId: 1, vendorUserId: 1, weddingKey: 1 },
        { name: "couple_vendor_request", unique: true },
      ),
    mongoDb
      .collection("vendorRequests")
      .createIndex(
        { coupleUserId: 1, status: 1, createdAt: -1, _id: -1 },
        { name: "couple_vendor_requests_page" },
      ),
    mongoDb
      .collection("vendorRequests")
      .createIndex(
        { vendorUserId: 1, status: 1, createdAt: -1, _id: -1 },
        { name: "vendor_couple_requests_page" },
      ),
    mongoDb
      .collection("vendorClaims")
      .createIndex(
        { profileId: 1, claimantUserId: 1 },
        { name: "vendor_claim_profile_claimant", unique: true },
      ),
    mongoDb
      .collection("vendorClaims")
      .createIndex({ status: 1, createdAt: 1, _id: 1 }, { name: "vendor_claims_pending_page" }),
    mongoDb
      .collection("user")
      .createIndex({ createdAt: -1, _id: -1 }, { name: "admin_users_created_page" }),
    mongoDb
      .collection("vendorProfiles")
      .createIndex(
        { published: 1, businessName: 1, _id: 1 },
        { name: "published_vendor_directory_page" },
      ),
    mongoDb
      .collection("weddingCollaborators")
      .createIndex({ weddingKey: 1, userId: 1 }, { name: "wedding_collaborator", unique: true }),
    mongoDb
      .collection("messages")
      .createIndex(
        { senderUserId: 1, recipientUserId: 1, weddingKey: 1, createdAt: -1, _id: -1 },
        { name: "message_conversation_page_v1" },
      ),
    mongoDb
      .collection("messages")
      .createIndex({ recipientUserId: 1, readAt: 1, createdAt: -1 }, { name: "message_unread" }),
    mongoDb
      .collection("supportRequests")
      .createIndex(
        { requesterUserId: 1, createdAt: -1, _id: -1 },
        { name: "support_requester_page" },
      ),
    mongoDb
      .collection("supportRequests")
      .createIndex({ status: 1, createdAt: -1, _id: -1 }, { name: "support_status_page" }),
    mongoDb
      .collection("adminAuditLog")
      .createIndex({ createdAt: -1, _id: -1 }, { name: "admin_audit_page" }),
    mongoDb
      .collection("platformStaffInvitations")
      .createIndex({ tokenHash: 1 }, { name: "platform_staff_invitation_token", unique: true }),
    mongoDb
      .collection("platformStaffInvitations")
      .createIndex({ email: 1, status: 1 }, { name: "platform_staff_invitation_email_status" }),
    mongoDb
      .collection("platformStaffInvitations")
      .createIndex(
        { expiresAt: 1 },
        { name: "platform_staff_invitation_expiry", expireAfterSeconds: 0 },
      ),
  ]);
}
