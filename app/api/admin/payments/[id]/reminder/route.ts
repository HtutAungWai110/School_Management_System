import { NextRequest } from "next/server";
import { StudentController } from "@/controllers/students/student.controllers";

/** Re-sends the invoice email for one instalment. Admin only. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return StudentController.sendPaymentReminder(request, { params });
}
