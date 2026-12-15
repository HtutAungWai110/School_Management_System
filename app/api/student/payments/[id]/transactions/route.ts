import { NextRequest } from "next/server";
import { StudentController } from "@/controllers/students/student.controllers";

/** Body: `{ path, method, note? }` after the receipt image has been uploaded to
 *  the `payment_receipts` bucket. Records the transaction and notifies the
 *  admins. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return StudentController.sendTransaction(request, { params });
}
