"use client"

import { useState } from "react"
import { ChevronDown, ReceiptText } from "lucide-react"

import { PaymentHistoryList } from "@/components/payments/payment-history-list.component"
import { cn } from "@/lib/utils.util"
import type { PaymentHistoryEntry } from "@/types/payment.type"

/**
 * Collapsible list of the payments recorded against one instalment.
 *
 * Collapsed by default so a long plan stays scannable; the count on the button
 * is what says there is something inside.
 */
export function PaymentHistory({ history }: { history: PaymentHistoryEntry[] }) {
  const [open, setOpen] = useState(false)

  if (history.length === 0) return null

  return (
    <div className="border-t border-outline-variant/10">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-2.5 text-left transition-colors hover:bg-surface-container-low/40"
      >
        <span className="inline-flex items-center gap-1.5 text-[12px] font-[600] leading-4 text-primary">
          <ReceiptText className="size-3.5" />
          Payment history ({history.length})
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-on-surface-variant transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div className="bg-surface-container-low/20">
          <PaymentHistoryList history={history} />
        </div>
      )}
    </div>
  )
}
