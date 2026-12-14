import { NextRequest } from "next/server";
import { StudentController } from "@/controllers/students/student.controllers";

/** Admin: all payments with filtering and pagination. */
export async function GET(request: NextRequest) {
  return StudentController.getAllPayments(request);
}
