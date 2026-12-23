import "server-only";

import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";
import {
  invoiceSellerDetailsFromEnvironment,
  subscriptionInvoiceNumber,
} from "@/lib/billing/invoice-format";

function moneyFromMinorUnits(value: unknown) {
  const amount = Number(value);
  return Number.isSafeInteger(amount) ? (amount / 100).toFixed(2) : null;
}

export async function ensureInvoiceForConfirmedPayment(providerTransactionId: string) {
  await ensureMongoIndexes();
  const existing = await mongoDb.collection("billingInvoices").findOne({ providerTransactionId });
  if (existing) return existing;

  const seller = invoiceSellerDetailsFromEnvironment();
  if (!seller) return null;

  const event = await mongoDb.collection("billingEvents").findOne({
    providerTransactionId,
    state: "applied",
    paymentStatus: "COMPLETE",
    grossAmountMinor: { $gt: 0 },
  });
  if (!event) return null;
  // Full invoices above R5,000 need recipient details the account model does not collect yet.
  if (seller.sellerVatNumber && Number(event.grossAmountMinor) > 500_000) return null;
  // Never issue a regular invoice for a historical payment showing a VAT charge; it needs manual review.
  if (Number(event.vatRate) > 0 && !seller.sellerVatNumber) return null;

  const grossAmount = moneyFromMinorUnits(event.grossAmountMinor);
  const netAmount = moneyFromMinorUnits(event.netAmountMinor);
  const vatAmount = moneyFromMinorUnits(event.vatAmountMinor);
  const vatRate = Number(event.vatRate);
  const paymentDate = event.confirmedAt instanceof Date ? event.confirmedAt : event.receivedAt;
  if (
    !grossAmount ||
    !netAmount ||
    !vatAmount ||
    !Number.isFinite(vatRate) ||
    !(paymentDate instanceof Date)
  ) {
    return null;
  }

  const issuedAt = new Date();
  const counters = mongoDb.collection<{ _id: string; value?: number }>("billingCounters");
  let counter;
  try {
    counter = await counters.findOneAndUpdate(
      { _id: "subscription-invoice" },
      { $inc: { value: 1 } },
      { upsert: true, returnDocument: "after" },
    );
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) {
      throw error;
    }
    counter = await counters.findOneAndUpdate(
      { _id: "subscription-invoice" },
      { $inc: { value: 1 } },
      { returnDocument: "after" },
    );
  }
  const sequence = Number(counter?.value);
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new Error("Could not allocate a subscription invoice number.");
  }
  const invoice = {
    providerTransactionId,
    invoiceNumber: subscriptionInvoiceNumber(sequence, issuedAt),
    userId: String(event.userId),
    issuedAt,
    paymentDate,
    ...seller,
    buyerName: typeof event.buyerName === "string" ? event.buyerName : "Account holder",
    buyerEmail: typeof event.buyerEmail === "string" ? event.buyerEmail : "",
    description: String(event.description ?? "Yes Planner subscription"),
    currency: "ZAR",
    netAmount,
    vatRate,
    vatAmount,
    grossAmount,
    paymentReference: providerTransactionId,
    createdAt: new Date(),
  };

  try {
    await mongoDb.collection("billingInvoices").insertOne(invoice);
    return invoice;
  } catch (error) {
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000))
      throw error;
    return mongoDb.collection("billingInvoices").findOne({ providerTransactionId });
  }
}
