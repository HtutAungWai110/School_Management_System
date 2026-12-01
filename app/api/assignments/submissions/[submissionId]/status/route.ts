import { NextRequest } from "next/server";
import { AssignmentController } from "@/controllers/assignments/assignments.controllers";

/** Body: `{ status: "accepted" | "turneddown" }`. A teacher who owns or teaches
 *  the assignment, or an admin, may review it. The student is notified with a
 *  link to their assignment page. */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  return AssignmentController.setSubmissionStatus(request, { params });
}
