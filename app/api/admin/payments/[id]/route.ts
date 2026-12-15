import { NextRequest } from "next/server";
import { StudentController } from "@/controllers/students/student.controllers";

/** Body: `{ status: "paid" | "unpaid" }`. Admin only. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return StudentController.setPaymentStatus(request, { params });
}
