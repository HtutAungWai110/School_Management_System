"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { Check, CheckCircle2, GraduationCap, Loader2, MoreVertical, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { refetchData } from "@/lib/action.action"
import { cn } from "@/lib/utils.util"
import type { AssignmentStatus } from "@/types/assignment.type"

const MENU_ITEM =
  "flex w-full items-center gap-2 px-4 py-2 text-left text-[13px] leading-[18px] text-on-surface transition-colors hover:bg-surface-container"

/** The per-submission kebab: accept, turn down, or give a module score.
 *
 *  Accept and turn down go through the submission status endpoint; the score
 *  reuses the teacher's module score endpoint, which already owns the band
 *  calculation and the notification to the student's enrolments page. */
export default function SubmissionActions({
  submissionId,
  studentId,
  moduleId,
  status,
  initialScore = null,
  onStatusChange,
}: {
  submissionId: string
  studentId: string
  moduleId: string
  status: AssignmentStatus
  /** Current published score, used to prefill the dialog. */
  initialScore?: number | null
  onStatusChange: (submissionId: string, status: AssignmentStatus) => void
}) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)

  const [scoreOpen, setScoreOpen] = useState(false)
  const [scoreValue, setScoreValue] = useState("")
  const [scoreSaving, setScoreSaving] = useState(false)
  const [scoreError, setScoreError] = useState<string | null>(null)

  const menuRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!menuOpen) return

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }

    /* A fixed menu does not follow its cell when the table scrolls, so it is
       dismissed rather than left floating over unrelated rows. */
    function handleScroll() {
      setMenuOpen(false)
    }

    document.addEventListener("mousedown", handleClickOutside)
    window.addEventListener("scroll", handleScroll, true)
    window.addEventListener("resize", handleScroll)

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      window.removeEventListener("scroll", handleScroll, true)
      window.removeEventListener("resize", handleScroll)
    }
  }, [menuOpen])

  function toggleMenu() {
    setError(null)

    if (!menuOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      const width = 180
      const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8)
      setMenuPosition({ top: rect.bottom + 4, left })
    }

    setMenuOpen((open) => !open)
  }

  async function review(next: "accepted" | "turneddown") {
    setMenuOpen(false)
    setError(null)
    setJustSaved(false)
    setBusy(true)

    try {
      const response = await fetch(`/api/assignments/submissions/${submissionId}/status`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      })

      const body = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(body?.error ?? "Could not update this submission.")
      }

      onStatusChange(submissionId, next)
    } catch (reviewError) {
      setError(
        reviewError instanceof Error ? reviewError.message : "Could not update this submission."
      )
    } finally {
      setBusy(false)
    }
  }

  function openScore() {
    setMenuOpen(false)
    setScoreError(null)
    setScoreValue(initialScore === null ? "" : String(initialScore))
    setScoreOpen(true)
  }

  async function saveScore(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const score = Number(scoreValue)

    if (scoreValue.trim() === "" || !Number.isFinite(score) || score < 0 || score > 100) {
      setScoreError("Enter a score between 0 and 100.")
      return
    }

    setScoreSaving(true)
    setScoreError(null)

    try {
      const response = await fetch(`/api/teacher/modules/${moduleId}/scores`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, score }),
      })

      const body = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(body?.error ?? "Could not save the score.")
      }

      setScoreOpen(false)
      setScoreValue("")
      setJustSaved(true)
      // The score column reads the server data; refresh it so the new band
      // appears without a manual reload.
      await refetchData(pathname)
    } catch (saveError) {
      setScoreError(saveError instanceof Error ? saveError.message : "Could not save the score.")
    } finally {
      setScoreSaving(false)
    }
  }

  return (
    <div className="relative flex items-center justify-end gap-1" ref={menuRef}>
      {justSaved && (
        <span
          className="inline-flex items-center gap-1 text-[11px] font-[600] leading-[14px] text-primary"
          title="Score saved"
        >
          <Check className="size-3.5" />
        </span>
      )}

      <button
        ref={buttonRef}
        type="button"
        aria-label="Submission actions"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        disabled={busy}
        onClick={toggleMenu}
        className="cursor-pointer rounded-md p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <MoreVertical className="size-4" />}
      </button>

      {menuOpen && menuPosition && (
        <div
          role="menu"
          style={{ top: menuPosition.top, left: menuPosition.left }}
          className="fixed z-40 w-[180px] rounded-lg border border-outline-variant/20 bg-surface-container-lowest py-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => void review("accepted")}
            className={MENU_ITEM}
          >
            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            {status === "accepted" ? "Accepted" : "Accept"}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => void review("turneddown")}
            className={MENU_ITEM}
          >
            <XCircle className="size-4 text-destructive" />
            {status === "turneddown" ? "Turned down" : "Turn down"}
          </button>
          <button type="button" role="menuitem" onClick={openScore} className={MENU_ITEM}>
            <GraduationCap className="size-4 text-on-surface-variant" />
            Give score
          </button>
        </div>
      )}

      {error && (
        <p
          role="alert"
          style={{ top: (menuPosition?.top ?? 8) + 4, left: menuPosition?.left ?? 8 }}
          className="fixed z-30 w-[220px] rounded-md border border-destructive/20 bg-destructive/10 px-2 py-1.5 text-[11px] leading-[15px] text-destructive shadow-sm"
        >
          {error}
        </p>
      )}

      {scoreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Give score"
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setScoreOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/40"
          />

          <form
            onSubmit={(event) => void saveScore(event)}
            className="relative w-full max-w-[360px] overflow-hidden rounded-2xl bg-surface-container-lowest shadow-2xl"
          >
            <div className="px-6 pb-5 pt-6">
              <div className="flex size-11 items-center justify-center rounded-full bg-primary-fixed/40 text-on-primary-fixed-variant">
                <GraduationCap className="size-5" />
              </div>
              <h2 className="mt-4 text-[18px] font-[800] leading-[26px] text-on-surface">
                Give score
              </h2>
              <p className="mt-1 text-[13px] leading-[19px] text-on-surface-variant">
                Enter a score from 0 to 100. The band is worked out automatically and the student
                is notified.
              </p>

              <label
                htmlFor={`score-${submissionId}`}
                className="mt-4 block text-[11px] font-[600] uppercase tracking-wider text-on-surface-variant"
              >
                Score
              </label>
              <input
                id={`score-${submissionId}`}
                type="number"
                min={0}
                max={100}
                step="0.01"
                inputMode="decimal"
                autoFocus
                value={scoreValue}
                onChange={(event) => setScoreValue(event.target.value)}
                className={cn(
                  "mt-1 h-10 w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-3",
                  "font-mono text-[14px] tabular-nums text-on-surface outline-none transition-colors",
                  "placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-3 focus:ring-primary/15"
                )}
                placeholder="85"
              />

              {scoreError && (
                <p role="alert" className="mt-2 text-[12px] leading-[16px] text-destructive">
                  {scoreError}
                </p>
              )}
            </div>

            <footer className="flex justify-end gap-3 border-t border-outline-variant/20 bg-surface-container-low/20 px-6 py-4">
              <Button type="button" variant="outline" onClick={() => setScoreOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={scoreSaving}>
                {scoreSaving && <Loader2 className="animate-spin" />}
                Save score
              </Button>
            </footer>
          </form>
        </div>
      )}
    </div>
  )
}
