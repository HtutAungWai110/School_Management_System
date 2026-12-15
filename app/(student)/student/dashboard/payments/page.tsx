import { CreditCard, ReceiptText } from "lucide-react"

import { ScrollToPayment } from "@/components/students/scroll-to-payment.component"
import { SendTransactionForm } from "@/components/students/send-transaction-form.component"
import { PaymentHistory } from "@/components/students/payment-history.component"
import { StatusTabs } from "@/components/search/status-tabs.component"
import FilterButton from "@/components/search/filter-dropdown.component"
import { formatMmk } from "@/lib/fee.util"
import { monthOptions, resolveMonthFilter } from "@/lib/month-options.util"
import { PAYMENT_PLAN_META } from "@/lib/payment.util"
import { serverFetch } from "@/lib/server.service"
import { cn } from "@/lib/utils.util"
import type { StudentPaymentRow } from "@/types/payment.type"

const STATUS_PILL: Record<string, string> = {
  paid: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  unpaid: "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
}

const STATUS_OPTIONS = [
  { label: "All", value: "" },
  { label: "Paid", value: "paid" },
  { label: "Unpaid", value: "unpaid" },
] as const

const MONTH_OPTIONS = monthOptions()

function formatDate(value: string | null): string {
  if (!value) return "No due date"
  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

export default async function StudentPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ payment_id?: string; status?: string; month?: string }>
}) {
  /* A payment-invoice notification links here with `?payment_id=`. That never
     filters the list: the page scrolls to and highlights the instalment. The
     status and month filters are separate and optional. */
  const { payment_id, status, month } = await searchParams

  /* No month in the URL means this month, not all months. */
  const currentMonth = resolveMonthFilter(month)

  const params = new URLSearchParams()
  if (status) params.set("status", status)
  if (currentMonth) params.set("month", currentMonth)
  const query = params.toString()

  const response = await serverFetch(
    `http://localhost:3000/api/student/payments${query ? `?${query}` : ""}`,
    {
      // Cookie-scoped per student, so it must never be cached across users.
      cache: "no-store",
    }
  )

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

  const body = (await response.json()) as {
    payments?: StudentPaymentRow[] | null
    outstanding?: number
  }
  const payments = body.payments ?? []
  // The API sums every unpaid row, so the balance does not move with a filter.
  const outstanding = body.outstanding ?? 0
  /* The default month filter is not a user choice: only an explicit status or
     month in the URL counts as filtering for the empty states. */
  const filtering = Boolean(status) || month !== undefined

  return (
    <div className="mx-auto w-full max-w-[1440px] px-6 py-8 md:px-10">
      <ScrollToPayment paymentId={payment_id ?? null} />

      <header className="mb-6">
        <h1 className="text-[24px] font-bold leading-8 tracking-tight text-primary">Payments</h1>
        <p className="mt-1 text-[14px] text-on-surface-variant">
          Your payment plan, its instalments, and the payments recorded against them.
        </p>
      </header>

      {payments.length === 0 && !filtering ? (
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
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <StatusTabs options={STATUS_OPTIONS} />
            <FilterButton
              options={MONTH_OPTIONS}
              label="Due month"
              paramName="month"
              defaultValue={currentMonth}
            />
          </div>

          <section className="mb-6 rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 px-5 py-4 shadow-[0_4px_6px_-1px_rgba(15,23,42,0.05)]">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-on-surface-variant">
              Outstanding balance
            </p>
            <p className="mt-1 font-mono text-[24px] font-bold leading-8 tabular-nums text-on-surface">
              {formatMmk(outstanding)}
            </p>
            {outstanding > 0 && !payments.some((payment) => payment.status === "unpaid") && (
              <p className="mt-2 text-[12px] leading-4 text-on-surface-variant">
                The unpaid instalments are outside this month&apos;s filter.{" "}
                <a
                  href="/student/dashboard/payments?month=all"
                  className="font-[600] text-primary hover:underline"
                >
                  Show all months
                </a>
              </p>
            )}
          </section>

          {payments.length === 0 ? (
            <div className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 px-6 py-14 text-center">
              <p className="text-[14px] font-medium leading-5 text-on-surface">
                No payments match these filters
              </p>
              <p className="mt-1 text-[13px] leading-5 text-on-surface-variant">
                Try another status or due month.
              </p>
            </div>
          ) : (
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

                    {history.length > 0 && <PaymentHistory history={history} />}

                    {payment.status === "unpaid" && (
                      <div className="px-5 pb-4">
                        <SendTransactionForm
                          paymentId={payment.id}
                          amount={Number(payment.amount)}
                        />
                      </div>
                    )}
                  </section>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
