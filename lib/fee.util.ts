const MMK = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 })
const GBP = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" })

/** PostgREST numeric columns can arrive as strings, so both are accepted. */
function toAmount(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/** Tuition fees are stored in MMK (Myanmar Kyat). */
export function formatMmk(value: number | string | null | undefined): string {
  const amount = toAmount(value)
  return amount === null ? "Not set" : `MMK ${MMK.format(amount)}`
}

/** Exam fees are stored in GBP (sterling pound). */
export function formatGbp(value: number | string | null | undefined): string {
  const amount = toAmount(value)
  return amount === null ? "Not set" : GBP.format(amount)
}

/** Level duration is stored in months. */
export function formatDurationMonths(value: number | null | undefined): string {
  if (value === null || value === undefined) return "Not set"
  return `${value} month${value === 1 ? "" : "s"}`
}
