# CodePoint Academy

A school management system for CodePoint Academy, built as a Next.js app on
Supabase. It has three portals behind one login:

- **Admin** (`/admin`) manages the institution.
- **Teacher** (`/teacher`) runs classes and grades work.
- **Student** (`/student`) follows courses, attendance, assignments and payments.

Deeper documentation lives in [`docs/`](./docs/README.md); this file is the map.

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict)
- Tailwind CSS v4 + shadcn/ui (`base-nova`, built on `@base-ui/react`)
- Supabase: Postgres, Auth, Storage, Realtime (`@supabase/ssr`)
- BullMQ + Redis for background jobs
- Zustand, react-hook-form, motion, next-themes, nodemailer

## Features

### Admin

- Overview with student/teacher counts and monthly attendance
- Student and teacher directories; invite new accounts by email
- Modules, levels (with tuition/exam fees and duration), classes
- Enrollment approvals and batch management, including timetables and attendance
- Payment tracking: every instalment, with status, due-month and payment-id
  filters; expand a row to review receipts, mark paid/unpaid, or resend an invoice
- Assignments, announcements and a school-wide settings/profile page

### Teacher

- Personal timetable and class history; open a session and take attendance
- Module list with score entry per student
- Batch pages with rosters, assignments, attendance and score boards
- Assignment review: accept or turn down submissions and give module scores
- Announcements, registered events, settings

### Student

- Level catalogue with fees and duration; enrol in a level and choose a
  payment plan
- Timetable, batches, enrollments (with scores), attendance
- Assignments (turn in, withdraw, see review status)
- Payments page: plan instalments, invoice history, receipt upload
- Registered events, announcements, settings

## Architecture at a glance

```
app/          App Router: role route groups + API routes
components/   UI by domain (admin, students, teachers, payments, …)
controllers/  HTTP input parsing per domain
services/     Supabase queries and domain rules
types/        shared row and payload types
lib/          Supabase clients, queue, email, validation, formatting
workers/      BullMQ consumer (notifications + invoice emails)
supabase/     local config, migrations, auth email templates
docs/         living documentation
```

- Pages are server components that fetch through `serverFetch` (cookies
  forwarded) into the app's own REST API.
- API routes delegate to controllers, which call services; services talk to
  Supabase and enforce authorization.
- `proxy.ts` refreshes the session and gates the role areas.
- Every table is protected by RLS; privileged reads/writes go through
  `SECURITY DEFINER` functions or the server-only service key.
- Notifications and invoice emails are queued and written by the worker.

See [docs/architecture.md](./docs/architecture.md) for the request flow and
[docs/database.md](./docs/database.md) for the schema and RLS patterns.

## Getting started

### Prerequisites

- Node.js 20+
- Docker (for Supabase and Redis)
- Supabase CLI
- A local Redis container (see below)

### 1. Install

```bash
npm install
```

### 2. Environment

```bash
cp .env.example .env.local
```

Fill it in. `supabase start` prints the local URL and keys; the service key is
the `SECRET_KEY` it prints. `APP_EMAIL`/`APP_PASSWORD` are a Gmail address and
app password used for auth and invoice mail.

### 3. Start the local services

```bash
supabase start
docker run -d --name school-redis --restart unless-stopped -p 6380:6379 redis:7-alpine
```

Local ports: app 3000, Supabase API 54321, Postgres 54322, Studio 54323,
Mailpit 54324, Redis 6380.

### 4. Run

```bash
npm run dev
```

`dev` starts Next.js and the background worker together. Open
<http://localhost:3000>.

Accounts are invite-only: sign in as an admin and use **Add Student** or
**Add Teacher** on the directory pages. The invitation email sets the password.

## Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | Next.js + notification/email worker |
| `npm run dev:web` | Next.js only |
| `npm run build` | Production build (also the typecheck) |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm test` | Jest unit tests (services) |
| `npm run test:integration` | Jest against the local Supabase stack |
| `npm run worker:notifications` | Worker alone |

Verification order: `lint` → `test` → `build`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser/server client key |
| `SUPABASE_SECRET_KEY` | Server-only service key (invites, worker) |
| `NEXT_PUBLIC_SITE_URL` | Origin for auth emails and links |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_ID` / `_SECRET` | Google OAuth for local Supabase |
| `APP_EMAIL` / `APP_PASSWORD` | Gmail SMTP for auth and invoice email |
| `REDIS_URL` | BullMQ connection |

`.env*` files are gitignored; `.env.example` is the template.

## Database

Migrations are SQL files in `supabase/migrations/`, applied to the local
database and kept in sync with the repository. Core tables include `profiles`,
`levels`, `modules`, `modules_level`, `student_enrollments`, `batches`,
`batch_level`, `batch_assignments`, `classes`, `timetables`, `attendances`,
`student_attendances`, `assignments`, `student_assignments`, `score_board`,
`notifications`, `payments` and `payment_histories`.

```bash
supabase migration new <name>   # add a migration
supabase db push                # apply to the linked project
```

## Testing

- Unit: Jest + ts-jest over services (`services/__tests__/*.test.ts`).
- Integration: real local Supabase (`npm run test:integration`) covering the
  Auth trigger, RLS, and RPCs; it skips itself when the keys are missing.

Latest results are recorded in [docs/test.md](./docs/test.md).

## Deployment

Build with `npm run build` and serve with `npm run start`. The worker is a
separate long-lived process (`npm run worker:notifications`) and needs Redis;
notifications and invoice emails are not delivered without it.

## Documentation

Start at [`docs/README.md`](./docs/README.md):

- [architecture.md](./docs/architecture.md) — stack, route groups, request flow
- [local-development.md](./docs/local-development.md) — commands, ports, env
- [auth.md](./docs/auth.md) — invite-only accounts, roles, email templates
- [notifications.md](./docs/notifications.md) — BullMQ pipeline
- [payments.md](./docs/payments.md) — plans, due dates, invoices, receipts
- [attendance.md](./docs/attendance.md) — attendance flow and PDF exports
- [database.md](./docs/database.md) — migrations, schema, RLS
- [conventions.md](./docs/conventions.md) — file naming, API and UI patterns
- [test.md](./docs/test.md) — latest lint/test/build results

Changes that affect behaviour, structure, configuration or conventions must
update the matching page under `docs/` in the same change.
