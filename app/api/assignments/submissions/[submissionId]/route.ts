import { NextRequest } from "next/server";
import { AssignmentController } from "@/controllers/assignments/assignments.controllers";

/** Body: `{ received: boolean }`. Only a teacher who owns (or teaches) the
 *  assignment, or an admin, may change it. Marking a submission received also
 *  notifies the student with a link to their assignment page. */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  return AssignmentController.setSubmissionReceived(request, { params });
}
