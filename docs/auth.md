# Auth and accounts

## Invite-only

Public sign-ups are disabled in Supabase (`auth.enable_signup = false` in
`supabase/config.toml`), and the app has no sign-up form or `signUp` action.
Accounts are created only by an administrator:

1. An admin opens **Add Teacher** or **Add Student** on
   `/admin/dashboard/teachers` or `/admin/dashboard/students`.
2. The dialog posts to `POST /api/teachers` or `POST /api/students`.
3. `AuthService.inviteUser` (`services/auth/services.ts`) checks the caller is an
   admin, rejects duplicate emails, then calls
   `supabase.auth.admin.inviteUserByEmail` with `full_name` and `role` metadata.
4. Supabase Auth creates the `auth.users` row and sends the invitation email.
   The `handle_new_user` trigger copies the metadata into `profiles`.
5. The invitee follows the email link, sets a password on `/set-password`, and
   signs in.

The admin client uses `SUPABASE_SECRET_KEY`; it is server-only.

## Roles

`profiles.role` is the `user_role` enum (`student`, `teacher`, `admin`, default
`student`). It drives the route groups and what each area can do. An admin
invites both teachers and students; the role is carried in the invite metadata.

Google OAuth is still available on the login page for existing accounts, but it
cannot create new users while sign-ups are disabled.

## Email templates

Templates live in `supabase/templates/` and are wired in
`supabase/config.toml`:

| Template | File | Purpose |
| --- | --- | --- |
| Invite | `invite.html` | Sent when an account is created |
| Recovery | `recovery.html` | Sent by "Forgot?" on the login page and from `/auth/link-expired` |

Both link to the app rather than GoTrue's `/verify` endpoint:

```
{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite|recovery&next=/set-password
```

`app/auth/callback/route.ts` exchanges the token hash with `verifyOtp`, which
sets the session cookies, then redirects to `/set-password`. This is the only
flow that works for a link opened in a browser that did not start the request
(there is no PKCE verifier there).

`confirmation` emails are not used: `enable_confirmations` is off and there is
no sign-up.

## SMTP

Local auth mail goes through Gmail using `APP_EMAIL` and `APP_PASSWORD` from
`.env.local` (an app password, not the account password). Mailpit stays
available on port 54324 for app-generated mail. A hosted project needs its own
SMTP configuration in the Supabase dashboard.

## Password recovery

`resetPasswordForEmail` is called from the login form's recovery mode and from
`/auth/link-expired`, always with
`redirectTo=<origin>/auth/callback?next=/set-password`. The recovery template
completes the loop.
