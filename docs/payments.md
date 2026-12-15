# Payments

## Tables

- **`payments`** — one row per instalment of a student's plan: `payment_plan`,
  `amount numeric(12,2)` (MMK, like tuition), `status` (`paid`/`unpaid`),
  `pay_date date`, `invoice_sent boolean`, `invoice_sent_date timestamptz`,
  `created_at`.
- **`payment_histories`** — one row per actual payment recorded against an
  instalment: `payment_id`, `amount`, `payment_method` (`cash`/`banking`),
  `transaction_screenshot` (storage path), `additional_note`, `created_at`.

RLS: an admin can manage every row; a student can only select their own.

## Plans

| Plan | Rows | Total | Split |
| --- | --- | --- | --- |
| `100%` | 1 | tuition | tuition once |
| `30/30/45` | 3 | tuition × 1.05 | 30%, 30%, 45% of tuition (the 5% increase is the split) |
| `monthly` | 12 | tuition × 1.1 | 12 equal rows |

The last row absorbs rounding, so the rows always sum to the total exactly.

## Due dates

All dates are month-ends:

- `100%`: this month-end.
- `30/30/45`: this month-end, then +3 and +6 months.
- `monthly`: 12 consecutive month-ends.

**10-day exception**: when this month's end is 10 days away or less, the first
row moves to the 1st of next month. The monthly plan still has 12 rows (the
1st, then 11 month-ends); the later `30/30/45` rows keep their quarter
month-ends.

`lib/payment.util.ts` (`buildPaymentSchedule`) is the single source for both the
server and the enroll panel preview.

## Enrollment flow

1. A student opens a level on the levels page and picks modules plus a payment
   plan in `EnrollCoursePanel`. Clicking Enroll opens a full-screen review with
   the picked modules, total duration, plan total, and the terms; confirming
   there posts the request.
2. The panel posts `{ plan, modules: [{ module_id, level_id }] }` to
   `POST /api/student/enrollments`.
3. `StudentsService.createEnrollment` validates the module combination, reads
   the level's `tuition_fees`, builds the schedule, inserts the `payments` rows,
   and only then creates the `student_enrollments` rows.
4. If every enrollment fails, the just-created payment rows are deleted again.

The plan rows are written with the admin Supabase client: students have no
INSERT policy on `payments`, and the amounts are derived from the level's fee
rather than from anything the client sent. A level without a tuition fee cannot
be enrolled; the panel disables the button and the API rejects the request.

## Invoice email

When a plan is created and at least one module enrolled, the first instalment
is billed immediately:

1. An `emails` job (`payment-invoice`) is enqueued and an in-app notification
   is created linking to `/student/dashboard/payments?payment_id=<id>`.
2. The worker consumes the job, loads the instalment and the student's profile,
   renders the invoice (`lib/payment-invoice.util.ts`), and sends it over SMTP
   (nodemailer, `APP_EMAIL`/`APP_PASSWORD`).
3. On success it sets `invoice_sent = true` and `invoice_sent_date`. The flag is
   the idempotency marker: a retried job does not bill twice.

Postgres cannot send email by itself, so the "email function" lives in the
worker rather than as a database function. The student payments page lists every
instalment with its recorded payments and highlights the linked one.

## Transaction receipts

- Private bucket `payment_receipts` (5MB, PNG/JPEG/WebP). Objects live at
  `<student_id>/<payment_id>/<file>`; storage RLS lets a student write and read
  only their own folder, and admins read every receipt.
- An unpaid instalment has **Send transaction**: the image uploads with the
  browser client, then `POST /api/student/payments/[id]/transactions` receives
  the object path, method, and note. The service checks the payment belongs to
  the caller and the path sits under their folder, writes the
  `payment_histories` row with the admin key (the amount comes from the payment
  row), and notifies the admins.
- Receipt thumbnails in both payment histories load through
  `/api/payments/receipt?path=…`, which redirects to a 60-second signed URL
  created under the caller's own RLS.

## Admin actions

Each row on `/admin/dashboard/payments` expands to its payment history and
actions:

- **Mark paid** / **Mark unpaid** — rendered from the current status.
- **Send reminder** — re-enqueues the invoice email with `reminder: true`, so
  the worker sends it even when `invoice_sent` is already true (the sent date is
  refreshed).

## Admin tracking

`/admin/dashboard/payments` (`GET /api/admin/payments`) lists every instalment
with All / Paid / Unpaid tags, a due-date month combobox, student search, and
pagination. The filters live in the URL so the view is bookmarkable. The tags
are a client component (`components/search/status-tabs.component.tsx`) because
the page itself is a server component, and server components cannot carry event
handlers.

Both due-month comboboxes default to **this month** when the URL has no
`month` parameter. Choosing **All months** writes `month=all`, which is what
distinguishes "no filter" from the default; `resolveMonthFilter`
(`lib/month-options.util.ts`) is shared by both pages.

`/admin/dashboard/payments` also accepts `payment_id`, which narrows the list to
one instalment and auto-expands its row. A transaction-submitted notification
links there with `payment_id=<id>&month=all`, so the default month cannot hide
the payment it is about.

The student's own page (`/student/dashboard/payments`, `GET
/api/student/payments`) has the same All / Paid / Unpaid tags and due-month
filter over their rows. Its outstanding-balance card always sums every unpaid
instalment, so filtering never changes the balance. A `payment_id` query
parameter scrolls to and highlights one instalment without filtering the list.

## Enrollment rules

`StudentsService.createEnrollment` refuses a new enrollment when the student:

- already has an `unassigned` module enrollment (waiting for admin approval),
- has any enrolled module without a score yet: all enrolled modules must be
  scored before a new course can be started (batch status is not consulted),
- already has an enrollment at a **higher level**. The level number is parsed
  from the `Level N` in the level description; equal or higher is allowed, and
  an unparseable description never blocks.
