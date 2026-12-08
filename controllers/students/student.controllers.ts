import { NextRequest, NextResponse } from "next/server";
import { StudentsService } from "@/services/students/services";
import { AuthService } from "@/services/auth/services";
import { handleError } from "@/lib/errors/error.handler";
import { readIdParam, readIdParams, readMonthParam, readUuidParam } from "@/lib/api.util";

export class StudentController {
  static async list(request: NextRequest) {
    const { id, error } = readIdParam(request);
    if (error) return error;

    const params = request.nextUrl.searchParams;
    const page = Math.max(parseInt(params.get("page") ?? "1", 10) || 1, 1);
    const search = params.get("search") ?? "";
    const filter = params.get("filter") ?? "";

    try {
      const result = await StudentsService.list(search, filter, page, id);
      return NextResponse.json(result);
    } catch (error) {
      return handleError(error);
    }
  }

  static async invite(request: NextRequest) {
    const body = await request.json().catch(() => ({}));

    try {
      const data = await AuthService.inviteUser({
        email: typeof body?.email === "string" ? body.email : "",
        fullName: typeof body?.fullName === "string" ? body.fullName : "",
        role: "student",
      });

      return NextResponse.json(data, { status: 201 });
    } catch (error) {
      return handleError(error);
    }
  }

  static async getOverview() {
    try {
      const { coursesEnrolledCount, assignedBatches, timetableData } = await StudentsService.getStudentOverview()
      return NextResponse.json({ coursesEnrolledCount, assignedBatches, timetableData })
    } catch (error) {
      return handleError(error);
    }
  }

  /** The caller's own month of attendance, for one batch. */
  static async getAttendance(request: NextRequest) {
    const { value: batchId, error } = readUuidParam(request, "batch_id");
    if (error) return error;
    if (!batchId) {
      return NextResponse.json({ error: "The batch_id parameter is required" }, { status: 400 });
    }

    const { date, error: dateError } = readMonthParam(request);
    if (dateError) return dateError;

    try {
      const data = await StudentsService.getAttendance(batchId, date ?? null);
      return NextResponse.json(data);
    } catch (error) {
      return handleError(error);
    }
  }

  static async getEnrollments() {
    try {
      const {enrollments} = await StudentsService.getEnrollments()
      return NextResponse.json({enrollments})
    } catch (error) {
      return handleError(error);
    }
  }

  static async createEnrollments(request: NextRequest) {
    try {
      const body = await request.json()
      const { enrollmentResults } = await StudentsService.createEnrollment(body)
      return NextResponse.json({ enrollmentResults })
    } catch (error) {
      return handleError(error);
    }
  }

  static async getTimetables(request: NextRequest) {
    const { ids, error } = readIdParams(request);
    if (error) return error;

    try {
      const data = await StudentsService.getTimetables(ids)
      return NextResponse.json(data)
    } catch (error) {
      return handleError(error);
    }
  }

  static async getBatches() {
    try {
      const data = await StudentsService.getBatches()
      return NextResponse.json(data)
    } catch (error) {
      return handleError(error);
    }
  }

  static async getBatchDetail(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    if(!id || id === undefined) return handleError("Id required")
    try {
      const finalData = await StudentsService.getBatchDetail(id)
      return NextResponse.json(finalData)

      // const {batchData} = await StudentsService.getBatchDetail(id)
      // return NextResponse.json({batchData})
    } catch (error) {
      return handleError(error);
    }
  }
}
