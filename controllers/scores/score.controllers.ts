import { NextRequest, NextResponse } from "next/server";
import { ScoresService } from "@/services/scores/services";
import { handleError } from "@/lib/errors/error.handler";
import { HttpError } from "@/lib/errors/http.error";
import { readPathUuid } from "@/lib/api.util";

/** Teacher-facing score entry. The module id is the route segment, the student
 *  id and score are the body, and the caller is always taken from the session. */
export class ScoreController {
  /** The admin batch score board: every student in the batch with every module
   *  they are enrolled in at the batch's levels. Read-only — admins cannot give
   *  or change a score. */
  static async getBatchScores(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
  ) {
    const { id } = await params;
    const { id: batchId, error } = readPathUuid(id, "batch id");
    if (error) return error;

    try {
      const data = await ScoresService.getBatchScores(batchId!);
      return NextResponse.json(data);
    } catch (error) {
      return handleError(error);
    }
  }

  static async getModuleScores(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
  ) {
    const { id } = await params;
    const { id: moduleId, error } = readPathUuid(id, "module id");
    if (error) return error;

    try {
      const data = await ScoresService.getModuleScores(moduleId!);
      return NextResponse.json(data);
    } catch (error) {
      return handleError(error);
    }
  }

  static async setScore(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
  ) {
    const { id } = await params;
    const { id: moduleId, error } = readPathUuid(id, "module id");
    if (error) return error;

    const body = (await request.json().catch(() => null)) as
      | { studentId?: unknown; score?: unknown }
      | null;

    const { id: studentId, error: studentError } = readPathUuid(
      typeof body?.studentId === "string" ? body.studentId : undefined,
      "student id"
    );
    if (studentError) return studentError;

    const score =
      typeof body?.score === "number" ? body.score : Number(body?.score);

    try {
      if (!Number.isFinite(score)) {
        throw new HttpError(400, "The score must be a number between 0 and 100.");
      }

      const data = await ScoresService.setScore({
        moduleId: moduleId!,
        studentId: studentId!,
        score,
      });
      return NextResponse.json(data);
    } catch (error) {
      return handleError(error);
    }
  }
}
