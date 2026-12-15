# Test results

Last run: **2026-12-14**

## Unit tests (`npm test`)

Jest + ts-jest, service tests only (`services/__tests__/*.test.ts`; integration
suites are excluded).

```
Test Suites: 3 passed, 3 total
Tests:       15 passed, 15 total
Snapshots:   0 total
```

| Suite | Covers |
| --- | --- |
| `auth.services.test.ts` | Invite validation, admin-only check, duplicate email, role metadata + redirect, Auth admin error |
| `notifications.services.test.ts` | Queue handoff in `create`, score/status/received fan-out payloads |
| `timetables.services.test.ts` | `get_window_availability` RPC arguments, normalisation, error propagation |

## Integration tests (`npm run test:integration`)

Jest against the real local Supabase stack (Auth admin API, triggers,
PostgREST + RLS, RPCs). Requires `supabase start` and the keys in `.env.local`;
the suite skips itself when they are missing.

```
Test Suites: 1 passed, 1 total
Tests:       4 passed, 4 total
Time:        10.451 s
```

| Test | Covers |
| --- | --- |
| Profile from Auth user | `handle_new_user` creates the `profiles` row with role and name |
| Payment read/insert | Student can select their own payment; RLS denies their insert |
| Window availability | `get_window_availability` runs for an authenticated student |
| Notification write | `create_notification` inserts a row as the service role |

## Build (`npm run build`)

Next.js 16.2.12 (Turbopack).

```
✓ Compiled successfully
Running TypeScript ... Finished TypeScript
✓ Generating static pages (80/80)
```

All routes built, including `/admin/dashboard/payments`, `/api/admin/payments`,
`/student/dashboard/payments`, and `/api/student/payments`.

## Lint (`npm run lint`)

ESLint passed with no errors.

## Keeping this current

Re-run `npm run lint`, `npm test`, and `npm run build` after changes and update
this page with the latest results (that order is the project's verification
rule).
