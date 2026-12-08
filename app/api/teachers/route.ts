import { NextRequest } from "next/server";
import { TeacherController } from "@/controllers/teachers/teacher.controllers";

export async function GET(request: NextRequest) {
  return TeacherController.list(request);
}

/** Invites a teacher. Admin only; the account is created in Supabase Auth and
 *  the invitation email is sent from there. */
export async function POST(request: NextRequest) {
  return TeacherController.invite(request);
}
