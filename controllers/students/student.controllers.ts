import { NextRequest, NextResponse } from "next/server";
import { StudentsService } from "@/services/students/services";
import { AuthService } from "@/services/auth/services";
import { handleError } from "@/lib/errors/error.handler";
import { readIdParam, readIdParams, readMonthParam, readPathUuid, readUuidParam } from "@/lib/api.util";
import type { PaymentMethod, PaymentPlanType } from "@/types/payment.type";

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

  static async getPayments(request: NextRequest) {
    const params = request.nextUrl.searchParams
    const status = params.get("status") ?? ""
    const month = params.get("month") ?? ""

    try {
      const data = await StudentsService.getPayments({ status, month })
      return NextResponse.json(data)
    } catch (error) {
      return handleError(error)
    }
  }

  static async sendTransaction(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const { id: paymentId, error } = readPathUuid(id, "payment id")
    if (error) return error

    const body = await request.json().catch(() => ({}))

    try {
      const data = await StudentsService.sendTransaction({
        paymentId: paymentId!,
        path: typeof body?.path === "string" ? body.path : "",
        method: (body?.method ?? "") as PaymentMethod,
        note: typeof body?.note === "string" ? body.note : null,
      })

      return NextResponse.json(data, { status: 201 })
    } catch (error) {
      return handleError(error)
    }
  }

  static async setPaymentStatus(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const { id: paymentId, error } = readPathUuid(id, "payment id")
    if (error) return error

    const body = await request.json().catch(() => ({}))
    const status = body?.status

    if (status !== "paid" && status !== "unpaid") {
      return NextResponse.json({ error: "The status must be paid or unpaid" }, { status: 400 })
    }

    try {
      const data = await StudentsService.setPaymentStatus(paymentId!, status)
      return NextResponse.json(data)
    } catch (error) {
      return handleError(error)
    }
  }

  static async sendPaymentReminder(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const { id: paymentId, error } = readPathUuid(id, "payment id")
    if (error) return error

    try {
      const data = await StudentsService.sendPaymentReminder(paymentId!)
      return NextResponse.json(data)
    } catch (error) {
      return handleError(error)
    }
  }

  static async createEnrollments(request: NextRequest) {
    const body = await request.json().catch(() => null)

    const plan: PaymentPlanType | undefined = body?.plan
    const modules: Array<{ module_id: string; level_id: string }> | null = Array.isArray(
      body?.modules
    )
      ? body.modules
      : null

    if (plan !== "100%" && plan !== "30/30/45" && plan !== "monthly") {
      return NextResponse.json(
        { error: "Choose a payment plan: 100%, 30/30/45 or monthly" },
        { status: 400 }
      )
    }

    if (!modules || modules.length === 0) {
      return NextResponse.json({ error: "Select at least one module" }, { status: 400 })
    }

    const validModules = modules.every(
      (item) => typeof item?.module_id === "string" && typeof item?.level_id === "string"
    )

    if (!validModules) {
      return NextResponse.json(
        { error: "Every module needs a module_id and a level_id" },
        { status: 400 }
      )
    }

    try {
      const { enrollmentResults } = await StudentsService.createEnrollment(plan, modules)
      return NextResponse.json({ enrollmentResults })
    } catch (error) {
      return handleError(error);
    }
  }

  /** Admin: all payments with filtering and pagination. */
  static async getAllPayments(request: NextRequest) {
    const params = request.nextUrl.searchParams

    const page = Math.max(parseInt(params.get("page") ?? "1", 10) || 1, 1)
    const limit = Math.min(Math.max(parseInt(params.get("limit") ?? "20", 10) || 20, 1), 100)
    const search = params.get("search") ?? ""
    const status = params.get("status") ?? ""
    const month = params.get("month") ?? ""
    const paymentId = params.get("payment_id") ?? ""

    try {
      const data = await StudentsService.getAllPayments({ page, limit, search, status, month, paymentId })
      return NextResponse.json(data)
    } catch (error) {
      return handleError(error)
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
