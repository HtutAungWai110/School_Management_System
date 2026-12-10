import { formatMmk } from "@/lib/fee.util";
import { PAYMENT_PLAN_META } from "@/lib/payment.util";
import type { PaymentPlanType } from "@/types/payment.type";

export type PaymentInvoiceData = {
  studentName: string;
  levelDescription: string;
  paymentPlan: PaymentPlanType;
  amount: number;
  /** `YYYY-MM-DD`. */
  payDate: string;
  paymentId: string;
  siteUrl: string;
};

function escapeHtml(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPayDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function paymentsPageLink(siteUrl: string, paymentId: string): string {
  const base = siteUrl.replace(/\/$/, "");
  return `${base}/student/dashboard/payments?payment_id=${encodeURIComponent(paymentId)}`;
}

/** The invoice email for the first instalment of a new payment plan. */
export function buildPaymentInvoiceEmail(data: PaymentInvoiceData): {
  subject: string;
  html: string;
  text: string;
} {
  const amount = formatMmk(data.amount);
  const due = formatPayDate(data.payDate);
  const plan = PAYMENT_PLAN_META[data.paymentPlan].label;
  const link = paymentsPageLink(data.siteUrl, data.paymentId);
  const subject = `CodePoint Academy invoice – ${amount} due ${due}`;

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1f5f4;font-family:'Plus Jakarta Sans','Segoe UI',Helvetica,Arial,sans-serif;color:#0f172a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
      Your payment plan is active. ${escapeHtml(amount)} is due on ${escapeHtml(due)}.
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f4;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border:1px solid #dbe4e2;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 0 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-size:16px;font-weight:700;letter-spacing:-0.01em;color:#0f4c4c;">CodePoint Academy</td>
                    <td align="right" style="font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#94a3b8;">Payment invoice</td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr>
              <td style="padding:24px 32px 0 32px;">
                <h1 style="margin:0;font-size:22px;line-height:30px;font-weight:700;color:#0f172a;">Your plan is active</h1>
                <p style="margin:12px 0 0 0;font-size:14px;line-height:22px;color:#475569;">
                  Hi ${escapeHtml(data.studentName) || "there"}, your ${escapeHtml(plan)} payment plan for
                  <strong style="color:#0f172a;">${escapeHtml(data.levelDescription)}</strong> has been created.
                  Here is your first invoice.
                </p>
              </td>
            </tr>

            <tr>
              <td style="padding:22px 32px 0 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
                  <tr style="background-color:#f8faf9;">
                    <td style="padding:10px 16px;font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;">Programme</td>
                    <td align="right" style="padding:10px 16px;font-size:12px;font-weight:600;color:#0f172a;">${escapeHtml(data.levelDescription)}</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 16px;font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;border-top:1px solid #f1f5f9;">Plan</td>
                    <td align="right" style="padding:10px 16px;font-size:12px;font-weight:600;color:#0f172a;border-top:1px solid #f1f5f9;">${escapeHtml(plan)}</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 16px;font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;border-top:1px solid #f1f5f9;">Due date</td>
                    <td align="right" style="padding:10px 16px;font-size:12px;font-weight:600;color:#0f172a;border-top:1px solid #f1f5f9;">${escapeHtml(due)}</td>
                  </tr>
                  <tr style="background-color:#0f4c4c;">
                    <td style="padding:12px 16px;font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#c7dcda;">Amount due</td>
                    <td align="right" style="padding:12px 16px;font-size:16px;font-weight:700;color:#ffffff;">${escapeHtml(amount)}</td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr>
              <td style="padding:24px 32px 0 32px;">
                <a href="${escapeHtml(link)}" style="display:inline-block;background-color:#0f4c4c;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;line-height:20px;padding:12px 22px;border-radius:10px;">
                  View invoice
                </a>
              </td>
            </tr>

            <tr>
              <td style="padding:20px 32px 0 32px;">
                <p style="margin:0;font-size:12px;line-height:18px;color:#64748b;">
                  Every instalment and its payment history is listed on your payments page.
                  If the button does not work, copy this link into your browser:
                </p>
                <p style="margin:6px 0 0 0;font-size:12px;line-height:18px;word-break:break-all;">
                  <a href="${escapeHtml(link)}" style="color:#0f4c4c;">${escapeHtml(link)}</a>
                </p>
              </td>
            </tr>

            <tr>
              <td style="padding:24px 32px 28px 32px;">
                <p style="margin:0;font-size:12px;line-height:18px;color:#64748b;">
                  Questions about this invoice? Contact the CodePoint Academy office.
                </p>
              </td>
            </tr>

            <tr>
              <td style="padding:16px 32px;background-color:#f8faf9;border-top:1px solid #e6ecea;">
                <p style="margin:0;font-size:11px;line-height:16px;color:#94a3b8;">
                  You received this email because you enrolled in a programme at CodePoint Academy.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    "CodePoint Academy – payment invoice",
    "",
    `Hi ${data.studentName || "there"},`,
    `Your ${plan} payment plan for ${data.levelDescription} has been created.`,
    "",
    `Programme: ${data.levelDescription}`,
    `Plan: ${plan}`,
    `Due date: ${due}`,
    `Amount due: ${amount}`,
    "",
    `View your invoice: ${link}`,
  ].join("\n");

  return { subject, html, text };
}
