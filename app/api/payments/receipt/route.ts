import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server.client";

/** Redirects to a short-lived signed URL for one payment receipt.
 *
 *  The bucket is private, and RLS on storage.objects decides who may sign what:
 *  a student can only open receipts under their own folder, an admin can open
 *  any. No service key is involved.
 */
export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path")?.trim();

  if (!path) {
    return NextResponse.json({ error: "The path parameter is required" }, { status: 400 });
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { data, error } = await supabase.storage
    .from("payment_receipts")
    .createSignedUrl(path, 60);

  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  }

  return NextResponse.redirect(data.signedUrl);
}
