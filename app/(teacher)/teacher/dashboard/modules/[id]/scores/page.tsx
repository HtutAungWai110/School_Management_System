import Link from "next/link"
import { ArrowLeft, ClipboardList } from "lucide-react"

import { NotificationBell } from "@/components/notifications/notification-bell.component"
import ModuleScoresPanel from "@/components/teachers/module-scores-panel.component"
import { serverFetch } from "@/lib/server.service"
import type { ModuleScoresResponse } from "@/types/score-board.type"

export default async function ModuleScoresPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const response = await serverFetch(
    `http://localhost:3000/api/teacher/modules/${id}/scores`,
    // Scores are per teacher and change without a redeploy.
    { cache: "no-store" }
  )

  const data = response.ok ? ((await response.json()) as ModuleScoresResponse) : null

  return (
    <div className="min-h-screen bg-background flex">
      <main className="min-w-0 flex-1 lg:ml-64">
        <header className="bg-background sticky top-0 z-10 w-full border-b border-outline-variant/10">
          <div className="flex flex-col gap-4 px-4 py-4 max-w-[1440px] mx-4 sm:mx-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-12">
            <h1 className="text-[24px] font-[600] leading-[32px] text-primary">Module Scores</h1>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <NotificationBell />
            </div>
          </div>
        </header>

        <div className="px-4 py-6 max-w-[1440px] mx-auto sm:px-6 sm:py-8 lg:px-12 lg:py-10">
          <Link
            href="/teacher/dashboard/modules"
            className="inline-flex items-center gap-2 text-[14px] font-[600] leading-[16px] tracking-[0.05em] text-on-surface-variant hover:text-primary transition-colors duration-200"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Modules
          </Link>

          {!data ? (
            <div className="mt-8 rounded-xl border border-destructive/25 bg-destructive/10 px-6 py-16 text-center">
              <ClipboardList className="mx-auto size-8 text-destructive" />
              <p className="mt-4 text-[18px] font-[600] leading-[24px] text-on-surface">
                We couldn&apos;t load this module
              </p>
              <p className="mt-1 text-[14px] leading-[20px] text-on-surface-variant">
                It may not be assigned to you, or the request failed. Reload the page to try again.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-8">
                <p className="font-mono text-[11px] font-[600] uppercase tracking-[0.18em] text-primary">
                  {data.module.code}
                </p>
                <h2 className="mt-1 text-[20px] font-[600] leading-[28px] text-on-surface">
                  {data.module.title}
                </h2>
                <p className="mt-1 text-[14px] leading-[20px] text-on-surface-variant">
                  Give each student a score. The band is worked out from the score automatically.
                </p>
              </div>

              <ModuleScoresPanel moduleId={data.module.id} students={data.students} />
            </>
          )}
        </div>
      </main>
    </div>
  )
}
