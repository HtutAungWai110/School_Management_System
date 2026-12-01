import type { CreditStatus } from "@/types/score-board.type";

/** Display metadata for the `credit_status` enum, shared by the score entry
 *  panel, the student's enrolments page, and the batch score board so the same
 *  band always renders the same words and colour. */
export const CREDIT_STATUS: Record<CreditStatus, { label: string; pill: string }> = {
  distinction: {
    label: "Distinction",
    pill: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  merit: {
    label: "Merit",
    pill: "bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
  },
  pass: {
    label: "Pass",
    pill: "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  failed: {
    label: "Failed",
    pill: "bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
  },
};
