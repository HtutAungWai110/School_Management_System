import { createClient } from "@/lib/supabase/server.client";
import { HttpError } from "@/lib/errors/http.error";
import { ASSIGNMENT_BUCKET, toStorageKey } from "@/lib/assignment.util";
import { NotificationsService } from "@/services/notifications/services";
import { first } from "@/lib/supabase.util";
import type { Assignment } from "@/types/batch.type";
import type { AssignmentStatus } from "@/types/assignment.type";
import type { CreditStatus } from "@/types/score-board.type";

/** Includes student_assignments, so a panel can list who has turned work in.
 *  Shared by the admin list, the batch panel and
 *  TeachersService.getOwnAssignments, all of which need the submissions.
 *
 *  This deliberately replaced a second, narrower select that the admin list
 *  used: it omitted student_assignments, so every row expanded to an empty
 *  table and reported "0 submitted". One shape for all three callers means a
 *  field cannot be added to two of them and forgotten in the third. */
export const ASSIGNMENT_SUBMISSIONS_SELECT = `
  id,
  batch_id,
  module_id,
  teacher_id,
  created_at,
  deadline_at,
  modules (
    id,
    code,
    title
  ),
  profiles (
    id,
    full_name,
    email,
    phone
  ),
  student_assignments (
    id,
    assignment_id,
    student_id,
    turned_in_at,
    file_path,
    file_name,
    received,
    status,
    profiles (
      id,
      full_name,
      email,
      phone
    )
  )
  `;

/**
 * Joins each submission to its published module score.
 *
 * `score_board` is keyed by (student, module), not by submission, so the rows
 * are matched on the assignment's module id. Failures degrade: the submissions
 * are still returned, just without scores.
 */
export async function attachSubmissionScores(
  supabase: Awaited<ReturnType<typeof createClient>>,
  assignments: Assignment[]
): Promise<Assignment[]> {
  const pairs = assignments.flatMap((assignment) =>
    (assignment.student_assignments ?? []).map((submission) => ({
      studentId: submission.student_id,
      moduleId: assignment.module_id,
    }))
  );

  if (pairs.length === 0) return assignments;

  const studentIds = [...new Set(pairs.map((pair) => pair.studentId))];
  const moduleIds = [...new Set(pairs.map((pair) => pair.moduleId))];

  const { data, error } = await supabase
    .from("score_board")
    .select("student_id, module_id, score, credit")
    .in("student_id", studentIds)
    .in("module_id", moduleIds);

  if (error) {
    console.error("[assignments] score lookup failed:", error.message);
    return assignments;
  }

  const byKey = new Map(
    (data ?? []).map((row) => [`${row.student_id}:${row.module_id}`, row])
  );

  return assignments.map((assignment) => ({
    ...assignment,
    student_assignments: (assignment.student_assignments ?? []).map((submission) => {
      const row = byKey.get(`${submission.student_id}:${assignment.module_id}`);
      const score =
        row?.score === null || row?.score === undefined ? null : Number(row.score);

      return {
        ...submission,
        score: score !== null && Number.isFinite(score) ? score : null,
        credit: (row?.credit as CreditStatus | null) ?? null,
      };
    }),
  }));
}

export class AssignmentsService {
static async list(
    page: number,
    limit: number,
    assignmentId?: string,
    submissionId?: string
  ) {
    const supabase = await createClient();

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from("assignments")
      .select(ASSIGNMENT_SUBMISSIONS_SELECT, { count: "exact" })

    /* Both filters are plain `.eq()` on purpose. PostgREST accepts an embedded
       column this way — `student_enrollments.status=eq.…` is how the batch
       panel has always worked — but it cannot reference one inside an `or()`,
       which rejects it with PGRST100. */
    if (assignmentId) {
      query = query.eq("id", assignmentId);
    }

    if (submissionId) {
      query = query.eq("student_assignments.id", submissionId);
    }

    /* Every page query needs a total order or rows can repeat or vanish
       across page boundaries when two share a deadline. Null deadlines sort
       last, and id breaks remaining ties. */
    const { data, error, count } = await query
      .order("deadline_at",
        { ascending: true, nullsFirst: false }
    )
    .order("id", { ascending: true })
      .range(from, to);

    if (error) throw new Error(error.message);

    return {
      assignments: await attachSubmissionScores(
        supabase,
        (data ?? []) as unknown as Assignment[]
      ),
      totalCount: count ?? 0,
      totalPages: Math.ceil((count ?? 0) / limit),
    };
  }

  static async getTurnedInAssignments(id: string) {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from("student_assignments")
      .select(`
        *,
        profiles(
          full_name,
          email,
          phone
        )
        `)
      .eq("assignment_id", id)
      .maybeSingle()

    if (error) throw new Error(error.message)

    return data;
  }

  /**
   * Marks one submission received, or back to pending.
   *
   * Authorised here rather than trusted from the caller: a teacher may only act
   * on work set for them (or in a batch they teach), and an admin may act
   * across teachers. The student is told once the update has committed.
   */
  static async setReceived(submissionId: string, received: boolean) {
    const supabase = await createClient();

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError) {
      throw new Error(userError.message);
    }

    const { user } = userData;

    if (!user) throw new HttpError(401, "Authentication required.");

    const { data: submission, error: submissionError } = await supabase
      .from("student_assignments")
      .select(`
        id,
        assignment_id,
        student_id,
        received,
        assignments (
          id,
          teacher_id,
          batch_id,
          modules ( code ),
          batches ( batch_name )
        )
        `)
      .eq("id", submissionId)
      .maybeSingle();

    if (submissionError) throw new Error(submissionError.message);
    if (!submission) throw new HttpError(404, "Submission not found.");

    const assignment = first<{
      id: string;
      teacher_id: string | null;
      batch_id: string;
      modules: { code?: string | null } | Array<{ code?: string | null }> | null;
      batches: { batch_name?: string | null } | Array<{ batch_name?: string | null }> | null;
    }>(submission.assignments);

    const { data: caller } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    let permitted = caller?.role === "admin" || assignment?.teacher_id === user.id;

    /* A teacher who takes the batch but did not set this particular assignment
       still needs to be able to take receipt of the work. */
    if (!permitted && assignment?.batch_id) {
      const { data: teaching } = await supabase
        .from("timetables")
        .select("id")
        .eq("teacher_id", user.id)
        .eq("batch_id", assignment.batch_id)
        .limit(1)
        .maybeSingle();

      permitted = Boolean(teaching);
    }

    if (!permitted) {
      throw new HttpError(403, "You do not have access to this submission.");
    }

    /* Idempotent: a second click must not write another notification. */
    if (Boolean(submission.received) === received) {
      return submission;
    }

    const { data: updated, error: updateError } = await supabase
      .from("student_assignments")
      .update({ received })
      .eq("id", submissionId)
      .select("id, assignment_id, student_id, turned_in_at, file_path, file_name, received")
      .single();

    if (updateError) throw new Error(updateError.message);

    if (received && assignment) {
      await NotificationsService.notifyStudentOfSubmissionReceived({
        studentId: submission.student_id,
        assignmentId: assignment.id,
        actorId: user.id,
        moduleCode: first<{ code?: string | null }>(assignment.modules)?.code ?? null,
        batchName: first<{ batch_name?: string | null }>(assignment.batches)?.batch_name ?? null,
      });
    }

    return updated;
  }

  /**
   * Sets the review outcome on one submission and tells the student.
   *
   * Authorisation mirrors `setReceived`: the assignment's teacher (or any
   * teacher who takes the batch) may review it, and an admin may review across
   * teachers. The notification is skipped when the status is unchanged, so
   * re-clicking Accept does not produce another inbox row.
   */
  static async setStatus(submissionId: string, status: AssignmentStatus) {
    const supabase = await createClient();

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError) {
      throw new Error(userError.message);
    }

    const { user } = userData;

    if (!user) throw new HttpError(401, "Authentication required.");

    const { data: submission, error: submissionError } = await supabase
      .from("student_assignments")
      .select(`
        id,
        assignment_id,
        student_id,
        status,
        assignments (
          id,
          teacher_id,
          batch_id,
          modules ( code )
        )
        `)
      .eq("id", submissionId)
      .maybeSingle();

    if (submissionError) throw new Error(submissionError.message);
    if (!submission) throw new HttpError(404, "Submission not found.");

    const assignment = first<{
      id: string;
      teacher_id: string | null;
      batch_id: string;
      modules: { code?: string | null } | Array<{ code?: string | null }> | null;
    }>(submission.assignments);

    const { data: caller } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    let permitted = caller?.role === "admin" || assignment?.teacher_id === user.id;

    if (!permitted && assignment?.batch_id) {
      const { data: teaching } = await supabase
        .from("timetables")
        .select("id")
        .eq("teacher_id", user.id)
        .eq("batch_id", assignment.batch_id)
        .limit(1)
        .maybeSingle();

      permitted = Boolean(teaching);
    }

    if (!permitted) {
      throw new HttpError(403, "You do not have access to this submission.");
    }

    if (submission.status === status) {
      return submission;
    }

    const { data: updated, error: updateError } = await supabase
      .from("student_assignments")
      .update({ status })
      .eq("id", submissionId)
      .select("id, assignment_id, student_id, turned_in_at, file_path, file_name, received, status")
      .single();

    if (updateError) throw new Error(updateError.message);

    if (assignment && (status === "accepted" || status === "turneddown")) {
      await NotificationsService.notifyStudentOfSubmissionStatus({
        studentId: submission.student_id,
        assignmentId: assignment.id,
        actorId: user.id,
        status,
        moduleCode: first<{ code?: string | null }>(assignment.modules)?.code ?? null,
      });
    }

    return updated;
  }

  static async submit(
    assignmentId: string,
    payload: { file_path: string; file_name: string }
  ) {
    const supabase = await createClient();

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError) {
      throw new Error(userError.message);
    }

    const { user } = userData;

    if (!user) throw new HttpError(401, "Authentication required.");

    /* The caller owns the Storage upload, so it supplies the key — but that key
       must stay inside this student's own folder, otherwise a student could
       claim a file belonging to somebody else. Traversal segments are rejected
       outright so a key cannot appear to match while pointing elsewhere. */
    if (
      !payload.file_path.includes(`/${user.id}/`) ||
      payload.file_path.includes("..") ||
      payload.file_path.startsWith("/")
    ) {
      throw new HttpError(400, "File path does not belong to your submission folder.");
    }

    const { data, error } = await supabase
      .from("student_assignments")
      .insert({
        assignment_id: assignmentId,
        student_id: user.id,
        file_path: payload.file_path,
        file_name: payload.file_name,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);

    /* Announced only once the submission exists. Wrapped so a notification
       problem can never turn a successful upload into a failed request. */
    try {
      /* `data` is the freshly inserted student_assignments row, so its id is
         the submission the notification should deep-link to. */
      await this.announceSubmission(assignmentId, user.id, data?.id ?? null);
    } catch (notifyError) {
      console.error("[notifications] submission announcement failed:", notifyError);
    }

    return data;
  }

  /**
   * Resolves the assignment and the student in one pass each, then hands them
   * to the notifications service.
   *
   * Best-effort: RLS may hide the assignment row from the student submitting
   * it. The admins are still notified via get_admin_ids, which is a definer
   * function, and the message drops the module rather than failing.
   */
  private static async announceSubmission(assignmentId: string, studentId: string, submissionId: string | null) {
    const supabase = await createClient();

    const [{ data: assignment }, { data: student }] = await Promise.all([
      supabase
        .from("assignments")
        .select("id, teacher_id, modules(code), batches(batch_name)")
        .eq("id", assignmentId)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", studentId)
        .maybeSingle(),
    ]);

    await NotificationsService.notifyTeacherAndAdminsOfSubmission({
      studentId,
      studentName: student?.full_name ?? "",
      assignmentId,
      submissionId,
      teacherId: assignment?.teacher_id ?? null,
      moduleCode: first<{ code?: string | null }>(assignment?.modules)?.code ?? null,
      batchName: first<{ batch_name?: string | null }>(assignment?.batches)?.batch_name ?? null,
    });
  }

  static async remove(assignmentId: string) {
    const supabase = await createClient();

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError) {
      throw new Error(userError.message);
    }

    const { user } = userData;

    if (!user) throw new HttpError(401, "Authentication required.");

    const { data: assignment, error: assignmentError } = await supabase
      .from("assignments")
      .select("id, deadline_at")
      .eq("id", assignmentId)
      .single();

    if (assignmentError) throw new Error(assignmentError.message);
    if (!assignment) throw new HttpError(404, "Assignment not found.");

    /* An assignment with no deadline can be withdrawn at any point. Once one
       is set it stays withdrawable right up to that moment, and not after. */
    if (assignment.deadline_at) {
      const due = new Date(assignment.deadline_at);

      if (!Number.isNaN(due.getTime()) && due.getTime() < Date.now()) {
        throw new HttpError(
          403,
          "The deadline for this assignment has passed, so it can no longer be withdrawn. Contact your teacher if you need it changed."
        );
      }
    }

    const { data: submission, error: submissionError } = await supabase
      .from("student_assignments")
      .select("id, file_path")
      .eq("assignment_id", assignmentId)
      .eq("student_id", user.id)
      .maybeSingle();

    if (submissionError) throw new Error(submissionError.message);
    if (!submission) throw new HttpError(404, "You haven't submitted this assignment.");

    /* The object goes first. If the bucket removal fails the row survives, so a
       submission is never left recorded against a file that is already gone. */
    const storageKey = toStorageKey(submission.file_path);

    const { error: storageError } = await supabase.storage
      .from(ASSIGNMENT_BUCKET)
      .remove([storageKey]);

    if (storageError) {
      throw new HttpError(
        500,
        `We couldn't remove the uploaded file, so your submission was left in place: ${storageError.message}`
      );
    }

    const { error } = await supabase
      .from("student_assignments")
      .delete()
      .eq("id", submission.id);

    if (error) throw new Error(error.message);

    return { success: true };
  }

  /** Mints a short-lived signed URL for one submission.
   *
   *  The bucket is private, so this is the only way to read a file. It is
   *  authorised here rather than trusted from the caller, because knowing a
   *  submission id must not be enough to obtain someone else's work. */
  static async getSubmissionDownloadUrl(submissionId: string) {
    const supabase = await createClient();

    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError) {
      throw new Error(userError.message);
    }

    const { user } = userData;

    if (!user) throw new HttpError(401, "Authentication required.");

    const { data: submission, error: submissionError } = await supabase
      .from("student_assignments")
      .select("id, student_id, file_path, file_name, assignments ( batch_id )")
      .eq("id", submissionId)
      .maybeSingle();

    if (submissionError) throw new Error(submissionError.message);
    if (!submission) throw new HttpError(404, "Submission not found.");

    if (submission.student_id !== user.id) {
      // The embed resolves to the assignment's batch. It is a to-one relation,
      // but an untyped client types it loosely, so both shapes are tolerated.
      const related = submission.assignments as unknown as
        | { batch_id: string }
        | Array<{ batch_id: string }>
        | null;
      const batchId = Array.isArray(related) ? related[0]?.batch_id : related?.batch_id;

      const { data: caller } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      let permitted = caller?.role === "admin";

      if (!permitted && batchId) {
        const { data: teaching } = await supabase
          .from("timetables")
          .select("id")
          .eq("teacher_id", user.id)
          .eq("batch_id", batchId)
          .limit(1)
          .maybeSingle();

        permitted = Boolean(teaching);
      }

      if (!permitted) {
        throw new HttpError(403, "You do not have access to this submission.");
      }
    }

    const { data: signed, error: signedError } = await supabase.storage
      .from(ASSIGNMENT_BUCKET)
      .createSignedUrl(toStorageKey(submission.file_path), 300);

    if (signedError) throw new Error(signedError.message);
    if (!signed?.signedUrl) throw new HttpError(404, "That file is no longer in storage.");

    return { url: signed.signedUrl, file_name: submission.file_name };
  }
}
