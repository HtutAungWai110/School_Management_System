"use client"

import { useState } from "react"
import { FileDown, PenLine } from "lucide-react"
import { cn } from "@/lib/utils.util"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SingleCombobox } from "@/components/timetable/single-combobox.component"
import type { AttendanceStudent } from "@/types/attendance.type"

const STATUS_BADGE: Record<string, { text: string; bg: string }> = {
  absent: { text: "text-red-700", bg: "bg-red-50 border-red-200" },
  present: { text: "text-green-700", bg: "bg-green-50 border-green-200" },
  late: { text: "text-yellow-700", bg: "bg-yellow-50 border-yellow-200" },
}

/** Exported so read-only views of the same record — the admin attendance page —
 *  render identical status pills instead of restating the colour mapping. */
export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_BADGE[status] ?? {
    text: "text-gray-700",
    bg: "bg-gray-50 border-gray-200",
  }
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-[600] leading-[14px] capitalize",
        style.text,
        style.bg
      )}
    >
      {status}
    </span>
  )
}

const STATUS_OPTIONS = [
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "absent", label: "Absent" },
]

export type AttendanceUpdate = {
  id: string
  attendance_id: string
  student_id: string
  remark: string | null
  status: string
}

type Draft = {
  remark: string
  status: string
}

type Props = {
  students: AttendanceStudent[]
  editMode: boolean
  saving?: boolean
  onEnterEdit: () => void
  onCancel: () => void
  onSave: (updates: AttendanceUpdate[]) => void
  /** When given, a read-mode action opens the print/PDF export for this roster. */
  onExport?: () => void
}

export function AttendanceStudentTable({
  students,
  editMode,
  saving = false,
  onEnterEdit,
  onCancel,
  onSave,
  onExport,
}: Props) {
  const sorted = [...students].sort((a, b) =>
    (a.full_name ?? "").localeCompare(b.full_name ?? "")
  )

  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      sorted.map((s) => [s.id, { remark: s.remark ?? "", status: s.status }])
    )
  )
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const updateDraft = (id: string, field: keyof Draft, value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? { remark: "", status: "absent" }), [field]: value },
    }))
  }

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function buildUpdates(source: Record<string, Draft>): AttendanceUpdate[] {
    const updates: AttendanceUpdate[] = []
    sorted.forEach((s) => {
      const draft = source[s.id]
      if (!draft) return
      const remarkChanged = (draft.remark ?? "") !== (s.remark ?? "")
      const statusChanged = draft.status !== s.status
      if (remarkChanged || statusChanged) {
        updates.push({
          id: s.id,
          attendance_id: s.attendance_id,
          student_id: s.student_id,
          remark: draft.remark || null,
          status: draft.status,
        })
      }
    })
    return updates
  }

  /** The draft set `applyStatus` would produce, so a bulk action can be measured
   *  before it fires rather than only after. */
  function draftsWithStatus(status: "present" | "absent"): Record<string, Draft> {
    const nextDrafts: Record<string, Draft> = {}
    selected.forEach((id) => {
      const current = drafts[id] ?? { remark: "", status: "absent" }
      nextDrafts[id] = { ...current, status }
    })
    return { ...drafts, ...nextDrafts }
  }

  function applyStatus(status: "present" | "absent") {
    const merged = draftsWithStatus(status)
    setDrafts(merged)
    onSave(buildUpdates(merged))
  }

  const handleSave = () => {
    onSave(buildUpdates(drafts))
  }

  /* Only rows whose status or remark actually differ are ever sent, so an empty
   * result means the request would be a no-op PATCH against nothing. Deriving
   * the count here keeps each control honest about what pressing it does. */
  const pendingCount = buildUpdates(drafts).length
  const wouldMarkAbsent = buildUpdates(draftsWithStatus("absent")).length > 0
  const wouldMarkPresent = buildUpdates(draftsWithStatus("present")).length > 0

  const handleCancel = () => {
    setDrafts({})
    setSelected(new Set())
    onCancel()
  }

  const selectCol = editMode
  const nameW = selectCol ? "w-[20%]" : "w-[24%]"
  const emailW = selectCol ? "w-[22%]" : "w-[26%]"
  const phoneW = selectCol ? "w-[16%]" : "w-[18%]"
  const statusW = selectCol ? "w-[14%]" : "w-[14%]"
  const remarkW = selectCol ? "w-[28%]" : "w-[18%]"

  return (
    <div className="pl-12 pr-5 pb-3">
      <div className="flex flex-wrap items-center justify-end gap-2 mb-2">
        {!editMode ? (
          <>
            {onExport && (
              <Button type="button" size="sm" variant="outline" onClick={onExport}>
                <FileDown className="size-3.5" />
                Export PDF
              </Button>
            )}
            <Button type="button" size="sm" variant="outline" onClick={onEnterEdit}>
              <PenLine className="size-3.5" />
              Edit Attendance
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={saving || selected.size === 0 || !wouldMarkAbsent}
              onClick={() => applyStatus("absent")}
            >
              Mark selected absent
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={saving || selected.size === 0 || !wouldMarkPresent}
              onClick={() => applyStatus("present")}
            >
              Mark selected present
            </Button>
            <div className="h-4 w-px bg-outline-variant/20" />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleCancel}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={saving || pendingCount === 0}
            >
              {saving ? "Saving..." : "Save"}
            </Button>
          </>
        )}
      </div>

      <div className="overflow-x-auto border border-outline-variant/10 rounded-lg">
        <table className="w-full table-fixed text-left border-collapse">
          <thead>
            <tr className="border-b border-outline-variant/10 bg-surface-container-low/50">
              {selectCol && (
                <th className="w-[12%] px-4 py-2 text-center">
                  <input
                    type="checkbox"
                    aria-label="Select all students"
                    className="size-4 cursor-pointer accent-primary"
                    checked={
                      sorted.length > 0 && selected.size === sorted.length
                    }
                    onChange={() =>
                      setSelected(
                        selected.size === sorted.length
                          ? new Set()
                          : new Set(sorted.map((s) => s.id))
                      )
                    }
                    disabled={saving}
                  />
                </th>
              )}
              <th className={cn(nameW, "px-4 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Full Name
              </th>
              <th className={cn(emailW, "px-4 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Email
              </th>
              <th className={cn(phoneW, "px-4 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Phone
              </th>
              <th className={cn(statusW, "px-4 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Status
              </th>
              <th className={cn(remarkW, "px-4 py-2 text-[11px] font-[600] leading-[14px] text-on-surface-variant uppercase tracking-wider")}>
                Remark
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((student, i) => {
              const draft = drafts[student.id]
              return (
                <tr
                  key={student.id}
                  className={cn(
                    "border-b border-outline-variant/5 last:border-b-0",
                    i % 2 === 0 ? "bg-transparent" : "bg-surface-container-low/10",
                    selectCol && selected.has(student.id) && "bg-primary-fixed/20"
                  )}
                >
                  {selectCol && (
                    <td className="px-4 py-2 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Select ${student.full_name ?? "student"}`}
                        className="size-4 cursor-pointer accent-primary"
                        checked={selected.has(student.id)}
                        onChange={() => toggleSelect(student.id)}
                        disabled={saving}
                      />
                    </td>
                  )}
                  <td className="px-4 py-2 text-[13px] font-[500] leading-[18px] text-on-surface truncate">
                    {student.full_name ?? "Unknown"}
                  </td>
                  <td className="px-4 py-2 text-[13px] leading-[18px] text-on-surface-variant truncate">
                    {student.email ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-[13px] leading-[18px] text-on-surface-variant truncate">
                    {student.phone ?? "—"}
                  </td>
                  <td className="px-4 py-2">
                    {editMode ? (
                      <SingleCombobox
                        options={STATUS_OPTIONS}
                        value={draft?.status ?? student.status}
                        onValueChange={(v) => updateDraft(student.id, "status", v)}
                        placeholder="Status"
                        emptyLabel="No statuses"
                        className="w-full min-w-[110px]"
                      />
                    ) : (
                      <StatusBadge status={student.status} />
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {editMode ? (
                      <Input
                        value={draft?.remark ?? student.remark ?? ""}
                        placeholder="Add remark"
                        className="h-8 w-full min-w-[140px]"
                        onChange={(e) =>
                          updateDraft(student.id, "remark", e.target.value)
                        }
                      />
                    ) : (
                      <span className="text-[13px] leading-[18px] text-on-surface-variant">
                        {student.remark ?? "—"}
                      </span>
                    )}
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
