"use client"

import { motion } from "motion/react"
import { FileDown, Mail, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { buildStudentRatesHtml, printHtmlDocument } from "@/lib/attendance-print.util"
import type { StudentModuleRate } from "@/types/attendance.type"

export function StudentAttendanceRateChart({
  students,
  subtitle,
}: {
  students: StudentModuleRate[]
  /** Printed under the title, e.g. the month the rates cover. */
  subtitle?: string
}) {
  if (students.length === 0) return null

  /* Every row shares one column count, taken from the student with the most
     modules, so a module column is the same width in every row instead of
     stretching to fill whichever row has fewer. Shorter rows simply leave the
     remaining columns empty, and modules stay left to right. */
  const columnCount = students.reduce(
    (max, student) => Math.max(max, student.modules.length),
    1
  )

  /* The printed sheet is built from the same rows the chart shows, so a search
     filter in the panel is reflected in the PDF. */
  function handleExport() {
    printHtmlDocument(buildStudentRatesHtml(students, { subtitle }))
  }

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Button type="button" size="sm" variant="outline" onClick={handleExport}>
          <FileDown className="size-3.5" />
          Export PDF
        </Button>
      </div>

      <div className="max-h-96 overflow-y-auto pr-1">
      {students.map((student) => (
        <div
          key={student.studentId}
          className="border-b border-outline-variant/5 py-3 last:border-b-0"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <p className="truncate text-[13px] font-[600] leading-[18px] text-on-surface">
              {student.fullName}
            </p>
            {student.email && (
              <span className="inline-flex min-w-0 items-center gap-1 text-[11px] leading-[14px] text-on-surface-variant">
                <Mail className="size-3.5 shrink-0" />
                <span className="truncate">{student.email}</span>
              </span>
            )}
            {student.phone && (
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] leading-[14px] text-on-surface-variant">
                <Phone className="size-3.5 shrink-0" />
                {student.phone}
              </span>
            )}
          </div>
          <div
            className="mt-2 grid items-stretch gap-3"
            style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
          >
            {student.modules.map((mod, i) => (
              <Tooltip key={mod.moduleId}>
                <TooltipTrigger
                  render={
                    <div className="min-w-0 cursor-pointer" aria-hidden="true" />
                  }
                >
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="truncate text-[11px] font-[600] leading-[14px] text-on-surface-variant">
                      {mod.code}
                    </span>
                    <span className="shrink-0 text-[11px] font-[700] leading-[14px] text-on-surface">
                      {mod.percentage}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                    <motion.div
                      className="h-full rounded-full bg-primary"
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(mod.percentage, 100)}%` }}
                      transition={{
                        type: "spring",
                        stiffness: 90,
                        damping: 18,
                        delay: 0.08 * i,
                      }}
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <span>{mod.title}</span>
                  <span className="font-[600]">{mod.percentage}% attendance</span>
                  <span>
                    {mod.present} present · {mod.total} recorded
                  </span>
                </TooltipContent>
              </Tooltip>
            ))}
          </div>
        </div>
      ))}
      </div>
    </div>
  )
}