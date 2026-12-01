"use client"

import { useEffect } from "react"

import { LEVEL_LABELS } from "@/components/levels/level-utils"
import { cn } from "@/lib/utils.util"
import { type EnrollmentLevelGroup } from "@/lib/enrollment.util"
import type { EnrollmentStatus } from "@/types/enrollment.type"
import type { CreditStatus } from "@/types/score-board.type"

const HIGHLIGHT_ID = "highlighted-enrollment"

/** `unassigned` is the default a freshly requested module sits at until an
 *  administrator approves it (which then sets `assigned`), so it reads as
 *  pending here. `assigned` is the normal state for a module you hold, and an
 *  unrecognised value falls through to its own text rather than being
 *  mislabelled as pending — a wrong status is worse than an ugly one. */
const STATUS: Record<EnrollmentStatus, { label: string; pill: string }> = {
  assigned: { label: "Enrolled", pill: "bg-brand-soft text-primary" },
  unassigned: {
    label: "Pending approval",
    pill: "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  completed: {
    label: "Completed",
    pill: "bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
  },
}

const UNKNOWN_STATUS = "bg-surface-container-high text-on-surface-variant"

/** Ordinary UI bands rather than the enum's lowercase form. */
const CREDIT: Record<CreditStatus, { label: string; pill: string }> = {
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
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

function formatScore(score: number | null) {
  if (score === null || !Number.isFinite(score)) return "—"
  return Number.isInteger(score) ? String(score) : String(Number(score.toFixed(2)))
}

export default function StudentEnrollmentGroups({
  groups,
  highlightedModuleId = null,
}: {
  groups: EnrollmentLevelGroup[]
  highlightedModuleId?: string | null
}) {
  /* The row is already in the DOM on mount, so scrolling is a one-off after
     hydration rather than a navigation hack. `HIGHLIGHT_ID` is only ever on
     the first matching row, which keeps duplicate module ids from producing
     duplicate anchors. */
  useEffect(() => {
    if (!highlightedModuleId) return
    document
      .getElementById(HIGHLIGHT_ID)
      ?.scrollIntoView({ behavior: "smooth", block: "center" })
  }, [highlightedModuleId])

  if (groups.length === 0) {
    return (
      <div className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 px-6 py-14 text-center">
        <p className="text-[14px] font-medium leading-5 text-on-surface">
          You aren&apos;t enrolled in any modules yet
        </p>
        <p className="mt-1 text-[13px] leading-5 text-on-surface-variant">
          Once you enrol from the levels page, your modules are listed here by level.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section
          key={group.id}
          className="overflow-hidden rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 shadow-[0_4px_6px_-1px_rgba(15,23,42,0.05)]"
        >
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-outline-variant/15 px-5 py-4">
            <div className="min-w-0">
              <h2 className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-primary">
                {group.description}
              </h2>
              {group.number && (
                <p className="mt-1 text-[15px] font-semibold leading-6 text-on-surface">
                  {LEVEL_LABELS[group.number] ?? `Level ${group.number}`}
                </p>
              )}
            </div>
            <p className="font-mono text-[12px] leading-4 tabular-nums text-on-surface-variant">
              {group.enrollments.length} module{group.enrollments.length === 1 ? "" : "s"}
            </p>
          </header>

          <ul className="divide-y divide-outline-variant/15">
            {group.enrollments.map((enrollment) => {
              const status = STATUS[enrollment.status] ?? {
                label: enrollment.status,
                pill: UNKNOWN_STATUS,
              }
              const credit = enrollment.credit ? CREDIT[enrollment.credit] : null
              const isHighlighted =
                Boolean(highlightedModuleId) && enrollment.module?.id === highlightedModuleId

              return (
                <li
                  key={enrollment.id}
                  id={isHighlighted ? HIGHLIGHT_ID : undefined}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors sm:gap-6",
                    isHighlighted && "bg-primary/5 ring-2 ring-inset ring-primary/35"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0 rounded bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] font-medium leading-4 text-primary">
                      {enrollment.module?.code ?? "—"}
                    </span>
                    <span className="truncate text-[14px] font-medium leading-5 text-on-surface">
                      {enrollment.module?.title ?? "Unknown module"}
                    </span>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 sm:gap-4">
                    <div className="text-right">
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-on-surface-variant">
                        Score
                      </p>
                      <p className="mt-0.5 font-mono text-[14px] font-semibold leading-4 tabular-nums text-on-surface">
                        {formatScore(enrollment.score)}
                      </p>
                    </div>

                    {credit && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-4 ${credit.pill}`}
                      >
                        {credit.label}
                      </span>
                    )}

                    <span className="font-mono text-[11px] leading-4 text-on-surface-variant">
                      {formatDate(enrollment.enrolledAt)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-4 ${status.pill}`}
                    >
                      {status.label}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
