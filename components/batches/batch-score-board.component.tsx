"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ChevronDown, GraduationCap, Loader2, Search } from "lucide-react"

import { CREDIT_STATUS } from "@/lib/score.util"
import { cn } from "@/lib/utils.util"
import type { BatchScoreStudent } from "@/types/score-board.type"

function formatScore(score: number) {
  return Number.isInteger(score) ? String(score) : String(Number(score.toFixed(2)))
}

/**
 * Read-only score board for one batch.
 *
 * The board is collapsed by default and the scores are not fetched until it is
 * opened (or the admin starts typing a student's name), so the batch page does
 * not pay for the score query on every visit.
 *
 * Every module a student is enrolled in at the batch's levels is listed, in the
 * order the service returned it (by module code). A module without a published
 * score is shown as "Not scored" instead of a zero, because a zero is a real
 * score that a teacher can give.
 */
export default function BatchScoreBoard({ batchId }: { batchId: string }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [students, setStudents] = useState<BatchScoreStudent[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /* One fetch per mount at most. The board does not refetch on collapse, so
     reopening it is instant; a failed request clears the flag so expanding
     again retries instead of leaving the panel permanently empty. */
  const loadedRef = useRef(false)
  const controllerRef = useRef<AbortController | null>(null)

  const load = useCallback(async () => {
    if (loadedRef.current) return
    loadedRef.current = true

    const controller = new AbortController()
    controllerRef.current = controller
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/batches/${batchId}/scores`, {
        credentials: "include",
        signal: controller.signal,
      })

      const body = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(body?.error ?? "Could not load the score board.")
      }

      setStudents((body?.students ?? []) as BatchScoreStudent[])
    } catch (loadError) {
      if (controller.signal.aborted) return
      loadedRef.current = false
      setError(
        loadError instanceof Error ? loadError.message : "Could not load the score board."
      )
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [batchId])

  useEffect(() => {
    return () => controllerRef.current?.abort()
  }, [])

  function toggle() {
    const next = !open
    setOpen(next)
    if (next) void load()
  }

  function handleQuery(value: string) {
    setQuery(value)

    /* Typing is the other way in: it opens the board and starts the fetch even
       if the admin never clicked the header. */
    if (!open) setOpen(true)
    void load()
  }

  const term = query.trim().toLowerCase()
  const filtered =
    students?.filter(
      (student) =>
        !term ||
        student.full_name.toLowerCase().includes(term) ||
        student.email.toLowerCase().includes(term)
    ) ?? null

  return (
    <div className="overflow-hidden rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 shadow-[0_4px_6px_-1px_rgba(15,23,42,0.05)]">
      <div className="flex flex-col gap-3 border-b border-outline-variant/10 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls="batch-score-board"
          className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
        >
          <GraduationCap className="size-4 shrink-0 text-on-surface-variant" />
          <span className="min-w-0">
            <span className="block text-[16px] font-[600] leading-[24px] text-on-surface">
              Score board
            </span>
            <span className="block text-[12px] leading-[16px] text-on-surface-variant">
              Scores for the modules students are enrolled in at this batch&apos;s levels.
            </span>
          </span>
          <ChevronDown
            className={cn(
              "ml-1 size-4 shrink-0 text-on-surface-variant transition-transform duration-200",
              open && "rotate-180"
            )}
          />
        </button>

        <div className="relative shrink-0 sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-on-surface-variant/70" />
          <input
            type="search"
            value={query}
            onChange={(event) => handleQuery(event.target.value)}
            aria-label="Search students by name or email"
            placeholder="Search student…"
            className="h-9 w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest pl-8 pr-3 text-[13px] leading-[18px] text-on-surface outline-none transition-colors placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-3 focus:ring-primary/15"
          />
        </div>
      </div>

      {open && (
        <div id="batch-score-board">
          {loading ? (
            <p className="flex items-center justify-center gap-2 px-6 py-16 text-[13px] leading-5 text-on-surface-variant">
              <Loader2 className="size-4 animate-spin" />
              Loading scores…
            </p>
          ) : error ? (
            <div className="px-6 py-16 text-center">
              <p role="alert" className="text-[13px] leading-5 text-destructive">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-3 cursor-pointer text-[12px] font-[600] leading-4 text-primary hover:underline"
              >
                Try again
              </button>
            </div>
          ) : filtered && filtered.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-[14px] font-[600] leading-[20px] text-on-surface">
                No students match {term ? `“${query.trim()}”` : "this batch"}
              </p>
              <p className="mt-1 text-[12px] leading-[16px] text-on-surface-variant">
                {term
                  ? "Try a different name or email."
                  : "Once students join this batch, their module scores appear here."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-outline-variant/15">
              {filtered?.map((student) => {
                const scored = student.modules.filter((module) => module.score !== null).length

                return (
                  <li key={student.id} className="px-6 py-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-[600] leading-[20px] text-on-surface">
                          {student.full_name}
                        </p>
                        <p className="truncate text-[12px] leading-[16px] text-on-surface-variant">
                          {student.email}
                        </p>
                      </div>
                      <p className="font-mono text-[11px] leading-4 tabular-nums text-on-surface-variant">
                        {scored} of {student.modules.length} scored
                      </p>
                    </div>

                    {student.modules.length === 0 ? (
                      <p className="mt-3 text-[13px] leading-[18px] text-on-surface-variant">
                        No modules enrolled at this batch&apos;s levels.
                      </p>
                    ) : (
                      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {student.modules.map((module) => {
                          const credit = module.credit ? CREDIT_STATUS[module.credit] : null

                          return (
                            <li
                              key={module.id}
                              className="flex items-center justify-between gap-3 rounded-lg border border-outline-variant/15 bg-surface-container-low/20 px-3 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="shrink-0 rounded bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] font-medium leading-4 text-primary">
                                  {module.code}
                                </span>
                                <span className="truncate text-[13px] leading-[18px] text-on-surface">
                                  {module.title}
                                </span>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                {module.score === null ? (
                                  <span className="font-mono text-[11px] leading-4 text-on-surface-variant/70">
                                    Not scored
                                  </span>
                                ) : (
                                  <>
                                    <span className="font-mono text-[13px] font-semibold leading-4 tabular-nums text-on-surface">
                                      {formatScore(module.score)}
                                    </span>
                                    {credit && (
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold leading-4 ${credit.pill}`}
                                      >
                                        {credit.label}
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
