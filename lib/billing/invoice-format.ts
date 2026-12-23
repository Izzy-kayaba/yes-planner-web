export type TaxInvoiceLine = {
  invoiceNumber: string;
  issuedAt: Date;
  paymentDate: Date;
  sellerName: string;
  sellerAddress: string;
  sellerVatNumber: string;
  sellerEmail: string;
  buyerName: string;
  buyerEmail: string;
  description: string;
  currency: string;
  netAmount: string;
  vatRate: number;
  vatAmount: string;
  grossAmount: string;
  paymentReference: string;
};

export type InvoiceSellerDetails = Pick<
  TaxInvoiceLine,
  "sellerName" | "sellerAddress" | "sellerVatNumber" | "sellerEmail"
>;

export function invoiceSellerDetailsFromEnvironment(
  environment: Record<string, string | undefined> = process.env,
): InvoiceSellerDetails | null {
  const sellerName = environment.INVOICE_SELLER_LEGAL_NAME?.trim() ?? "";
  const sellerAddress = environment.INVOICE_SELLER_REGISTERED_ADDRESS?.trim() ?? "";
  // The seller is not VAT-registered; do not issue a tax invoice or claim a VAT number.
  const sellerVatNumber = "";
  if (!sellerName || !sellerAddress) return null;
  return {
    sellerName,
    sellerAddress,
    sellerVatNumber,
    sellerEmail: environment.INVOICE_SELLER_EMAIL?.trim() ?? "",
  };
}

export function subscriptionInvoiceNumber(sequence: number, issuedAt: Date) {
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new Error("Invoice sequence must be a positive integer.");
  }
  return `YP-SUB-${issuedAt.getUTCFullYear()}-${String(sequence).padStart(7, "0")}`;
}

export function escapeInvoiceHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const replacements: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return replacements[character];
  });
}

export function renderTaxInvoiceHtml(invoice: TaxInvoiceLine) {
  const e = escapeInvoiceHtml;
  const issuedDate = invoice.issuedAt.toLocaleDateString("en-ZA", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const paymentDate = invoice.paymentDate.toLocaleDateString("en-ZA", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const money = (amount: string) => `${e(invoice.currency)} ${e(amount)}`;
  const taxInvoice = Boolean(invoice.sellerVatNumber);
  const invoiceLabel = taxInvoice ? "Tax invoice" : "Invoice";
  const vatText = invoice.vatRate > 0 ? `${Math.round(invoice.vatRate * 100)}%` : "0%";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${invoiceLabel} ${e(invoice.invoiceNumber)} · Yes Planner</title>
<style>
  :root{font-family:Verdana,Arial,sans-serif;color:#211a1b;background:#f8f2ef;font-synthesis:none}
  *{box-sizing:border-box}body{margin:0;padding:32px}.sheet{max-width:820px;margin:0 auto;background:#fffdfc;border:1px solid #e8d9d4;border-radius:18px;padding:44px;box-shadow:0 14px 40px #3c1e2512}
  .top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;border-bottom:1px solid #eadeda;padding-bottom:28px}.brand{font-family:Georgia,serif;font-size:28px;color:#70384a}.brand strong{color:#211a1b}.label{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#70384a;font-weight:700}.muted{color:#766a68;font-size:13px;line-height:1.65}.meta{text-align:right}.meta h1{font-family:Georgia,serif;font-weight:400;font-size:32px;margin:8px 0}.parties{display:grid;grid-template-columns:1fr 1fr;gap:32px;padding:28px 0}.parties h2,.summary h2{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#70384a}.parties p{margin:5px 0;line-height:1.55;overflow-wrap:anywhere}.table{width:100%;border-collapse:collapse;margin-top:8px}.table th,.table td{padding:14px 12px;border-bottom:1px solid #eadeda;text-align:left;vertical-align:top}.table th{font-size:11px;letter-spacing:.08em;text-transform:uppercase;background:#f5ece9}.table td:last-child,.table th:last-child{text-align:right;white-space:nowrap}.totals{width:min(100%,350px);margin:18px 0 0 auto}.totals div{display:flex;justify-content:space-between;gap:16px;padding:8px 0}.total{font-weight:700;font-size:18px;border-top:1px solid #70384a;margin-top:4px;padding-top:14px!important}.foot{border-top:1px solid #eadeda;margin-top:32px;padding-top:18px}.actions{display:flex;justify-content:flex-end;margin-bottom:20px}.actions button{border:0;background:#70384a;color:white;border-radius:8px;padding:11px 18px;font:inherit;cursor:pointer}
  @media(max-width:600px){body{padding:12px}.sheet{padding:22px;border-radius:12px}.top{display:block}.meta{text-align:left;margin-top:20px}.parties{grid-template-columns:1fr;gap:18px}.table th,.table td{padding:10px 7px;font-size:12px}}
  @media print{@page{size:A4;margin:15mm}body{padding:0;background:white}.sheet{max-width:none;border:0;border-radius:0;padding:0;box-shadow:none}.actions{display:none}}
</style>
</head>
<body><main class="sheet">
  <div class="actions"><button type="button" onclick="window.print()">Print or save as PDF</button></div>
  <header class="top"><div><div class="brand"><strong>Yes</strong> <em>Planner</em></div><p class="muted">${e(invoice.sellerName)}<br>${e(invoice.sellerAddress)}${invoice.sellerEmail ? `<br>${e(invoice.sellerEmail)}` : ""}${taxInvoice ? `<br>VAT registration number: ${e(invoice.sellerVatNumber)}` : ""}</p></div><div class="meta"><div class="label">${invoiceLabel}</div><h1>${e(invoice.invoiceNumber)}</h1><p class="muted">Date issued<br><strong>${e(issuedDate)}</strong></p></div></header>
  <section class="parties"><div><h2>Issued to</h2><p>${e(invoice.buyerName || "Account holder")}</p>${invoice.buyerEmail ? `<p class="muted">${e(invoice.buyerEmail)}</p>` : ""}</div><div><h2>Payment details</h2><p>Payment date: ${e(paymentDate)}</p><p>Payment reference</p><p class="muted">${e(invoice.paymentReference)}</p></div></section>
  <section><table class="table"><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody><tr><td>${e(invoice.description)}<br><span class="muted">One monthly subscription</span></td><td>${money(invoice.netAmount)}</td></tr></tbody></table>
    <div class="totals">${taxInvoice ? `<div><span>Subtotal excluding VAT</span><strong>${money(invoice.netAmount)}</strong></div><div><span>VAT (${vatText})</span><strong>${money(invoice.vatAmount)}</strong></div>` : ""}<div class="total"><span>Total paid</span><strong>${money(invoice.grossAmount)}</strong></div></div>
  </section><footer class="foot"><p class="muted">This invoice records a confirmed subscription payment processed by PayFast. It was issued by Yes Planner.</p></footer>
</main></body></html>`;
}
