import { NextResponse } from "next/server";
import { getAuthorizedSession } from "@/lib/auth/session";
import { ensureInvoiceForConfirmedPayment } from "@/lib/billing/invoice-service";
import { invoiceSellerDetailsFromEnvironment } from "@/lib/billing/invoice-format";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";

export async function GET(request: Request) {
  const session = await getAuthorizedSession(request.headers);
  if (!session) return NextResponse.json({ message: "Authentication required." }, { status: 401 });
  if (session.user.emailVerified !== true) {
    return NextResponse.json(
      { message: "Verify your email before viewing invoices." },
      { status: 403 },
    );
  }

  await ensureMongoIndexes();
  const userId = String(session.user.id);
  const events = await mongoDb
    .collection("billingEvents")
    .find({
      userId,
      state: "applied",
      paymentStatus: "COMPLETE",
      grossAmountMinor: { $gt: 0 },
    })
    .sort({ confirmedAt: -1 })
    .limit(50)
    .toArray();

  const sellerConfigured = Boolean(invoiceSellerDetailsFromEnvironment());
  const fullInvoiceDetailsRequired = Boolean(invoiceSellerDetailsFromEnvironment()?.sellerVatNumber) && events.some(
    (event) => Number(event.grossAmountMinor) > 500_000,
  );
  const invoices = await Promise.all(
    events.map(async (event) => {
      const transactionId = String(event.providerTransactionId);
      const invoice = sellerConfigured
        ? await ensureInvoiceForConfirmedPayment(transactionId)
        : null;
      return {
        invoiceId: transactionId,
        invoiceNumber: typeof invoice?.invoiceNumber === "string" ? invoice.invoiceNumber : "",
        issuedAt: invoice?.issuedAt instanceof Date ? invoice.issuedAt.toISOString() : null,
        description: String(event.description ?? "Yes Planner subscription"),
        amount: Number(event.grossAmountMinor) / 100,
        currency: "ZAR",
        ready: Boolean(invoice),
      };
    }),
  );

  return NextResponse.json(
    {
      invoices,
      sellerConfigured,
      setupRequired: events.length > 0 && !sellerConfigured,
      fullInvoiceDetailsRequired,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
