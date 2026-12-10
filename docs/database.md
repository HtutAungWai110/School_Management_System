# Database

## Migrations

- Schema changes are SQL migration files in `supabase/migrations/`, named
  `<timestamp>_<description>.sql`.
- Apply a migration to the local database with the Supabase MCP
  `apply_migration` tool (or `supabase db push` for the linked project), then
  write the same SQL to a migration file so the repository matches the database.
- Never edit an already-applied migration; add a new one.
- Policies, enums, functions, and triggers are part of the schema and belong in
  migrations like tables are.

## Domain tables

`profiles` mirrors `auth.users.id` and carries `role`. Around it:

- Courses: `levels`, `modules`, `modules_level`. A level also carries
  `tuition_fees` (MMK), `exam_fees` (GBP), and `duration` (months); all three are
  nullable, because an unset fee is not the same as a free one.
- Learning: `student_enrollments`, `batches`, `batch_level`,
  `batch_assignments`, `classes`, `timetables`, `teacher_modules`
- Delivery: `attendances`, `student_attendances`, `assignments`,
  `student_assignments`, `score_board`
- Messaging: `notifications`, `batch_announcements` and its comments/likes,
  `event_announcements` and registrations
- Payments: `payments` (a student's plan in instalments: `payment_plan_type`
  of `100%`, `30/30/45`, or `monthly`, an amount, `paid`/`unpaid` status, and a
  `pay_date`) and `payment_histories` (each recorded payment against an
  instalment, with `payment_method` `cash`/`banking`, an optional transaction
  screenshot path, and an optional `additional_note`). Students read their own
  rows; admins manage all of them. See [payments.md](./payments.md).

`AGENTS.md` keeps the authoritative column-level summary of the core tables.

## Enums

`user_role`, `enrollment_status`, `complete_status`, `attendance_status`,
`credit_status`, `assignment_status`, `payment_plan_type`, `payment_status`,
`payment_method` (and the notification `type` is plain text, not an enum).

## RLS

Every exposed table has RLS enabled. Two patterns matter:

- Role and ownership predicates (`to authenticated using (...)`) rather than
  `auth.role()`.
- Privileged writes go through `SECURITY DEFINER` functions instead of an
  INSERT policy. `create_notification` is the example: the caller passes the
  recipient, sender, type, and data, and the function validates the sender.
  `handle_new_user` creates the profile row after an Auth invite.
- Cross-owner reads that RLS would otherwise hide also go through
  `SECURITY DEFINER` functions, after an `auth.uid()` check. For example,
  `get_window_availability` answers the timetable wizard's room-occupancy
  question for teachers, who can otherwise only see their own sessions.

Derived values are kept in the database: `score_board.credit` is a generated
column from `score`, so clients only write the number.

## Local vs remote

The MCP Supabase tools point at whichever project the session is connected to
(local `127.0.0.1:54321` during development). State the target before running
destructive SQL, and remember that local changes do not propagate to the hosted
project by themselves.
