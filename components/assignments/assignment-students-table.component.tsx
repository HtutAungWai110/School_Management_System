"use client"

import { useEffect, useRef, useState } from "react"
import { Check, CheckCheck, Download, FileText, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils.util"
import { CREDIT_STATUS } from "@/lib/score.util"
import { useSubmissionDownload } from "@/hooks/use-submission-download.hook"
import SubmissionActions from "@/components/assignments/submission-actions.component"
import type { AssignmentStatus } from "@/types/assignment.type"
import type { AssignmentStudent } from "@/types/batch.type"

const nameW = "w-[13%]"
const emailW = "w-[16%]"
const phoneW = "w-[10%]"
const fileW = "w-[12%]"
const turnedInW = "w-[12%]"
const receivedW = "w-[10%]"
const statusW = "w-[9%]"
const scoreW = "w-[10%]"
const actionsW = "w-[8%]"

function formatScore(score: number): string {
  return Number.isInteger(score) ? String(score) : String(Number(score.toFixed(2)))
}

const STATUS: Record<AssignmentStatus, { label: string; pill: string }> = {
  inreview: {
    label: "In review",
    pill: "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  accepted: {
    label: "Accepted",
    pill: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  turneddown: {
    label: "Turned down",
    pill: "bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
  },
}

function formatTurnedIn(value: string): string {
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

export function AssignmentStudentsTable({
  students,
  moduleId,
  canManage = false,
  highlightStudentId,
}: {
  students: AssignmentStudent[]
  moduleId: string
  /** Only the teacher's own assignments page gets the review menu; the admin
   *  and batch views stay read-only so nothing changes under them. */
  canManage?: boolean
  /** The student a submission notification points at: their row is scrolled to
   *  and highlighted once the table opens. */
  highlightStudentId?: string
}) {
  const { download, pendingId, error: downloadError } = useSubmissionDownload()
  const highlightRef = useRef<HTMLTableRowElement>(null)

  useEffect(() => {
    if (!highlightStudentId) return
    highlightRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
  }, [highlightStudentId])

  /* Overrides only this component's optimistic marks, keyed by submission id.
     The prop stays authoritative for anything untouched, so a refetch still
     corrects anything the server disagrees with. */
  const [received, setReceived] = useState<Record<string, boolean>>({})
  const [markingId, setMarkingId] = useState<string | null>(null)
  const [receivedError, setReceivedError] = useState<string | null>(null)
  const [statuses, setStatuses] = useState<Record<string, AssignmentStatus>>({})

  const sorted = [...students].sort((a, b) =>
    (a.profiles?.full_name ?? "").localeCompare(b.profiles?.full_name ?? "")
  )

  async function markReceived(student: AssignmentStudent) {
    setReceivedError(null)
    setMarkingId(student.id)
    setReceived((current) => ({ ...current, [student.id]: true }))

    try {
      const response = await fetch(`/api/assignments/submissions/${student.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ received: true }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw new Error(body?.error ?? "Could not mark this submission received.")
      }
    } catch (error) {
      /* The request did not commit, so put the row back where it was. */
      setReceived((current) => ({ ...current, [student.id]: false }))
      setReceivedError(
        error instanceof Error ? error.message : "Could not mark this submission received."
      )
    } finally {
      setMarkingId(null)
    }
  }

  function handleStatusChange(submissionId: string, status: AssignmentStatus) {
    setStatuses((current) => ({ ...current, [submissionId]: status }))
  }

  return (
    <div className="px-5 pb-3 sm:pl-12 sm:pr-5">
      <div className="overflow-x-auto border border-outline-variant/10 rounded-lg">
        {/* table-fixed resolves columns against the table's own width, so w-full
            alone pins it to the container and the scroll wrapper never engages.
            min-w is what gives the columns a floor to crush against instead. */}
        <table className="w-full min-w-[1040px] table-fixed text-left border-collapse">
          <thead>
            <tr className="border-b border-outline-variant/10 bg-surface-container-low/50">
              <th className={cn(nameW, "px-4 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Full Name
              </th>
              <th className={cn(emailW, "px-4 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Email
              </th>
              <th className={cn(phoneW, "px-4 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Phone
              </th>
              <th className={cn(fileW, "px-4 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                File
              </th>
              <th className={cn(turnedInW, "px-4 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Turned In
              </th>
              <th className={cn(receivedW, "px-2 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Received
              </th>
              <th className={cn(statusW, "px-2 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Status
              </th>
              <th className={cn(scoreW, "px-2 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Score
              </th>
              {canManage && (
                <th className={cn(actionsW, "px-2 py-2 text-right text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sorted.map((student, i) => {
              const isReceived = received[student.id] ?? student.received
              const status = statuses[student.id] ?? student.status
              const statusMeta = STATUS[status] ?? STATUS.inreview
              const isHighlighted =
                Boolean(highlightStudentId) && student.student_id === highlightStudentId

              return (
              <tr
                key={student.id}
                ref={isHighlighted ? highlightRef : undefined}
                className={cn(
                  "border-b border-outline-variant/5 last:border-b-0",
                  i % 2 === 0 ? "bg-transparent" : "bg-surface-container-low/10",
                  isHighlighted && "bg-primary/5 ring-2 ring-inset ring-primary/35"
                )}
              >
                <td className="px-4 py-2 text-[13px] font-[500] leading-[18px] text-on-surface truncate">
                  {student.profiles?.full_name ?? "Unknown"}
                </td>
                <td className="px-4 py-2 text-[13px] leading-[18px] text-on-surface-variant truncate">
                  {student.profiles?.email ?? "—"}
                </td>
                <td className="px-4 py-2 text-[13px] leading-[18px] text-on-surface-variant truncate">
                  {student.profiles?.phone ?? "—"}
                </td>
                <td className="px-4 py-2">
                  <span className="inline-flex max-w-full items-center gap-1.5 text-[13px] leading-[18px] text-on-surface">
                    <FileText className="size-3.5 shrink-0 text-on-surface-variant" />
                    <span className="truncate">{student.file_name || "—"}</span>
                    {student.file_name && student.file_path && (
                      <button
                        type="button"
                        onClick={() => download(student.id)}
                        disabled={pendingId === student.id}
                        aria-label={`Download ${student.file_name}`}
                        title={`Download ${student.file_name}`}
                        className="shrink-0 rounded p-0.5 text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60"
                      >
                        {pendingId === student.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Download className="size-3.5" />
                        )}
                      </button>
                    )}
                  </span>
                </td>
                <td className="px-4 py-2 text-[13px] leading-[18px] text-on-surface-variant truncate">
                  {formatTurnedIn(student.turned_in_at)}
                </td>
                <td className="px-2 py-2">
                  {isReceived ? (
                    <span className="inline-flex items-center gap-1 text-[12px] font-[600] leading-[16px] text-primary">
                      <CheckCheck className="size-3.5 shrink-0" />
                      Received
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void markReceived(student)}
                      disabled={markingId === student.id}
                      className="inline-flex items-center gap-1 rounded-md border border-outline-variant/40 px-2 py-1 text-[11px] font-[600] leading-[14px] text-on-surface-variant transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {markingId === student.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Check className="size-3.5" />
                      )}
                      Mark received
                    </button>
                  )}
                </td>
                <td className="px-2 py-2">
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2 py-0.5 text-[11px] font-[600] leading-4",
                      statusMeta.pill
                    )}
                  >
                    {statusMeta.label}
                  </span>
                </td>
                <td className="px-2 py-2">
                  {student.score === null ? (
                    <span className="text-[12px] leading-[16px] text-on-surface-variant/70">
                      Not scored
                    </span>
                  ) : (
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[12px] font-semibold tabular-nums text-on-surface">
                        {formatScore(student.score)}
                      </span>
                      {student.credit && (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-3",
                            CREDIT_STATUS[student.credit].pill
                          )}
                        >
                          {CREDIT_STATUS[student.credit].label}
                        </span>
                      )}
                    </span>
                  )}
                </td>
                {canManage && (
                  <td className="px-2 py-2">
                    <SubmissionActions
                      submissionId={student.id}
                      studentId={student.student_id}
                      moduleId={moduleId}
                      status={status}
                      initialScore={student.score}
                      onStatusChange={handleStatusChange}
                    />
                  </td>
                )}
              </tr>
              )
            })}
            {sorted.length === 0 && (
              <tr>
                <td
                  colSpan={canManage ? 9 : 8}
                  className="px-4 py-8 text-center text-[13px] leading-[18px] text-on-surface-variant"
                >
                  No submissions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {downloadError && (
          <p role="alert" className="mt-2 text-[12px] leading-[16px] text-destructive">
            {downloadError}
          </p>
        )}

        {receivedError && (
          <p role="alert" className="mt-2 text-[12px] leading-[16px] text-destructive">
            {receivedError}
          </p>
        )}
      </div>
    </div>
  )
}
