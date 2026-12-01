import { serverFetch } from "@/lib/server.service"

import StudentAssignmentList from "@/components/students/student-assignment-list.component"
import { sortByUrgency } from "@/lib/assignment.util"
import type { PaginatedAssignments } from "@/types/assignment.type"
import type { StudentAssignment } from "@/types/student-assignment.type"

export default async function StudentAssignmentsPage() {
  /* The list endpoint now paginates into an envelope. This page still wants
     every row — a student's own workload is small and the urgency sort has to
     see all of it to order across pages — so it asks for a large ceiling rather
     than pretending to paginate. The API clamps `limit` to 50. */
  const res = await serverFetch(
    `http://localhost:3000/api/assignments?page=1&limit=50`,
    // Cookie-scoped per student, so it must never be cached across users.
    { cache: "no-store" }
  )

  /* A failed request is not an empty workload. Reading `assignments` off an
     error body would render "No assignments yet" and hide the real fault, so
     the failure is surfaced instead. */
  const body = res.ok
    ? ((await res.json()) as PaginatedAssignments<StudentAssignment>)
    : null

  const assignments = body?.assignments ?? []

  // Read once here so the countdown cannot drift between render and display.
  const now = new Date()

  return (
    <div className="mx-auto w-full max-w-[1440px] px-6 py-8 md:px-10">
      <header className="mb-6">
        <h1 className="text-[24px] font-bold leading-8 tracking-tight text-primary">Assignments</h1>
        <p className="mt-1 text-[14px] text-on-surface-variant">
          Work set for your batches, soonest deadline first.
        </p>
      </header>

      {body === null ? (
        <div className="rounded-xl border border-outline-variant/20 bg-surface-container-lowest/70 px-6 py-14 text-center">
          <p className="text-[14px] font-medium leading-5 text-on-surface">
            We couldn&apos;t load your assignments
          </p>
          <p className="mt-1 text-[13px] leading-5 text-on-surface-variant">
            Check your connection and reload the page.
          </p>
        </div>
      ) : (
        <StudentAssignmentList assignments={sortByUrgency(assignments)} now={now} />
      )}
    </div>
  )
}