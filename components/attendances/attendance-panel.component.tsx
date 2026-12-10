"use client"

import { useMemo, useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CalendarDays,
  BookOpen,
  Mail,
  Phone,
  Search,
} from "lucide-react"
import { cn } from "@/lib/utils.util"
import {
  useAttendanceCalendar,
  useModuleSummary,
  useStudentRates,
} from "./use-attendance-data.hook"
import { AttendanceDateRow } from "./attendance-date-row.component"
import { ModuleAttendancePie } from "./module-attendance-pie.component"
import { StudentAttendanceRateChart } from "./student-attendance-rate-chart.component"

function formatTime(time: string): string {
  const [h, m] = time.split(":")
  const hour = parseInt(h, 10)
  const ampm = hour >= 12 ? "PM" : "AM"
  const h12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
  return `${h12}:${m} ${ampm}`
}

function computeMonth(d: string | null, fallback: string | null): Date {
  if (d) return new Date(d + "T00:00:00")
  if (fallback) return new Date(fallback + "T00:00:00")
  return new Date()
}

function monthOf(dateStr: string): { year: number; month: number } {
  const d = new Date(dateStr + "T00:00:00")
  return { year: d.getFullYear(), month: d.getMonth() }
}

/** Local calendar day, for the pager. `toISOString()` would shift the month
 *  boundary west of Greenwich and land the pager on the previous month. */
function toDayString(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${d.getFullYear()}-${month}-${day}`
}

function ReportBody({
  loading,
  error,
  empty,
  children,
}: {
  loading: boolean
  error: string | null
  empty: boolean
  children: React.ReactNode
}) {
  if (loading) {
    return (
      <div className="space-y-2 animate-pulse">
        <div className="h-24 bg-surface-container-high rounded-lg" />
        <div className="h-4 w-1/2 bg-surface-container-high rounded" />
      </div>
    )
  }
  if (error) {
    return <p className="text-[12px] leading-[16px] text-destructive">{error}</p>
  }
  if (empty) {
    return (
      <p className="text-[12px] leading-[16px] text-on-surface-variant">
        Nothing recorded for this month.
      </p>
    )
  }
  return <>{children}</>
}

export function BatchAttendancePanel({ batchId, timetableId }: { batchId?: string; timetableId?: string }) {
  const { data, date, setDate, loading, error, refresh } =
    useAttendanceCalendar(batchId, timetableId)

  const sessions = useMemo(() => data?.finalData ?? [], [data])
  const totalStudents = data?.studentCount ?? 0
  const viewingMonth = computeMonth(date, data?.maxDate ?? null)
  const minMonth = data?.minDate ? monthOf(data.minDate) : null
  const maxMonth = data?.maxDate ? monthOf(data.maxDate) : null

  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set())
  const [reportOpen, setReportOpen] = useState<{ pie: boolean; students: boolean }>({
    pie: false,
    students: false,
  })
  const [studentQuery, setStudentQuery] = useState("")

  /* Both reports are month-wide aggregates over every student mark, so they are
     requested only once their section is actually opened. */
  const moduleSummary = useModuleSummary(batchId, timetableId, date, reportOpen.pie)
  const studentRates = useStudentRates(batchId, timetableId, date, reportOpen.students)

  function toggleSession(sessionId: string) {
    setExpandedSessions((prev) => {
      const next = new Set(prev)
      if (next.has(sessionId)) next.delete(sessionId)
      else next.add(sessionId)
      return next
    })
  }

  function goToPrevMonth() {
    const prev = new Date(viewingMonth)
    prev.setMonth(prev.getMonth() - 1)
    setDate(toDayString(prev))
  }

  function goToNextMonth() {
    const next = new Date(viewingMonth)
    next.setMonth(next.getMonth() + 1)
    setDate(toDayString(next))
  }

  const canGoPrev =
    minMonth !== null &&
    (viewingMonth.getFullYear() > minMonth.year ||
      viewingMonth.getMonth() > minMonth.month)

  const canGoNext =
    maxMonth !== null &&
    (viewingMonth.getFullYear() < maxMonth.year ||
      viewingMonth.getMonth() < maxMonth.month)

  const monthLabel = viewingMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  })

  const startOfMonth = new Date(viewingMonth.getFullYear(), viewingMonth.getMonth(), 1)
  const endOfMonth = new Date(viewingMonth.getFullYear(), viewingMonth.getMonth() + 1, 0)
  const fmtShort = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  const dateRangeLabel = `${fmtShort(startOfMonth)} – ${fmtShort(endOfMonth)}`

  const showReports = !loading && !error && sessions.length > 0

  /* Client-side filter: the month's rate list is already in memory, so typing
     narrows it without another round trip. */
  const rateTerm = studentQuery.trim().toLowerCase()
  const filteredRates = (studentRates.data ?? []).filter(
    (student) =>
      !rateTerm ||
      student.fullName.toLowerCase().includes(rateTerm) ||
      (student.email ?? "").toLowerCase().includes(rateTerm)
  )

  return (
    <div className="bg-surface-container-lowest rounded-xl border border-primary/10 overflow-hidden shadow-[0_4px_6px_-1px_rgba(15,23,42,0.05)]">
      {/* Header */}
      <div className="p-6 border-b border-outline-variant/10">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={goToPrevMonth}
            disabled={!canGoPrev || loading}
            className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-primary transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer disabled:cursor-default"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="text-center flex-1 min-w-0">
            <div className="flex items-center justify-center gap-2">
              <CalendarDays className="w-4 h-4 text-on-surface-variant" />
              <h3 className="text-[16px] font-[600] leading-[24px] text-on-surface">
                {monthLabel}
              </h3>
            </div>
            <p className="mt-0.5 text-[12px] leading-[16px] text-on-surface-variant">
              {dateRangeLabel}
              {sessions.length > 0 && (
                <span className="ml-2 text-on-background/10 bg-primary-fixed/50 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-[600] leading-[12px] border border-secondary-container/60">
                  {sessions.length} session{sessions.length !== 1 ? "s" : ""} · {" "}
                  {totalStudents} student{totalStudents !== 1 ? "s" : ""}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={goToNextMonth}
            disabled={!canGoNext || loading}
            className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-primary transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer disabled:cursor-default"
            aria-label="Next month"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {showReports && (
        <>
          <section className="border-b border-outline-variant/10">
            <button
              type="button"
              onClick={() =>
                setReportOpen((prev) => ({ ...prev, pie: !prev.pie }))
              }
              className="w-full flex items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-surface-container-low/50 cursor-pointer"
              aria-expanded={reportOpen.pie}
            >
              <ChevronDown
                className={cn(
                  "w-4 h-4 text-on-surface-variant transition-transform duration-200 shrink-0",
                  reportOpen.pie ? "rotate-0" : "-rotate-90"
                )}
              />
              <div className="min-w-0">
                <h4 className="text-[14px] font-[600] leading-[20px] text-on-surface">
                  Module attendance summary
                </h4>
                <p className="mt-0.5 text-[12px] leading-[16px] text-on-surface-variant">
                  Overall present, late and absent distribution per module with active
                  sessions.
                </p>
              </div>
            </button>
            {reportOpen.pie && (
              <div className="p-6 pt-4">
                <ReportBody
                  loading={moduleSummary.loading}
                  error={moduleSummary.error}
                  empty={(moduleSummary.data?.length ?? 0) === 0}
                >
                  <ModuleAttendancePie modules={moduleSummary.data ?? []} />
                </ReportBody>
              </div>
            )}
          </section>

          <section className="border-b border-outline-variant/10">
            <button
              type="button"
              onClick={() =>
                setReportOpen((prev) => ({ ...prev, students: !prev.students }))
              }
              className="w-full flex items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-surface-container-low/50 cursor-pointer"
              aria-expanded={reportOpen.students}
            >
              <ChevronDown
                className={cn(
                  "w-4 h-4 text-on-surface-variant transition-transform duration-200 shrink-0",
                  reportOpen.students ? "rotate-0" : "-rotate-90"
                )}
              />
              <div className="min-w-0">
                <h4 className="text-[14px] font-[600] leading-[20px] text-on-surface">
                  Student attendance rates
                </h4>
                <p className="mt-0.5 text-[12px] leading-[16px] text-on-surface-variant">
                  Percentage of recorded sessions attended per student, broken down by
                  module.
                </p>
              </div>
            </button>
            {reportOpen.students && (
              <div className="p-6 pt-4">
                <div className="relative mb-4 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-on-surface-variant/70" />
                  <input
                    type="search"
                    value={studentQuery}
                    onChange={(event) => setStudentQuery(event.target.value)}
                    aria-label="Search students by name or email"
                    placeholder="Search student…"
                    className="h-9 w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest pl-8 pr-3 text-[13px] leading-[18px] text-on-surface outline-none transition-colors placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-3 focus:ring-primary/15"
                  />
                </div>
                <ReportBody
                  loading={studentRates.loading}
                  error={studentRates.error}
                  empty={(studentRates.data?.length ?? 0) === 0}
                >
                  {filteredRates.length === 0 ? (
                    <p className="text-[12px] leading-[16px] text-on-surface-variant">
                      No students match “{studentQuery.trim()}”.
                    </p>
                  ) : (
                    <StudentAttendanceRateChart
                      students={filteredRates}
                      subtitle={monthLabel}
                    />
                  )}
                </ReportBody>
              </div>
            )}
          </section>
        </>
      )}

      {/* Body */}
      <div>
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="border border-outline-variant/10 rounded-lg overflow-hidden animate-pulse"
              >
                <div className="px-5 py-3 bg-surface-container-low/50 border-b border-outline-variant/10 flex items-center gap-3">
                  <div className="w-5 h-5 bg-surface-container-high rounded" />
                  <div className="w-16 h-5 bg-surface-container-high rounded-md" />
                  <div className="w-32 h-5 bg-surface-container-high rounded-md" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="py-12 text-center">
            <p className="text-[14px] leading-[20px] text-destructive">{error}</p>
          </div>
        ) : sessions.length === 0 ? (
          <div className="py-12 text-center">
            <BookOpen className="mx-auto size-8 text-on-surface-variant/50" />
            <p className="mt-3 text-[14px] font-[600] leading-[20px] text-on-surface">
              No attendance records yet
            </p>
            <p className="mt-1 text-[12px] leading-[16px] text-on-surface-variant">
              Create attendance records from the timetable to start tracking.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-outline-variant/10">
            {sessions.map((session) => {
              const isSessionExpanded = expandedSessions.has(session.id)

              return (
                <div key={session.id}>
                  {/* Session row (module level) */}
                  <button
                    type="button"
                    onClick={() => toggleSession(session.id)}
                    className={cn(
                      "w-full flex items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-surface-container-low/50 cursor-pointer",
                      isSessionExpanded && "bg-surface-container-low/30"
                    )}
                  >
                    <ChevronDown
                      className={cn(
                        "w-4 h-4 text-on-surface-variant transition-transform duration-200 shrink-0",
                        isSessionExpanded ? "rotate-0" : "-rotate-90"
                      )}
                    />
                    <span className="text-on-background/10 bg-primary-fixed/50 inline-flex items-center px-2 py-0.5 rounded-md border border-secondary-container/60 text-[11px] font-[700] leading-[14px] tracking-wide uppercase shrink-0">
                      {session.modules?.code}
                    </span>
                    <span className="text-[14px] font-[600] leading-[20px] text-on-surface truncate">
                      {session.modules?.title}
                    </span>
                    {session.profiles?.full_name && (
                      <span className="inline-flex items-center text-[12px] font-[500] leading-[16px] text-on-surface-variant shrink-0">
                        {session.profiles.full_name}
                        {session.profiles.email && (
                          <>
                            <Mail className="ml-1 size-3.5 text-on-surface-variant/80" />
                            {session.profiles.email}
                          </>
                        )}
                        {session.profiles.phone && (
                          <>
                            <Phone className="ml-1 size-3.5 text-on-surface-variant/80" />
                            {session.profiles.phone}
                          </>
                        )}
                      </span>
                    )}
                    {session.classes?.class_number && (
                      <span className="text-[12px] font-[500] leading-[16px] text-on-surface-variant shrink-0">
                        · {session.classes.class_number}
                      </span>
                    )}
                    <span className="ml-auto text-[11px] font-[500] leading-[14px] text-on-surface-variant shrink-0">
                      {session.start_time && session.end_time
                        ? `${formatTime(session.start_time)} – ${formatTime(session.end_time)}`
                        : ""}
                    </span>
                  </button>

                  {/* Expanded: dates */}
                  {isSessionExpanded && (
                    <div>
                      {session.days.length === 0 ? (
                        <div className="pl-12 pr-5 py-4 text-[13px] leading-[18px] text-on-surface-variant">
                          No sessions this month.
                        </div>
                      ) : (
                        session.days.map((day) => (
                          <AttendanceDateRow
                            key={day.date}
                            timetableId={session.id}
                            day={day}
                            session={session}
                            onSaved={refresh}
                          />
                        ))
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
