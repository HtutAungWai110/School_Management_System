import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { AssignmentsPanel } from "@/components/assignments/assignments-panel.component"
import { NotificationBell } from "@/components/notifications/notification-bell.component"

/** One assignment, opened from the "new assignment" notification or the list.
 *  The panel is the same one the list uses, narrowed by `?id=`, so the review
 *  menu and submission table come along unchanged. */
export default async function TeacherAssignmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ student_id?: string }>
}) {
  const { id } = await params
  const { student_id } = await searchParams

  const query = new URLSearchParams({ id })
  if (student_id) query.set("student_id", student_id)

  return (
    <div className="min-h-screen bg-background flex">
      <main className="min-w-0 flex-1 lg:ml-64">
        <header className="bg-background sticky top-0 z-10 w-full border-b border-outline-variant/10">
          <div className="flex flex-col gap-4 px-4 py-4 max-w-[1440px] mx-4 sm:mx-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-12">
            <h1 className="text-[24px] font-[600] leading-[32px] text-primary">Assignment</h1>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <NotificationBell />
            </div>
          </div>
        </header>

        <div className="px-4 py-6 max-w-[1440px] mx-auto sm:px-6 sm:py-8 lg:px-12 lg:py-10">
          <Link
            href="/teacher/dashboard/assignments"
            className="inline-flex items-center gap-2 text-[14px] font-[600] leading-[16px] tracking-[0.05em] text-on-surface-variant transition-colors duration-200 hover:text-primary"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to assignments
          </Link>

          <div className="mt-6">
            <AssignmentsPanel
              endpoint={`/api/teacher/assignments?${query.toString()}`}
              subtitle="The work your students turned in for this assignment."
              highlightStudentId={student_id}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
