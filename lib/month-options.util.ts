export type MonthOption = { label: string; value: string }

/** Sentinel for "no month filter"; the month combobox writes it to the URL so
 *  it stays distinguishable from a missing parameter (which means "this
 *  month"). */
export const ALL_MONTHS = "all"

export function currentMonthValue(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
}

/** The last 12 months, newest first, for month comboboxes.
 *  Values are `YYYY-MM`, plus an "all" entry. */
export function monthOptions(now = new Date()): MonthOption[] {
  const options: MonthOption[] = [{ label: "All months", value: ALL_MONTHS }]

  for (let i = 0; i < 12; i += 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`

    let label = date.toLocaleDateString("en-US", { month: "long", year: "numeric" })
    if (i === 0) label = "This month"
    else if (i === 1) label = "Last month"

    options.push({ label, value })
  }

  return options
}

/**
 * The month a payments page should actually filter by.
 *
 * A missing URL parameter means the default: this month. `all` turns the
 * filter off. Anything else is passed through.
 */
export function resolveMonthFilter(month: string | undefined, now = new Date()): string {
  if (month === undefined) return currentMonthValue(now)
  if (month === ALL_MONTHS) return ""
  return month
}
