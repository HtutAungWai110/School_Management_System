import { formatMmk } from "@/lib/fee.util"
import { paymentReceiptLink } from "@/lib/payment.util"
import { cn } from "@/lib/utils.util"
import type { PaymentHistoryEntry } from "@/types/payment.type"

function formatDate(value: string): string {
  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

function Field({
  label,
  value,
  mono,
  capitalize,
}: {
  label: string
  value: string
  mono?: boolean
  capitalize?: boolean
}) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-1.5">
      <span className="text-on-surface-variant">{label}:</span>
      <span
        className={cn(
          "text-on-surface",
          mono && "font-mono tabular-nums",
          capitalize && "capitalize"
        )}
      >
        {value}
      </span>
    </p>
  )
}

/**
 * One block per recorded payment, each field on its own line.
 *
 * Shared by the student's payment page and the admin tracking table so both
 * read the same way. The receipt is the only field that is not text: it is a
 * thumbnail opening the full image through the signed-URL route.
 */
export function PaymentHistoryList({ history }: { history: PaymentHistoryEntry[] }) {
  return (
    <ul className="divide-y divide-outline-variant/10">
      {history.map((entry) => (
        <li key={entry.id} className="space-y-0.5 px-5 py-3 text-[12px] leading-[18px]">
          <Field label="Amount" value={formatMmk(Number(entry.amount))} mono />
          <Field label="Payment method" value={entry.payment_method} capitalize />
          <Field label="Additional note" value={entry.additional_note ?? "No note"} />
          <Field label="Date" value={formatDate(entry.created_at)} />
          <div className="space-y-1">
            <span className="text-on-surface-variant">Transaction receipt:</span>
            {entry.transaction_screenshot ? (
              <a
                href={paymentReceiptLink(entry.transaction_screenshot)}
                target="_blank"
                rel="noreferrer"
                aria-label="Open transaction receipt"
                className="block w-fit overflow-hidden rounded-md border border-outline-variant/20 transition-opacity hover:opacity-80"
              >
                {/* The private bucket is served through the signed-URL redirect
                    route, so a plain img is enough. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={paymentReceiptLink(entry.transaction_screenshot)}
                  alt="Transaction receipt"
                  className="max-h-56 w-auto max-w-full object-contain"
                />
              </a>
            ) : (
              <span className="block text-on-surface-variant/70">None</span>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
