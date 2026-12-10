import type { AttendanceStudent, StudentModuleRate } from "@/types/attendance.type";

/** Context printed above the roster table. All optional except the date, so
 *  the export still works when a session is missing an embedded relation. */
export type AttendancePrintMeta = {
  batchName?: string | null;
  className?: string | null;
  date: string;
  endTime?: string | null;
  moduleCode?: string | null;
  moduleTitle?: string | null;
  startTime?: string | null;
  teacherName?: string | null;
};

function escapeHtml(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatTime(time: string | null | undefined): string {
  if (!time) return "";
  const [hours, minutes] = time.split(":");
  const hour = Number.parseInt(hours, 10);
  if (!Number.isFinite(hour)) return time;
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${hour12}:${minutes} ${suffix}`;
}

function timeRange(start?: string | null, end?: string | null): string {
  const from = formatTime(start);
  const to = formatTime(end);
  if (from && to) return `${from} – ${to}`;
  return from || to || "—";
}

/**
 * A self-contained, print-ready HTML document for one taught date's roster.
 *
 * It is written into a hidden iframe and sent to the browser's print dialog,
 * where "Save as PDF" produces the file. That keeps the export dependency-free
 * and pixel-identical to what the browser already renders, instead of shipping a
 * PDF library to reimplement the table.
 */
export function buildAttendanceRosterHtml(
  meta: AttendancePrintMeta,
  students: AttendanceStudent[]
): string {
  const sorted = [...students].sort((a, b) =>
    (a.full_name ?? "").localeCompare(b.full_name ?? "")
  );

  const counts = { absent: 0, late: 0, present: 0 };
  for (const student of sorted) {
    if (student.status in counts) counts[student.status as keyof typeof counts] += 1;
  }

  const rows = sorted
    .map((student, index) => {
      const status = escapeHtml(student.status);
      const remark = student.remark?.trim();

      return `
        <tr>
          <td class="num">${index + 1}</td>
          <td class="name">${escapeHtml(student.full_name) || "Unknown"}</td>
          <td>${escapeHtml(student.email) || '<span class="muted">—</span>'}</td>
          <td>${escapeHtml(student.phone) || '<span class="muted">—</span>'}</td>
          <td><span class="status status-${status}">${status}</span></td>
          <td>${remark ? escapeHtml(remark) : '<span class="muted">—</span>'}</td>
        </tr>`;
    })
    .join("");

  const title = [meta.moduleCode, meta.moduleTitle].filter(Boolean).join(" · ") || "Attendance";
  const generatedAt = new Date().toLocaleString("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    year: "numeric",
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} – ${escapeHtml(meta.date)}</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    color: #0f172a;
    font-family: "Segoe UI", "Plus Jakarta Sans", Arial, sans-serif;
    font-size: 12px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .brand {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    border-bottom: 2px solid #0f4c4c;
    padding-bottom: 8px;
  }
  .brand h1 { margin: 0; font-size: 18px; color: #0f4c4c; letter-spacing: -0.01em; }
  .brand span { font-size: 11px; color: #64748b; }
  .meta {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px 16px;
    margin: 14px 0;
  }
  .meta dt {
    margin: 0;
    font-size: 9px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #64748b;
  }
  .meta dd { margin: 2px 0 0; font-size: 12px; font-weight: 600; }
  .summary {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    margin-bottom: 10px;
    font-size: 11px;
    color: #475569;
  }
  .summary b { color: #0f172a; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  th {
    padding: 6px;
    border-bottom: 1px solid #cbd5e1;
    text-align: left;
    font-size: 9px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #475569;
  }
  td { padding: 5px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  tbody tr:nth-child(even) td { background: #f8fafc; }
  tr { break-inside: avoid; }
  .num { width: 28px; color: #94a3b8; }
  .name { font-weight: 600; }
  .status {
    display: inline-block;
    padding: 1px 8px;
    border: 1px solid;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 700;
    text-transform: capitalize;
  }
  .status-present { color: #166534; background: #f0fdf4; border-color: #bbf7d0; }
  .status-late { color: #854d0e; background: #fefce8; border-color: #fef08a; }
  .status-absent { color: #991b1b; background: #fef2f2; border-color: #fecaca; }
  .muted { color: #94a3b8; }
  footer {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-top: 16px;
    font-size: 9px;
    color: #94a3b8;
  }
</style>
</head>
<body>
  <header class="brand">
    <h1>CodePoint Academy</h1>
    <span>Attendance sheet</span>
  </header>

  <dl class="meta">
    <div>
      <dt>Module</dt>
      <dd>${escapeHtml(meta.moduleCode) || "—"}${meta.moduleTitle ? ` · ${escapeHtml(meta.moduleTitle)}` : ""}</dd>
    </div>
    <div>
      <dt>Teacher</dt>
      <dd>${escapeHtml(meta.teacherName) || "—"}</dd>
    </div>
    <div>
      <dt>Date</dt>
      <dd>${escapeHtml(formatDate(meta.date))}</dd>
    </div>
    <div>
      <dt>Batch</dt>
      <dd>${escapeHtml(meta.batchName) || "—"}</dd>
    </div>
    <div>
      <dt>Class</dt>
      <dd>${escapeHtml(meta.className) || "—"}</dd>
    </div>
    <div>
      <dt>Time</dt>
      <dd>${escapeHtml(timeRange(meta.startTime, meta.endTime))}</dd>
    </div>
  </dl>

  <div class="summary">
    <span>Present <b>${counts.present}</b></span>
    <span>Late <b>${counts.late}</b></span>
    <span>Absent <b>${counts.absent}</b></span>
    <span>Total <b>${sorted.length}</b></span>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Full name</th>
        <th>Email</th>
        <th>Phone</th>
        <th>Status</th>
        <th>Remark</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <footer>
    <span>CodePoint Academy Management System</span>
    <span>Generated ${escapeHtml(generatedAt)}</span>
  </footer>
</body>
</html>`;
}

/**
 * Writes the document into a hidden iframe and opens the print dialog.
 *
 * The iframe avoids popup blockers. Returns false when there is no DOM (it is
 * never imported by server code, but the guard keeps that assumption honest).
 */
export function printHtmlDocument(html: string): boolean {
  if (typeof document === "undefined") return false;

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);

  const frameWindow = frame.contentWindow;
  const frameDocument = frameWindow?.document;

  if (!frameWindow || !frameDocument) {
    frame.remove();
    return false;
  }

  frameDocument.open();
  frameDocument.write(html);
  frameDocument.close();

  const cleanup = () => frame.remove();
  frameWindow.onafterprint = cleanup;

  /* One tick for layout before printing; the dialog then blocks in most
     browsers, and the long fallback covers the ones where print is async. */
  window.setTimeout(() => {
    frameWindow.focus();
    frameWindow.print();
    window.setTimeout(cleanup, 60_000);
  }, 150);

  return true;
}

/**
 * A printable page for the per-student, per-module attendance rates.
 *
 * Same HTML-to-PDF route as the roster sheet: the browser renders it and its
 * print dialog saves the file. A bar per module mirrors the on-screen chart,
 * with the exact rate and the present/recorded counts beside it.
 */
export function buildStudentRatesHtml(
  students: StudentModuleRate[],
  meta: { subtitle?: string | null } = {}
): string {
  const moduleCount = students.reduce((total, student) => total + student.modules.length, 0);

  const blocks = students
    .map((student) => {
      const rows = student.modules
        .map((mod) => {
          const width = Math.max(0, Math.min(mod.percentage, 100));
          return `
            <tr>
              <td class="code">${escapeHtml(mod.code)}</td>
              <td>${escapeHtml(mod.title)}</td>
              <td class="bar-cell">
                <span class="bar"><span class="fill" style="width:${width}%"></span></span>
              </td>
              <td class="pct">${mod.percentage}%</td>
              <td class="recorded">${mod.present} / ${mod.total}</td>
            </tr>`;
        })
        .join("");

      return `
        <section class="student">
          <header class="student-head">
            <strong>${escapeHtml(student.fullName) || "Unknown"}</strong>
            ${student.email ? `<span>${escapeHtml(student.email)}</span>` : ""}
            ${student.phone ? `<span>${escapeHtml(student.phone)}</span>` : ""}
          </header>
          <table>
            <thead>
              <tr>
                <th class="code">Module</th>
                <th>Title</th>
                <th class="bar-cell">Attendance</th>
                <th class="pct">Rate</th>
                <th class="recorded">Present / recorded</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </section>`;
    })
    .join("");

  const generatedAt = new Date().toLocaleString("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    year: "numeric",
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Student attendance rates</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    color: #0f172a;
    font-family: "Segoe UI", "Plus Jakarta Sans", Arial, sans-serif;
    font-size: 12px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .brand {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    border-bottom: 2px solid #0f4c4c;
    padding-bottom: 8px;
  }
  .brand h1 { margin: 0; font-size: 18px; color: #0f4c4c; letter-spacing: -0.01em; }
  .brand span { font-size: 11px; color: #64748b; }
  .subtitle { margin: 10px 0 0; font-size: 12px; color: #475569; }
  .summary {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    margin: 6px 0 14px;
    font-size: 11px;
    color: #475569;
  }
  .summary b { color: #0f172a; }
  .student { margin-bottom: 14px; break-inside: avoid; }
  .student-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 12px;
    padding: 6px 0;
    border-bottom: 1px solid #e2e8f0;
  }
  .student-head strong { font-size: 12px; }
  .student-head span { font-size: 10px; color: #64748b; }
  table { width: 100%; border-collapse: collapse; }
  th {
    padding: 4px 6px;
    text-align: left;
    font-size: 8px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #64748b;
  }
  td { padding: 4px 6px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
  tbody tr:last-child td { border-bottom: 0; }
  .code { width: 74px; font-family: "JetBrains Mono", Consolas, monospace; font-weight: 600; }
  .bar-cell { width: 30%; }
  .bar {
    display: block;
    height: 6px;
    overflow: hidden;
    border-radius: 999px;
    background: #e2e8f0;
  }
  .fill { display: block; height: 100%; border-radius: 999px; background: #0f4c4c; }
  .pct { width: 48px; text-align: right; font-weight: 700; }
  .recorded { width: 88px; text-align: right; color: #64748b; }
  footer {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-top: 16px;
    font-size: 9px;
    color: #94a3b8;
  }
</style>
</head>
<body>
  <header class="brand">
    <h1>CodePoint Academy</h1>
    <span>Student attendance rates</span>
  </header>

  ${meta.subtitle ? `<p class="subtitle">${escapeHtml(meta.subtitle)}</p>` : ""}

  <div class="summary">
    <span>Students <b>${students.length}</b></span>
    <span>Module results <b>${moduleCount}</b></span>
  </div>

  ${blocks}

  <footer>
    <span>CodePoint Academy Management System</span>
    <span>Generated ${escapeHtml(generatedAt)}</span>
  </footer>
</body>
</html>`;
}
