"use client"

import { useEffect } from "react"

/** Scrolls the instalment a notification points at into view. The page itself
 *  stays a server component; this only reads the query parameter it was given. */
export function ScrollToPayment({ paymentId }: { paymentId: string | null }) {
  useEffect(() => {
    if (!paymentId) return
    document
      .getElementById(`payment-${paymentId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" })
  }, [paymentId])

  return null
}
