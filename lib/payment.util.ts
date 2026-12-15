import type { PaymentPlanType } from "@/types/payment.type";

/** One instalment the server will create for a chosen plan. */
export type ScheduledPayment = {
  amount: number;
  /** Local calendar day, `YYYY-MM-DD`. */
  payDate: string;
};

export const PAYMENT_PLAN_META: Record<
  PaymentPlanType,
  { label: string; note: string; multiplier: number }
> = {
  "100%": { label: "Pay in full", note: "100% downpayment · no increase", multiplier: 1 },
  "30/30/45": { label: "30 / 30 / 45", note: "3 instalments · 5% increase", multiplier: 1.05 },
  monthly: { label: "Monthly", note: "12 months · 10% increase", multiplier: 1.1 },
};

export const PAYMENT_PLAN_ORDER: PaymentPlanType[] = ["100%", "30/30/45", "monthly"];

/** The 10-day grace: a month-end due date closer than this is too soon, so the
 *  plan starts on the 1st of the next month instead. */
const MIN_DAYS_TO_MONTH_END = 10;

const DAY_MS = 86_400_000;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function dateOnly(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** `month` may overflow (e.g. 13); the Date constructor rolls it over. */
function endOfMonth(year: number, month: number): Date {
  return new Date(year, month + 1, 0);
}

function formatDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Splits a total evenly, the last row absorbing the rounding remainder so the
 *  rows always add up to the total exactly. */
function splitEven(total: number, count: number): number[] {
  const each = round2(total / count);
  const amounts = new Array<number>(count).fill(each);
  amounts[count - 1] = round2(total - each * (count - 1));
  return amounts;
}

/**
 * `YYYY-MM` -> the half-open due-date window for that month, or null when the
 * value is malformed. Shared by the admin and student payment lists so a month
 * always means the same thing: a `pay_date` window, not a creation window.
 */
export function paymentMonthWindow(
  month: string
): { start: string; end: string } | null {
  const [year, monthNum] = month.split("-").map(Number);

  if (!Number.isInteger(year) || !Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
    return null;
  }

  const start = `${year}-${String(monthNum).padStart(2, "0")}-01`;
  const next = new Date(year, monthNum, 1);
  const end = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;

  return { start, end };
}

/** The signed-URL redirect route for a stored transaction receipt. */
export function paymentReceiptLink(path: string): string {
  return `/api/payments/receipt?path=${encodeURIComponent(path)}`;
}

/** Splits by ratio, normalising the last row against the rounded target. */
function splitByRatio(total: number, ratios: number[]): number[] {
  const target = round2(total * ratios.reduce((sum, ratio) => sum + ratio, 0));
  const amounts = ratios.map((ratio) => round2(total * ratio));
  const sum = round2(amounts.reduce((acc, amount) => acc + amount, 0));
  amounts[amounts.length - 1] = round2(amounts[amounts.length - 1] + (target - sum));
  return amounts;
}

/**
 * The instalments for one level enrollment.
 *
 * Amounts:
 * - `100%`: the tuition once.
 * - `30/30/45`: 30%, 30% and 45% of tuition, i.e. 105% in total (the 5%
 *   increase is the split itself).
 * - `monthly`: tuition + 10%, in 12 equal rows.
 *
 * Dates are month-ends, with the first one on the current month:
 * - `100%`: one row.
 * - `30/30/45`: this month, then +3 and +6 months.
 * - `monthly`: 12 consecutive month-ends.
 *
 * When this month's end is 10 days away or less, the first row moves to the
 * 1st of next month. For the monthly plan the following rows stay on
 * month-ends, so the first month carries two rows (the 1st and the month-end)
 * and there are still 12 in total. Later `30/30/45` rows keep their quarter
 * month-ends.
 */
export function buildPaymentSchedule({
  tuition,
  plan,
  now = new Date(),
}: {
  tuition: number;
  plan: PaymentPlanType;
  now?: Date;
}): ScheduledPayment[] {
  const today = dateOnly(now);
  const year = today.getFullYear();
  const month = today.getMonth();

  const daysToMonthEnd = Math.round(
    (endOfMonth(year, month).getTime() - today.getTime()) / DAY_MS
  );
  const startsNextMonth = daysToMonthEnd <= MIN_DAYS_TO_MONTH_END;

  const firstDate = startsNextMonth ? new Date(year, month + 1, 1) : endOfMonth(year, month);

  const dates: Date[] = [];

  if (plan === "100%") {
    dates.push(firstDate);
  } else if (plan === "30/30/45") {
    dates.push(firstDate, endOfMonth(year, month + 3), endOfMonth(year, month + 6));
  } else if (startsNextMonth) {
    dates.push(firstDate);
    for (let offset = 1; offset <= 11; offset += 1) {
      dates.push(endOfMonth(year, month + offset));
    }
  } else {
    for (let offset = 0; offset <= 11; offset += 1) {
      dates.push(endOfMonth(year, month + offset));
    }
  }

  const total = round2(tuition * PAYMENT_PLAN_META[plan].multiplier);

  const amounts =
    plan === "100%"
      ? [round2(tuition)]
      : plan === "30/30/45"
        ? splitByRatio(tuition, [0.3, 0.3, 0.45])
        : splitEven(total, 12);

  return dates.map((date, index) => ({
    amount: amounts[index],
    payDate: formatDate(date),
  }));
}
