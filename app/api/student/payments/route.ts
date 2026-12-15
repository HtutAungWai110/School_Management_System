import { NextRequest } from "next/server";
import { StudentController } from "@/controllers/students/student.controllers";

/** The signed-in student's payment plan rows and recorded payments, filtered
 *  by `status` (paid/unpaid) and `month` (due date, `YYYY-MM`). */
export async function GET(request: NextRequest) {
  return StudentController.getPayments(request);
}
