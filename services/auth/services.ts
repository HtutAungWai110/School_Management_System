import { createClient } from "@/lib/supabase/server.client";
import { createAdminClient } from "@/lib/supabase/admin.client";
import { HttpError } from "@/lib/errors/http.error";
import { isSafeEmail, isSafeName, sanitizeText } from "@/lib/validation/text.validation";

export type InviteRole = "teacher" | "student";

/**
 * Account creation for an invite-only app.
 *
 * Public sign-ups are disabled in Supabase config, so the only way a new
 * account appears is an administrator inviting one. The invite is an Auth
 * admin call: it writes the `auth.users` row immediately, the
 * `handle_new_user` trigger copies the metadata into `profiles`, and GoTrue
 * sends the invitation email using the configured SMTP server and invite
 * template.
 */
export class AuthService {
  static async inviteUser({
    email,
    fullName,
    role,
  }: {
    email: string;
    fullName: string;
    role: InviteRole;
  }) {
    const cleanEmail = sanitizeText(email).toLowerCase();
    const cleanName = sanitizeText(fullName);

    if (!isSafeEmail(cleanEmail)) {
      throw new HttpError(400, "Enter a valid email address.");
    }

    if (!isSafeName(cleanName)) {
      throw new HttpError(400, "Enter a valid full name.");
    }

    /* The caller is resolved from the session, never from the body: the route
       is reachable by any signed-in user, and only an admin may create one. */
    const supabase = await createClient();

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw new Error(userError.message);
    if (!userData.user) throw new HttpError(401, "Authentication required.");

    const { data: caller, error: callerError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (callerError) throw new Error(callerError.message);

    if (caller?.role !== "admin") {
      throw new HttpError(403, "Only an admin can invite a user.");
    }

    const admin = createAdminClient();

    const { data: existing, error: existingError } = await admin
      .from("profiles")
      .select("id")
      .eq("email", cleanEmail)
      .limit(1)
      .maybeSingle();

    if (existingError) throw new Error(existingError.message);

    if (existing) {
      throw new HttpError(409, "An account with that email already exists.");
    }

    const origin = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    /* `data` lands in raw_user_meta_data, which handle_new_user reads for
       full_name and role. Keeping both here is what makes the profile row
       correct the moment the invite is created. */
    const { data, error } = await admin.auth.admin.inviteUserByEmail(cleanEmail, {
      data: { full_name: cleanName, role },
      redirectTo: `${origin}/auth/callback?next=/set-password`,
    });

    if (error) throw new HttpError(400, error.message);

    return { id: data.user?.id ?? null, email: cleanEmail, role };
  }
}
