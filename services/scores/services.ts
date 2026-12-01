import { createClient } from "@/lib/supabase/server.client";
import { HttpError } from "@/lib/errors/http.error";
import { first } from "@/lib/supabase.util";
import { NotificationsService } from "@/services/notifications/services";
import type {
  BatchScoreModule,
  BatchScoresResponse,
  CreditStatus,
  ModuleScoreStudent,
} from "@/types/score-board.type";

function toScore(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const score = Number(value);
  return Number.isFinite(score) ? score : null;
}

type ModuleScoreRow = {
  student_id: string;
  score: number | string;
  credit: CreditStatus;
};

/** Teachers read and write the score board; admins may only read it. Every
 *  method resolves the caller first rather than trusting an id from the body,
 *  because RLS is the last line of defence, not the only one. */
export class ScoresService {
  /**
   * The roster a teacher can score for one module: every student enrolled in
   * it who has a timetable slot with this teacher, merged with any score
   * already published.
   *
   * The module lookup goes through `teacher_modules`, so a module the caller is
   * not assigned to is indistinguishable from one that does not exist.
   */
  static async getModuleScores(moduleId: string): Promise<{
    module: { id: string; code: string; title: string };
    students: ModuleScoreStudent[];
  }> {
    const supabase = await createClient();

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw new Error(userError.message);

    const user = userData.user;
    if (!user) throw new HttpError(401, "Authentication required.");

    const { data: assignment, error: assignmentError } = await supabase
      .from("teacher_modules")
      .select("modules(id, code, title)")
      .eq("module_id", moduleId)
      .eq("teacher_id", user.id)
      .maybeSingle();

    if (assignmentError) throw new Error(assignmentError.message);

    const moduleRef = first(
      assignment?.modules as
        | { id: string; code: string; title: string }
        | Array<{ id: string; code: string; title: string }>
        | null
        | undefined
    );

    if (!moduleRef) {
      throw new HttpError(404, "That module is not assigned to you.");
    }

    /* The select policy on student_enrollments already narrows this to students
       this teacher teaches in this module; the explicit module filter is what
       makes the roster belong to one module rather than all of them. */
    const { data: enrolmentRows, error: enrolmentError } = await supabase
      .from("student_enrollments")
      .select("student_id")
      .eq("module_id", moduleId);

    if (enrolmentError) throw new Error(enrolmentError.message);

    const studentIds = [
      ...new Set(
        (enrolmentRows ?? [])
          .map((row) => row.student_id)
          .filter((id): id is string => Boolean(id))
      ),
    ];

    const { data: scoreRows, error: scoreError } = await supabase
      .from("score_board")
      .select("student_id, score, credit")
      .eq("module_id", moduleId);

    if (scoreError) throw new Error(scoreError.message);

    const scores = new Map<string, ModuleScoreRow>(
      ((scoreRows ?? []) as ModuleScoreRow[]).map((row) => [row.student_id, row])
    );

    if (studentIds.length === 0) {
      return { module: moduleRef, students: [] };
    }

    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", studentIds)
      .order("full_name");

    if (profileError) throw new Error(profileError.message);

    const students: ModuleScoreStudent[] = (profiles ?? []).map((profile) => {
      const score = scores.get(profile.id);
      return {
        id: profile.id,
        full_name: profile.full_name,
        email: profile.email,
        score: toScore(score?.score),
        credit: score?.credit ?? null,
      };
    });

    return { module: moduleRef, students };
  }

  /**
   * The batch score board: every student assigned to the batch, each with
   * every module they are enrolled in at one of the batch's levels.
   *
   * A module without a stored score is kept and returned with `score: null`
   * rather than dropped, so the admin sees what is still outstanding. The
   * level filter mirrors the batch's own roster coverage, which is what stops
   * a student's enrolments from other batches leaking onto this board.
   */
  static async getBatchScores(batchId: string): Promise<BatchScoresResponse> {
    const supabase = await createClient();

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw new Error(userError.message);
    if (!userData.user) throw new HttpError(401, "Authentication required.");

    const [assignmentResult, levelResult] = await Promise.all([
      supabase.from("batch_assignments").select("student_id").eq("batch_id", batchId),
      supabase.from("batch_level").select("level_id").eq("batch_id", batchId),
    ]);

    if (assignmentResult.error) throw new Error(assignmentResult.error.message);
    if (levelResult.error) throw new Error(levelResult.error.message);

    const studentIds = [
      ...new Set(
        (assignmentResult.data ?? [])
          .map((row) => row.student_id)
          .filter((id): id is string => Boolean(id))
      ),
    ];

    if (studentIds.length === 0) return { students: [] };

    const levelIds = [
      ...new Set(
        (levelResult.data ?? [])
          .map((row) => row.level_id)
          .filter((id): id is string => Boolean(id))
      ),
    ];

    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", studentIds)
      .order("full_name");

    if (profileError) throw new Error(profileError.message);

    type EnrolmentRow = {
      student_id: string;
      modules:
        | { id: string; code: string; title: string }
        | Array<{ id: string; code: string; title: string }>
        | null;
    };

    let enrolmentRows: EnrolmentRow[] = [];

    if (levelIds.length > 0) {
      const { data, error } = await supabase
        .from("student_enrollments")
        .select("student_id, modules(id, code, title)")
        .in("student_id", studentIds)
        .in("level_id", levelIds);

      if (error) throw new Error(error.message);
      enrolmentRows = (data ?? []) as EnrolmentRow[];
    }

    const { data: scoreRows, error: scoreError } = await supabase
      .from("score_board")
      .select("student_id, module_id, score, credit")
      .in("student_id", studentIds);

    if (scoreError) throw new Error(scoreError.message);

    type ScoreRow = {
      student_id: string;
      module_id: string;
      score: number | string;
      credit: CreditStatus;
    };

    const scores = new Map<string, ScoreRow>(
      ((scoreRows ?? []) as ScoreRow[]).map((row) => [
        `${row.student_id}:${row.module_id}`,
        row,
      ])
    );

    /* A student can reach the same module through two levels of the batch, so
       modules are deduplicated by id before they are grouped. */
    const modulesByStudent = new Map<string, Map<string, BatchScoreModule>>();

    for (const row of enrolmentRows) {
      const moduleRef = first(row.modules);
      if (!moduleRef?.id) continue;

      const score = scores.get(`${row.student_id}:${moduleRef.id}`);
      const modules = modulesByStudent.get(row.student_id) ?? new Map();

      modules.set(moduleRef.id, {
        id: moduleRef.id,
        code: moduleRef.code,
        title: moduleRef.title,
        score: toScore(score?.score),
        credit: score?.credit ?? null,
      });

      modulesByStudent.set(row.student_id, modules);
    }

    return {
      students: (profiles ?? []).map((profile) => ({
        id: profile.id,
        full_name: profile.full_name,
        email: profile.email,
        modules: [...(modulesByStudent.get(profile.id)?.values() ?? [])].sort((a, b) =>
          a.code.localeCompare(b.code)
        ),
      })),
    };
  }

  /**
   * Publishes or updates one student's score for a module.
   *
   * The band (`credit`) is generated by the database from `score`, so only the
   * number is written. The student is notified only when the number actually
   * changes, so a second save with the same value does not produce a duplicate.
   */
  static async setScore({
    moduleId,
    studentId,
    score,
  }: {
    moduleId: string;
    studentId: string;
    score: number;
  }) {
    const rounded = Math.round(score * 100) / 100;

    if (!Number.isFinite(rounded) || rounded < 0 || rounded > 100) {
      throw new HttpError(400, "The score must be a number between 0 and 100.");
    }

    const supabase = await createClient();

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw new Error(userError.message);

    const user = userData.user;
    if (!user) throw new HttpError(401, "Authentication required.");

    const { data: caller, error: callerError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (callerError) throw new Error(callerError.message);

    /* Admins are read-only on the score board by design. Saying so here gives
       them a clear message instead of an opaque RLS failure. */
    if (caller?.role !== "teacher") {
      throw new HttpError(403, "Only a teacher can give or change a score.");
    }

    const { data: assignment, error: assignmentError } = await supabase
      .from("teacher_modules")
      .select("modules(code)")
      .eq("module_id", moduleId)
      .eq("teacher_id", user.id)
      .maybeSingle();

    if (assignmentError) throw new Error(assignmentError.message);

    const moduleRef = first(
      assignment?.modules as
        | { code: string }
        | Array<{ code: string }>
        | null
        | undefined
    );

    if (!moduleRef) {
      throw new HttpError(404, "That module is not assigned to you.");
    }

    const { data: enrolment, error: enrolmentError } = await supabase
      .from("student_enrollments")
      .select("id")
      .eq("module_id", moduleId)
      .eq("student_id", studentId)
      .limit(1)
      .maybeSingle();

    if (enrolmentError) throw new Error(enrolmentError.message);

    if (!enrolment) {
      throw new HttpError(403, "That student is not enrolled in this module.");
    }

    const { data: previous, error: previousError } = await supabase
      .from("score_board")
      .select("score")
      .eq("module_id", moduleId)
      .eq("student_id", studentId)
      .maybeSingle();

    if (previousError) throw new Error(previousError.message);

    const { data: saved, error: saveError } = await supabase
      .from("score_board")
      .upsert(
        {
          student_id: studentId,
          module_id: moduleId,
          teacher_id: user.id,
          score: rounded,
        },
        { onConflict: "student_id,module_id" }
      )
      .select("id, student_id, module_id, teacher_id, score, credit")
      .single();

    if (saveError) throw new Error(saveError.message);

    const previousScore = toScore(previous?.score);
    if (previousScore !== rounded) {
      await NotificationsService.notifyStudentOfScore({
        studentId,
        moduleId,
        moduleCode: moduleRef.code,
        score: rounded,
        credit: (saved?.credit as CreditStatus | null) ?? null,
        actorId: user.id,
      });
    }

    return saved;
  }
}
