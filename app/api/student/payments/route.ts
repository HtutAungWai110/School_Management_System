import { StudentController } from "@/controllers/students/student.controllers";

/** The signed-in student's payment plan rows and recorded payments. */
export async function GET() {
  return StudentController.getPayments();
}
