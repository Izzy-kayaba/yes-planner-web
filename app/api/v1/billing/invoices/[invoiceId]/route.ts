import { NextResponse } from "next/server";
import { getAuthorizedSession } from "@/lib/auth/session";
import { ensureInvoiceForConfirmedPayment } from "@/lib/billing/invoice-service";
import { renderTaxInvoiceHtml, type TaxInvoiceLine } from "@/lib/billing/invoice-format";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";

export async function GET(request: Request, context: { params: Promise<{ invoiceId: string }> }) {
  const session = await getAuthorizedSession(request.headers);
  if (!session) return NextResponse.json({ message: "Authentication required." }, { status: 401 });
  if (session.user.emailVerified !== true) {
    return NextResponse.json(
      { message: "Verify your email before viewing invoices." },
      { status: 403 },
    );
  }

  const { invoiceId } = await context.params;
  if (!invoiceId || invoiceId.length > 200) {
    return NextResponse.json({ message: "Invoice not found." }, { status: 404 });
  }
  await ensureMongoIndexes();
  const userId = String(session.user.id);
  const event = await mongoDb.collection("billingEvents").findOne({
    providerTransactionId: invoiceId,
    userId,
    state: "applied",
    paymentStatus: "COMPLETE",
    grossAmountMinor: { $gt: 0 },
  });
  if (!event) return NextResponse.json({ message: "Invoice not found." }, { status: 404 });

  const invoice = await ensureInvoiceForConfirmedPayment(invoiceId);
  if (!invoice) {
    if (Number(event.vatRate) > 0 && Number(event.grossAmountMinor) > 500_000) {
      return NextResponse.json(
        {
          message:
            "A full tax invoice for this amount needs billing-address and recipient tax details. Contact support to request it.",
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      {
        message:
          "Invoices are not available until the seller's legal business details are configured, or the payment's tax treatment is reviewed.",
      },
      { status: 503 },
    );
  }

  const html = renderTaxInvoiceHtml(invoice as TaxInvoiceLine);
  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}
