# Attendance

## Data flow

The attendance panel (`components/attendances/attendance-panel.component.tsx`)
is shared by the admin batch page and the teacher dashboard. It shows one
month at a time:

1. `useAttendanceCalendar` fetches the month from `/api/attendances/[batchId]`
   (admin) or `/api/teacher/timetable/[id]/attendances` (teacher). The response
   is the timetable sessions plus per-date counts only.
2. Expanding a session reveals its taught dates (`AttendanceDateRow`).
3. Expanding a date fetches that date's roster from `/api/attendances/session`
   (`useSessionRoster`): full name, email, phone, status, remark.
4. Editing the roster PATCHes `/api/attendances/bulk`.
5. The two month-wide reports, `/api/attendances/summary` and
   `/api/attendances/rates`, are fetched lazily when their sections open.

Student identities are deliberately not part of the month payload; they are
loaded one date at a time.

## Student rate chart

`components/attendances/student-attendance-rate-chart.component.tsx` renders one
row per student with a small bar per module. All rows share a single grid: the
column count is the largest module count any student has, so each module column
is the same width in every row. Students with fewer modules leave the trailing
columns empty, and modules stay in left-to-right order.

## PDF export

Both attendance views export through the same HTML-to-PDF path: build a
self-contained sheet, write it into a hidden iframe, and call `window.print()`
(`printHtmlDocument` in `lib/attendance-print.util.ts`). The browser's print
dialog is the converter: choose **Save as PDF**. This avoids shipping a PDF
library and keeps the sheet identical to what the browser renders; the iframe
sidesteps popup blockers and is removed on `afterprint`.

- **Roster sheet** (`buildAttendanceRosterHtml`): one taught date, with module,
  teacher, batch, class, date, time, a present/late/absent summary, and a table
  of full name, email, phone, status, and remark. The **Export PDF** action sits
  in the roster toolbar.
- **Student rate sheet** (`buildStudentRatesHtml`): the per-student,
  per-module rates currently shown in the chart (so an active search filter is
  reflected), each with a bar, the exact percentage, and present/recorded
  counts. The month label is passed in as the subtitle.

If a true one-click `.pdf` download is ever needed, add a server route that
returns a generated PDF and point the buttons at it; the HTML builders remain
the source of the layout.
