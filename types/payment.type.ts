/** Mirrors the `payment_plan_type` enum. */
export type PaymentPlanType = "100%" | "30/30/45" | "monthly";

/** Mirrors the `payment_status` enum. */
export type PaymentStatus = "paid" | "unpaid";

/** Mirrors the `payment_method` enum. */
export type PaymentMethod = "cash" | "banking";

/** One instalment of a student's payment plan (`payments`). */
export type Payment = {
  id: string;
  student_id: string;
  payment_plan: PaymentPlanType;
  amount: number | string;
  status: PaymentStatus;
  pay_date: string | null;
  created_at: string;
};

/** One actual payment recorded against an instalment (`payment_histories`). */
export type PaymentHistory = {
  id: string;
  student_id: string;
  payment_id: string;
  amount: number | string;
  payment_method: PaymentMethod;
  transaction_screenshot: string | null;
  additional_note: string | null;
  created_at: string;
};

/** An instalment with its recorded payments embedded, as the student payments
 *  page reads it. */
export type PaymentHistoryEntry = Pick<
  PaymentHistory,
  "id" | "amount" | "payment_method" | "transaction_screenshot" | "additional_note" | "created_at"
>;

export type StudentPaymentRow = Payment & {
  invoice_sent: boolean;
  invoice_sent_date: string | null;
  payment_histories: PaymentHistoryEntry[] | null;
};

/** One row of the admin payment tracking table, with the owning student and
 *  the receipts recorded against it. */
export type AdminPaymentRow = Payment & {
  invoice_sent: boolean;
  invoice_sent_date: string | null;
  profiles: { id: string; full_name: string; email: string } | null;
  payment_histories: PaymentHistoryEntry[] | null;
};
