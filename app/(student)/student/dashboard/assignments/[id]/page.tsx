import Link from "next/link"
import { ArrowLeft, CalendarClock, GraduationCap } from "lucide-react"

import AssignmentSubmissionSection from "@/components/students/assignment-submission-section.component"
import { DEADLINE_STATE, describeDeadline } from "@/lib/assignment.util"
import { serverFetch } from "@/lib/server.service"
import { cn } from "@/lib/utils.util"
import type { PaginatedAssignments } from "@/types/assignment.type"
import type { StudentAssignment } from "@/types/student-assignment.type"

/** One piece of work, opened from the assignments list or a "marked received"
 *  notification. The id arrives as a route segment, so the same shape as the
 *  notification's link. */
export default async function StudentAssignmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const res = await serverFetch(
    `http://localhost:3000/api/assignments?id=${encodeURIComponent(id)}&page=1&limit=1`,
    // Cookie-scoped per student, so it must never be cached across users.
    { cache: "no-store" }
  )

  const body = res.ok
    ? ((await res.json()) as PaginatedAssignments<StudentAssignment>)
    : null
  const assignment = body?.assignments?.[0]

  if (!assignment) {
    return (
      <div className="mx-auto w-full max-w-[900px] px-6 py-8 md:px-10">
        <h1 className="text-[24px] font-bold leading-8 tracking-tight text-primary">
          We couldn&apos;t open this assignment
        </h1>
        <p className="mt-1 text-[14px] text-on-surface-variant">
          It may have been removed, or it was never set for one of your batches.
        </p>
        <Link
          href="/student/dashboard/assignments"
          className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline"
        >
          <ArrowLeft className="size-4" />
          Back to assignments
        </Link>
      </div>
    )
  }

  const deadline = describeDeadline(assignment.deadline_at, new Date())
  const state = DEADLINE_STATE[deadline.state]

  return (
    <div className="mx-auto w-full max-w-[900px] px-6 py-8 md:px-10">
      <Link
        href="/student/dashboard/assignments"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium leading-5 text-on-surface-variant transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-4" />
        All assignments
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4 border-b border-outline-variant/20 pb-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="rounded bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] font-medium leading-4 text-primary">
              {assignment.modules?.code ?? "—"}
            </span>
            <h1 className="text-[22px] font-bold leading-7 tracking-tight text-on-surface">
              {assignment.modules?.title ?? "Untitled assignment"}
            </h1>
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 text-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="size-3.5" />
              {assignment.profiles?.full_name ?? "Unassigned"}
            </span>
            {assignment.batches?.batch_name && <span>· {assignment.batches.batch_name}</span>}
          </p>
        </div>

        <div className="shrink-0 text-left sm:text-right">
          <p
            className={cn(
              "font-mono text-[10px] font-medium uppercase tracking-[0.16em]",
              state.text
            )}
          >
            {state.label}
          </p>
          <p className="mt-0.5 font-mono text-[13px] leading-4 tabular-nums text-on-surface">
            {deadline.countdown}
          </p>
          {deadline.stamp && (
            <p className="inline-flex items-center gap-1 font-mono text-[11px] leading-4 text-on-surface-variant">
              <CalendarClock className="size-3" />
              {deadline.stamp}
            </p>
          )}
        </div>
      </header>

      <section className="mt-5 rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 px-5 py-4 shadow-[0_4px_6px_-1px_rgba(15,23,42,0.05)]">
        <AssignmentSubmissionSection
          assignmentId={assignment.id}
          batchId={assignment.batch_id}
          moduleId={assignment.module_id}
        />
      </section>
    </div>
  )
}
