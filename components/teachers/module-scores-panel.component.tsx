"use client"

import { useState } from "react"
import { Check, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils.util"
import type { CreditStatus, ModuleScoreStudent } from "@/types/score-board.type"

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

function initialValue(score: number | null) {
  return score === null ? "" : String(score)
}

export default function ModuleScoresPanel({
  moduleId,
  students,
}: {
  moduleId: string
  students: ModuleScoreStudent[]
}) {
  const [rows, setRows] = useState(students)
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(students.map((student) => [student.id, initialValue(student.score)]))
  )
  const [savingId, setSavingId] = useState<string | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function save(event: React.FormEvent<HTMLFormElement>, student: ModuleScoreStudent) {
    event.preventDefault()

    const raw = (values[student.id] ?? "").trim()
    const score = Number(raw)

    if (raw === "" || !Number.isFinite(score) || score < 0 || score > 100) {
      setError(`Enter a score between 0 and 100 for ${student.full_name}.`)
      return
    }

    setError(null)
    setSavedId(null)
    setSavingId(student.id)

    try {
      const response = await fetch(`/api/teacher/modules/${moduleId}/scores`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: student.id, score }),
      })

      const body = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(body?.error ?? "Something went wrong while saving the score.")
      }

      setRows((prev) =>
        prev.map((row) =>
          row.id === student.id
            ? { ...row, score: Number(body.score), credit: body.credit as CreditStatus }
            : row
        )
      )
      setValues((prev) => ({ ...prev, [student.id]: String(Number(body.score)) }))
      setSavedId(student.id)
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Something went wrong while saving the score."
      )
    } finally {
      setSavingId(null)
    }
  }

  if (rows.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 px-6 py-16 text-center">
        <p className="text-[15px] font-[600] leading-[22px] text-on-surface">No students to score yet</p>
        <p className="mt-1 text-[13px] leading-[18px] text-on-surface-variant">
          Students appear here once they are enrolled in this module and assigned to one of your
          batches.
        </p>
      </div>
    )
  }

  return (
    <div className="mt-8 overflow-hidden rounded-xl border border-primary/10 bg-surface-container-lowest shadow-[0_4px_6px_-1px_rgba(15,23,42,0.05)]">
      {error && (
        <p className="mx-6 mt-4 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-[13px] leading-[18px] text-destructive">
          {error}
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead className="bg-surface-container-low">
            <tr>
              {["Student", "Score", "Band", ""].map((heading) => (
                <th
                  key={heading}
                  className="px-6 py-3 text-[11px] font-[600] uppercase tracking-wider text-on-surface-variant"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((student) => {
              const credit = student.credit ? CREDIT[student.credit] : null

              return (
                <tr key={student.id} className="border-b border-primary/10 last:border-b-0">
                  <td className="px-6 py-4">
                    <p className="text-[14px] font-[600] leading-[20px] text-on-surface">
                      {student.full_name}
                    </p>
                    <p className="text-[12px] leading-[16px] text-on-surface-variant">{student.email}</p>
                  </td>
                  <td className="px-6 py-4">
                    <form
                      className="flex items-center gap-2"
                      onSubmit={(event) => void save(event, student)}
                    >
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        inputMode="decimal"
                        aria-label={`Score for ${student.full_name}`}
                        value={values[student.id] ?? ""}
                        onChange={(event) => {
                          setSavedId(null)
                          setValues((prev) => ({ ...prev, [student.id]: event.target.value }))
                        }}
                        placeholder="—"
                        className="h-9 w-24 rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-2.5 font-mono text-[13px] tabular-nums text-on-surface outline-none transition-colors placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-3 focus:ring-primary/15"
                      />
                      <Button type="submit" size="sm" disabled={savingId === student.id}>
                        {savingId === student.id ? (
                          <Loader2 className="animate-spin" />
                        ) : savedId === student.id ? (
                          <Check />
                        ) : null}
                        {savedId === student.id ? "Saved" : "Save"}
                      </Button>
                    </form>
                  </td>
                  <td className="px-6 py-4">
                    {credit ? (
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-[600] leading-4",
                          credit.pill
                        )}
                      >
                        {credit.label}
                      </span>
                    ) : (
                      <span className="text-[12px] leading-4 text-on-surface-variant">Not scored</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className="font-mono text-[12px] leading-4 tabular-nums text-on-surface-variant">
                      {student.score === null ? "" : `${student.score} / 100`}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
