"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"
import { CheckCircle2, ChevronDown, Loader2, Mail, Undo2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PaymentHistoryList } from "@/components/payments/payment-history-list.component"
import { refetchData } from "@/lib/action.action"
import { cn } from "@/lib/utils.util"
import type { AdminPaymentRow as AdminPaymentRowData } from "@/types/payment.type"

function formatAmount(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value
  if (!Number.isFinite(n)) return "—"
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "MMK",
    maximumFractionDigits: 0,
  }).format(n)
}

function formatDate(value: string | null): string {
  if (!value) return "—"
  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

/**
 * One payment row with an expandable history and the admin actions.
 *
 * Client-side because the expander and the action buttons need state; the rest
 * of the page stays a server component. The status shown here is optimistic and
 * the page is revalidated after each write, so the prop wins again on refresh.
 */
export function AdminPaymentRow({
  payment,
  defaultExpanded = false,
}: {
  payment: AdminPaymentRowData
  /** Opened from a notification that points at this instalment. */
  defaultExpanded?: boolean
}) {
  const pathname = usePathname()

  const [expanded, setExpanded] = useState(defaultExpanded)
  const [status, setStatus] = useState(payment.status)
  const [busy, setBusy] = useState<null | "status" | "reminder">(null)
  const [error, setError] = useState<string | null>(null)
  const [reminderSent, setReminderSent] = useState(false)

  const student = payment.profiles
  const history = payment.payment_histories ?? []
  const lastPayment = history[0]

  async function updateStatus(next: "paid" | "unpaid") {
    setBusy("status")
    setError(null)

    try {
      const response = await fetch(`/api/admin/payments/${payment.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      })

      const body = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(body?.error ?? "Could not update the payment.")
      }

      setStatus(next)
      await refetchData(pathname)
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update the payment.")
    } finally {
      setBusy(null)
    }
  }

  async function sendReminder() {
    setBusy("reminder")
    setError(null)
    setReminderSent(false)

    try {
      const response = await fetch(`/api/admin/payments/${payment.id}/reminder`, {
        method: "POST",
        credentials: "include",
      })

      const body = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(body?.error ?? "Could not send the reminder.")
      }

      setReminderSent(true)
    } catch (reminderError) {
      setError(
        reminderError instanceof Error ? reminderError.message : "Could not send the reminder."
      )
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <tr className="border-b border-outline-variant/5 last:border-b-0 hover:bg-surface-container-low/50">
        <td className="px-6 py-4">
          <div>
            <p className="text-[14px] font-[600] leading-[20px] text-on-surface">
              {student?.full_name ?? "Unknown"}
            </p>
            <p className="max-w-[200px] truncate text-[12px] leading-[16px] text-on-surface-variant">
              {student?.email ?? "—"}
            </p>
          </div>
        </td>
        <td className="px-6 py-4 text-[14px] leading-[20px] text-on-surface">
          {payment.payment_plan}
        </td>
        <td className="px-6 py-4 text-right text-[14px] font-[600] leading-[20px] text-on-surface">
          {formatAmount(payment.amount)}
        </td>
        <td className="px-6 py-4 text-center">
          <span
            className={cn(
              "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-[600] leading-[14px] capitalize",
              status === "paid"
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
            )}
          >
            {status}
          </span>
        </td>
        <td className="px-6 py-4 text-center text-[13px] leading-[18px] text-on-surface-variant">
          {formatDate(payment.pay_date)}
        </td>
        <td className="px-6 py-4 text-center text-[13px] leading-[18px] text-on-surface-variant">
          {formatDate(payment.created_at)}
        </td>
        <td className="px-6 py-4 text-center">
          {payment.invoice_sent ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-[600] leading-[14px] text-emerald-700 dark:text-emerald-400">
              <Mail className="size-3.5" />
              Sent
            </span>
          ) : (
            <span className="text-[12px] leading-[16px] text-on-surface-variant">—</span>
          )}
        </td>
        <td className="px-6 py-4 text-center">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-[500] text-primary hover:underline"
          >
            {history.length > 0
              ? `${history.length} payment${history.length > 1 ? "s" : ""}`
              : "Details"}
            {history.length > 0 && (
              <span className="text-[11px] text-on-surface-variant">
                ({formatAmount(lastPayment?.amount ?? 0)})
              </span>
            )}
            <ChevronDown
              className={cn("size-4 transition-transform duration-200", expanded && "rotate-180")}
            />
          </button>
        </td>
      </tr>

      {expanded && (
        <tr className="border-b border-outline-variant/10 bg-surface-container-low/30">
          <td colSpan={8} className="px-6 py-4">
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {status === "paid" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => void updateStatus("unpaid")}
                  >
                    {busy === "status" ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Undo2 />
                    )}
                    Mark unpaid
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() => void updateStatus("paid")}
                  >
                    {busy === "status" ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <CheckCircle2 />
                    )}
                    Mark paid
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() => void sendReminder()}
                >
                  {busy === "reminder" ? <Loader2 className="animate-spin" /> : <Mail />}
                  Send reminder
                </Button>

                {reminderSent && (
                  <span className="text-[11px] font-[600] leading-[14px] text-primary">
                    Reminder queued
                  </span>
                )}
              </div>

              {error && (
                <p role="alert" className="text-[12px] leading-[16px] text-destructive">
                  {error}
                </p>
              )}

              {history.length === 0 ? (
                <p className="text-[12px] leading-[16px] text-on-surface-variant">
                  No payments recorded yet.
                </p>
              ) : (
                <div className="overflow-hidden rounded-lg border border-outline-variant/15 bg-surface-container-lowest">
                  <PaymentHistoryList history={history} />
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
