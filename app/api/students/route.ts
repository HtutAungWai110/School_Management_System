import { NextRequest } from "next/server";
import { StudentController } from "@/controllers/students/student.controllers";

export async function GET(request: NextRequest) {
  return StudentController.list(request);
}

/** Invites a student. Admin only; the account is created in Supabase Auth and
 *  the invitation email is sent from there. */
export async function POST(request: NextRequest) {
  return StudentController.invite(request);
}
