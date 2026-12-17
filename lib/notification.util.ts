import type { NotificationData } from "@/types/notification.type";
import type { CreditStatus } from "@/types/score-board.type";
import { DAY_OF_WEEK_LABELS } from "@/types/timetable.type";
import { ALL_MONTHS } from "@/lib/month-options.util";

/** Only what a profile edit can actually change. `id` is excluded. */
const FIELDS = [
  "full_name",
  "email",
  "phone",
  "address",
  "date_of_birth",
  "role",
  "avatar_url",
] as const;

const FIELD_LABELS: Record<string, string> = {
  full_name: "name",
  email: "email",
  phone: "phone",
  address: "address",
  date_of_birth: "date of birth",
  role: "role",
  avatar_url: "avatar",
};

const MAX_VALUE_LENGTH = 40;

/** postgres returns absent and empty columns differently depending on the
 *  driver path (null vs undefined vs ""), so compare on a normalised string
 *  or every untouched column reads as changed. */
function normalise(value: unknown): string {
  return value === null || value === undefined ? "" : String(value);
}

function formatValue(value: unknown): string {
  const text = normalise(value);
  if (text === "") return "empty";
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
}

export type ProfileSnapshot = {
  id: string;
  role: string;
} & Partial<Record<(typeof FIELDS)[number], unknown>>;

/** "phone: 077… → 080…" style fragments, in a fixed order so the message is
 *  stable between runs rather than depending on object key order. */
export function describeProfileChanges(before: ProfileSnapshot, after: ProfileSnapshot): string[] {
  return FIELDS.filter((field) => normalise(before[field]) !== normalise(after[field])).map(
    (field) => `${FIELD_LABELS[field]}: ${formatValue(before[field])} → ${formatValue(after[field])}`,
  );
}

/** The admin-side page for each role, carrying the `?id=` lookup that
 *  /admin/dashboard/students and /admin/dashboard/teachers now accept. Admins
 *  have no equivalent list page, so they produce no link. */
function profileLink(role: string, id: string): string | null {
  if (role === "student") return `/admin/dashboard/students?id=${id}`;
  if (role === "teacher") return `/admin/dashboard/teachers?id=${id}`;
  return null;
}

/**
 * Builds the `{message, link}` payload for a profile edit, or null when there
 * is nothing worth telling anyone about — no fields actually changed, or the
 * edited profile has no admin-side page to link to.
 */
export function buildProfileUpdatedNotification(
  before: ProfileSnapshot,
  after: ProfileSnapshot,
): NotificationData | null {
  const changes = describeProfileChanges(before, after);
  if (changes.length === 0) return null;

  const link = profileLink(normalise(after.role), after.id);
  if (!link) return null;

  /* Admins are referred to by role, never by name. */
  const subject =
    normalise(after.role) === "admin" ? "Admin" : normalise(after.full_name) || "Someone";
  const summary = changes.join("; ");

  return {
    message: `${subject} updated their info: ${summary}`,
    link,
  };
}

/* ------------------------------------------------------------------ */
/* Timetable changes                                                    */
/* ------------------------------------------------------------------ */

export type TimetableAction = "scheduled" | "updated" | "swapped";

export type TimetableSessionRef = {
  id: string;
  teacherId: string | null;
  /** Used to find the batch's students, who also need to hear about this. */
  batchId?: string | null;
  moduleCode?: string | null;
  batchName?: string | null;
};

/** Bare noun phrase: "NCC2015 for Batch A". Reads correctly after a verb. */
function sessionPhrase(session: TimetableSessionRef): string {
  // Not named `module`: Next.js reserves that identifier.
  const code = session.moduleCode?.trim() || "a session";
  const batch = session.batchName?.trim();
  return batch ? `${code} for ${batch}` : code;
}

/** Full noun phrase: "the NCC2015 session for Batch A". Needed where the
 *  sentence has an article, so the batch is not stranded inside it — that is
 *  what produced "updated the NCC2015 for Batch A session". */
function sessionNoun(session: TimetableSessionRef): string {
  const code = session.moduleCode?.trim() || "a session";
  const batch = session.batchName?.trim();
  return batch ? `the ${code} session for ${batch}` : `the ${code} session`;
}

/**
 * One message per recipient covering every session the action touched. A swap
 * moves two sessions at once and should read as one event, not two.
 *
 * An admin is referred to by role rather than name: a teacher is told the
 * schedule changed, not which admin changed it. Teachers are named in full,
 * since the whole point of the notification is that their own session moved.
 */
export function buildTimetableNotificationMessage(
  action: TimetableAction,
  actor: { role: string; name: string },
  sessions: TimetableSessionRef[]
): string {
  /* The subject is the bare name, with admins reduced to their role: "Ana
     scheduled ...", "Admin scheduled ...". No "user" prefix anywhere. */
  const who = actor.role === "admin" ? "Admin" : actor.name?.trim() || "Someone";

  if (action === "scheduled") {
    return `${who} scheduled ${sessionPhrase(sessions[0])}`;
  }

  if (action === "updated") {
    return `${who} updated ${sessionNoun(sessions[0])}`;
  }

  if (sessions.length < 2) {
    return `${who} swapped ${sessionPhrase(sessions[0])}`;
  }

  return `${who} swapped ${sessionPhrase(sessions[0])} with ${sessionPhrase(sessions[1])}`;
}

/**
 * Recipient-aware destination. A swap touches two sessions, so the id is
 * repeated — `?id=a&id=b` — rather than only the first, which would send a
 * reader to half of what happened.
 *
 * All three timetables (admin, teacher and student) understand the `?id=`
 * lookup. Each recipient stays on their own side of the proxy, which would
 * otherwise bounce them to their dashboard on role mismatch.
 */
export function timetableNotificationLink(recipientRole: string, sessionIds: string[]): string {
  const query = sessionIds
    .filter(Boolean)
    .map((id) => `id=${encodeURIComponent(id)}`)
    .join("&");

  const base =
    recipientRole === "student"
      ? "/student/dashboard/timetable"
      : recipientRole === "teacher"
        ? "/teacher/dashboard/timetable"
        : "/admin/dashboard/timetable";

  return query ? `${base}?${query}` : base;
}

/* ------------------------------------------------------------------ */
/* Teacher check-in                                                     */
/* ------------------------------------------------------------------ */

export type CheckInSession = {
  moduleCode?: string | null;
  batchName?: string | null;
  dayOfWeek?: number | null;
  startTime?: string | null;
  endTime?: string | null;
};

/** "NCC2015 for Batch A, Monday 09:00–10:00" — enough for an admin to recognise
 *  the session at a glance without opening it. */
function describeCheckInSession(session: CheckInSession): string {
  const code = session.moduleCode?.trim() || "a session";
  const batch = session.batchName?.trim();
  const what = batch ? `${code} for ${batch}` : code;

  const day =
    session.dayOfWeek !== null && session.dayOfWeek !== undefined
      ? DAY_OF_WEEK_LABELS[session.dayOfWeek]
      : undefined;

  const start = session.startTime?.slice(0, 5);
  const end = session.endTime?.slice(0, 5);
  const time = start && end ? `${start}–${end}` : start ?? undefined;
  const when = [day, time].filter(Boolean).join(" ");

  return when ? `${what}, ${when}` : what;
}

export function buildTeacherCheckInMessage(teacherName: string, session: CheckInSession): string {
  return `Teacher ${teacherName.trim() || "A teacher"} checked into ${describeCheckInSession(session)}`;
}

/* ------------------------------------------------------------------ */
/* Enrollment requests                                                  */
/* ------------------------------------------------------------------ */

function joinList(values: string[]): string {
  if (values.length === 0) return "";
  if (values.length === 1) return values[0];
  /* Oxford-comma only from three up: "A and B" reads better than "A, and B". */
  if (values.length === 2) return `${values[0]} and ${values[1]}`;
  return `${values.slice(0, -1).join(", ")}, and ${values[values.length - 1]}`;
}

/**
 * "Ana requested enrollment in NCC2015 and NCC2016 for LEVEL 4 Diploma in
 * Computing" — the level is what an admin is actually approving, so it earns
 * its place even though the module codes are what the student picked.
 */
export function buildEnrollmentRequestMessage(
  studentName: string,
  moduleCodes: string[],
  level?: string | null
): string {
  const subject = studentName.trim() || "A student";
  const codes = joinList(moduleCodes);

  const what = codes ? `enrollment in ${codes}` : "an enrollment";
  const where = level?.trim() ? ` for ${level.trim()}` : "";

  return `${subject} requested ${what}${where}`;
}

/* ------------------------------------------------------------------ */
/* Batch assignment                                                     */
/* ------------------------------------------------------------------ */

/**
 * "Admin assigned you to Level 4, Batch 3" — second person, so no name
 * prefix, and the actor stays "Admin" for the same reason as everywhere else.
 */
export function buildBatchAssignedMessage(batchName: string): string {
  return `Admin assigned you to ${batchName.trim() || "a batch"}`;
}

/* ------------------------------------------------------------------ */
/* Assignment submissions                                               */
/* ------------------------------------------------------------------ */

/**
 * "Ana Kim turned in an assignment for NCC2004 in Level 4, Batch 2" — module
 * and batch are optional because a notification still has to read sensibly if
 * RLS hides the assignment row from the student submitting it.
 */
export function buildAssignmentSubmittedMessage(
  studentName: string,
  moduleCode?: string | null,
  batchName?: string | null
): string {
  const subject = studentName.trim() || "A student";
  const code = moduleCode?.trim();
  const batch = batchName?.trim();

  const what = code ? `an assignment for ${code}` : "an assignment";
  const where = batch ? ` in ${batch}` : "";

  return `${subject} turned in ${what}${where}`;
}

/** "Your submission for NCC2004 was marked as received" — second person,
 *  because this one goes to the student who turned the work in. */
export function buildSubmissionReceivedMessage(
  moduleCode?: string | null,
  batchName?: string | null
): string {
  const code = moduleCode?.trim();
  const batch = batchName?.trim();

  const what = code ? `Your submission for ${code}` : "Your submission";
  const where = batch ? ` (${batch})` : "";

  return `${what}${where} was marked as received`;
}

/** "Your submission for NCC2004 was accepted" / "was turned down" — the two
 *  review outcomes. The student already knows which piece of work it is from
 *  the link, so the sentence stays short. */
export function buildSubmissionStatusMessage(
  moduleCode: string | null | undefined,
  status: "accepted" | "turneddown"
): string {
  const code = moduleCode?.trim();
  const what = code ? `Your submission for ${code}` : "Your submission";

  return status === "accepted" ? `${what} was accepted` : `${what} was turned down`;
}

/** The student's assignment page is a route of its own, so the id is a path
 *  segment and the reader lands on the exact piece of work. */
export function studentAssignmentNotificationLink(assignmentId: string): string {
  return `/student/dashboard/assignments/${encodeURIComponent(assignmentId)}`;
}

/** Deep link for a submission notification. The admin list carries both ids as
 *  query params; the teacher has a route of its own per assignment and is
 *  narrowed to the submitting student. */
export function assignmentNotificationLink(
  recipientRole: string,
  assignmentId: string,
  submissionId?: string | null,
  studentId?: string | null
): string {
  if (recipientRole === "teacher") {
    const base = `/teacher/dashboard/assignments/${encodeURIComponent(assignmentId)}`;
    return studentId ? `${base}?student_id=${encodeURIComponent(studentId)}` : base;
  }

  const base = "/admin/dashboard/assignments";

  const query = [
    assignmentId ? `id=${encodeURIComponent(assignmentId)}` : null,
    submissionId ? `submissionId=${encodeURIComponent(submissionId)}` : null,
  ].filter(Boolean);

  return query.length > 0 ? `${base}?${query.join("&")}` : base;
}

/* ------------------------------------------------------------------ */
/* Announcements                                                        */
/* ------------------------------------------------------------------ */

/**
 * "Admin posted an announcement in Level 4, Batch 2: Sports day moved to
 * Friday" — the excerpt saves opening the noticeboard for a one-line post.
 *
 * The body is multi-line and a newline would break the single-line toast, so
 * every run of whitespace collapses to one space first.
 */
export function buildAnnouncementPostedMessage(
  batchName: string,
  content?: string | null
): string {
  const batch = batchName.trim() || "your batch";
  const excerpt = content?.replace(/\s+/g, " ").trim() ?? "";
  const preview = excerpt.length > 80 ? `${excerpt.slice(0, 80)}…` : excerpt;

  return preview
    ? `Admin posted an announcement in ${batch}: ${preview}`
    : `Admin posted an announcement in ${batch}`;
}

/**
 * Destination for a notice.
 *
 * The announcement is a page of its own, so the id is the last path segment
 * rather than a query parameter: the reader lands on the exact post, and the
 * link reads the same whether it is shared or clicked from the inbox.
 *
 * The path segment keeps each role on its own side of the proxy, which would
 * otherwise bounce a role mismatch.
 */
export function announcementNotificationLink(
  recipientRole: string,
  batchId: string,
  announcementId: string
): string {
  const base =
    recipientRole === "teacher"
      ? `/teacher/dashboard/batches/${encodeURIComponent(batchId)}/announcements`
      : `/student/dashboard/batches/${encodeURIComponent(batchId)}/announcements`;

  return `${base}/${encodeURIComponent(announcementId)}`;
}

/* ------------------------------------------------------------------ */
/* Event registrations                                                  */
/* ------------------------------------------------------------------ */

/**
 * "Ana registered for Introduction to Python: ..." — the event body is what
 * tells an admin which of the many workshops this is, so it is excerpted the
 * same way an announcement is.
 */
export function buildEventRegistrationMessage(
  actor: { role: string; name: string },
  eventContent?: string | null
): string {
  const who = actor.role === "admin" ? "Admin" : actor.name?.trim() || "Someone";
  const excerpt = eventContent?.replace(/\s+/g, " ").trim() ?? "";
  const preview = excerpt.length > 80 ? `${excerpt.slice(0, 80)}…` : excerpt;

  return preview
    ? `${who} registered for ${preview}`
    : `${who} registered for an event`;
}

/**
 * Lands on the registration review page filtered to this one row: the event id
 * scopes the page, and the registration id narrows the list to the person the
 * notification is about.
 */
export function eventRegistrationNotificationLink(
  eventId: string,
  registrationId: string
): string {
  return `/admin/announcements/registrations?announcement_id=${encodeURIComponent(
    eventId
  )}&registration_id=${encodeURIComponent(registrationId)}`;
}

/* ------------------------------------------------------------------ */
/* Module scores                                                        */
/* ------------------------------------------------------------------ */

/** 85 stays "85", 85.5 stays "85.5", 85.50 reads "85.5" — trailing zeros on a
 *  score are noise. */
function formatScore(score: number): string {
  if (!Number.isFinite(score)) return "—";
  return Number.isInteger(score) ? String(score) : String(Number(score.toFixed(2)));
}

/** "Your score for NCC2004 is 85 (Distinction)" — second person, because this
 *  goes to the student who earned it. The band is words rather than the enum's
 *  lowercase form. */
export function buildScorePostedMessage(
  moduleCode: string | null | undefined,
  score: number,
  credit: CreditStatus | null | undefined
): string {
  const code = moduleCode?.trim();
  const what = code ? `Your score for ${code}` : "Your score";
  const band = credit ? ` (${credit.charAt(0).toUpperCase()}${credit.slice(1)})` : "";

  return `${what} is ${formatScore(score)}${band}`;
}

/** The score lives in a highlighted row on the enrolments page rather than a
 *  page of its own, so the module id travels as a query parameter. The page
 *  scrolls to and highlights that module; it never filters the list. */
export function scoreNotificationLink(moduleId: string): string {
  return `/student/dashboard/enrollments?moduleId=${encodeURIComponent(moduleId)}`;
}

/** "Your payment invoice is ready: MMK 91,666.67 due 31 December 2026" */
export function buildPaymentInvoiceMessage(amountLabel: string, dueLabel: string): string {
  return `Your payment invoice is ready: ${amountLabel} due ${dueLabel}`;
}

/** The payments page highlights and scrolls to the matching instalment. */
export function paymentNotificationLink(paymentId: string): string {
  return `/student/dashboard/payments?payment_id=${encodeURIComponent(paymentId)}`;
}

/** "A new assignment for NCC2013 was posted in Level 5, Batch 1" */
export function buildAssignmentPostedMessage(
  moduleCode?: string | null,
  batchName?: string | null
): string {
  const code = moduleCode?.trim();
  const batch = batchName?.trim();

  const what = code ? `A new assignment for ${code}` : "A new assignment";
  const where = batch ? ` was posted in ${batch}` : " was posted";

  return `${what}${where}`;
}

/** "Aung Wai Htut submitted a transaction for MMK 91,666.67" */
export function buildTransactionSubmittedMessage(
  studentName: string,
  amountLabel: string
): string {
  return `${studentName} submitted a transaction for ${amountLabel}`;
}

/** Admins review a submission by opening the payments list filtered to that
 *  instalment, with every due month visible so the default month cannot hide
 *  it. */
export function paymentAdminNotificationLink(paymentId: string): string {
  const params = new URLSearchParams({ payment_id: paymentId, month: ALL_MONTHS })
  return `/admin/dashboard/payments?${params.toString()}`;
}