import { CreditCard, ReceiptText } from "lucide-react"

import { ScrollToPayment } from "@/components/students/scroll-to-payment.component"
import { formatMmk } from "@/lib/fee.util"
import { PAYMENT_PLAN_META } from "@/lib/payment.util"
import { serverFetch } from "@/lib/server.service"
import { cn } from "@/lib/utils.util"
import type { StudentPaymentRow } from "@/types/payment.type"

const STATUS_PILL: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  unpaid: "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
}

function formatDate(value: string | null): string {
  if (!value) return "No due date"
  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

export default async function StudentPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ payment_id?: string }>
}) {
  /* A payment-invoice notification links here with `?payment_id=`. The list is
     never filtered: the page scrolls to and highlights that instalment. */
  const { payment_id } = await searchParams

  const response = await serverFetch(`http://localhost:3000/api/student/payments`, {
    // Cookie-scoped per student, so it must never be cached across users.
    cache: "no-store",
  })

  if (!response.ok) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-6 py-8 md:px-10">
        <header className="mb-6">
          <h1 className="text-[24px] font-bold leading-8 tracking-tight text-primary">Payments</h1>
        </header>
        <div className="rounded-xl border border-destructive/25 bg-destructive/10 px-6 py-10 text-center">
          <p className="text-[14px] leading-5 text-destructive">
            We couldn&apos;t load your payments. Reload the page to try again.
          </p>
        </div>
      </div>
    )
  }

  const body = (await response.json()) as { payments?: StudentPaymentRow[] | null }
  const payments = body.payments ?? []

  const outstanding = payments
    .filter((payment) => payment.status === "unpaid")
    .reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0)

  return (
    <div className="mx-auto w-full max-w-[1440px] px-6 py-8 md:px-10">
      <ScrollToPayment paymentId={payment_id ?? null} />

      <header className="mb-6">
        <h1 className="text-[24px] font-bold leading-8 tracking-tight text-primary">Payments</h1>
        <p className="mt-1 text-[14px] text-on-surface-variant">
          Your payment plan, its instalments, and the payments recorded against them.
        </p>
      </header>

      {payments.length === 0 ? (
        <div className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 px-6 py-14 text-center">
          <CreditCard className="mx-auto size-8 text-on-surface-variant/60" />
          <p className="mt-4 text-[14px] font-medium leading-5 text-on-surface">
            You don&apos;t have a payment plan yet
          </p>
          <p className="mt-1 text-[13px] leading-5 text-on-surface-variant">
            Enrol in a level and choose a payment plan to see your invoices here.
          </p>
        </div>
      ) : (
        <>
          <section className="mb-6 rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 px-5 py-4 shadow-[0_4px_6px_-1px_rgba(15,23,42,0.05)]">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-on-surface-variant">
              Outstanding balance
            </p>
            <p className="mt-1 font-mono text-[24px] font-bold leading-8 tabular-nums text-on-surface">
              {formatMmk(outstanding)}
            </p>
          </section>

          <div className="space-y-3">
            {payments.map((payment) => {
              const highlighted = payment.id === payment_id
              const history = payment.payment_histories ?? []
              const plan = PAYMENT_PLAN_META[payment.payment_plan]

              return (
                <section
                  key={payment.id}
                  id={`payment-${payment.id}`}
                  className={cn(
                    "overflow-hidden rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 shadow-[0_4px_6px_-1px_rgba(15,23,42,0.05)] transition-shadow",
                    highlighted && "ring-2 ring-primary/40"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant">
                        {plan?.label ?? payment.payment_plan}
                      </p>
                      <p className="mt-1 font-mono text-[18px] font-bold leading-6 tabular-nums text-on-surface">
                        {formatMmk(Number(payment.amount))}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-on-surface-variant">
                        Due
                      </p>
                      <p className="mt-1 text-[13px] font-semibold leading-[18px] text-on-surface">
                        {formatDate(payment.pay_date)}
                      </p>
                    </div>

                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize leading-4",
                        STATUS_PILL[payment.status] ?? "bg-surface-container-high text-on-surface-variant"
                      )}
                    >
                      {payment.status}
                    </span>
                  </div>

                  {payment.invoice_sent && (
                    <p className="flex items-center gap-1.5 px-5 pb-3 text-[11px] leading-4 text-on-surface-variant">
                      <ReceiptText className="size-3.5 shrink-0" />
                      Invoice emailed{payment.invoice_sent_date ? ` on ${formatDate(payment.invoice_sent_date)}` : ""}
                    </p>
                  )}

                  {history.length > 0 && (
                    <ul className="divide-y divide-outline-variant/10 border-t border-outline-variant/10 bg-surface-container-low/20">
                      {history.map((entry) => (
                        <li
                          key={entry.id}
                          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2.5 text-[12px] leading-4"
                        >
                          <span className="font-mono font-semibold tabular-nums text-on-surface">
                            {formatMmk(Number(entry.amount))}
                          </span>
                          <span className="capitalize text-on-surface-variant">
                            {entry.payment_method}
                          </span>
                          <span className="min-w-0 truncate text-on-surface-variant">
                            {entry.additional_note ?? "No note"}
                          </span>
                          <span className="text-on-surface-variant">
                            {formatDate(entry.created_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
