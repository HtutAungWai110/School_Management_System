# Conventions

## Files and layers

| Suffix | Holds |
| --- | --- |
| `*.type.ts` | Shared types for rows, payloads, and responses |
| `*.controllers.ts` | HTTP input parsing, status codes, service calls |
| `services.ts` | Supabase queries and domain rules |
| `*.action.ts` | Server actions |
| `*.client.ts` | Client-side Supabase/auth setup |
| `*.component.tsx` | React components |
| `*.hook.ts` | Client hooks |
| `*.test.ts` | Jest tests for services (`services/__tests__`) |
| `*.integration.test.ts` | Jest integration tests against the local Supabase stack |

Components are grouped by domain (`components/batches`, `components/profile`,
`components/notifications`, …); UI primitives live in `components/ui`. The
`@/*` alias points at the project root.

## API routes

- `app/api/**/route.ts` exports the HTTP verbs and delegates to a controller.
- Controllers validate ids with `lib/api.util.ts` (`readIdParam`,
  `readUuidParam`, `readPathUuid`, `readMonthParam`) and return
  `NextResponse.json`.
- Errors are thrown as `HttpError(status, message)` and converted by
  `handleError` (`lib/errors/error.handler.ts`).
- The caller is taken from the session, never from the request body.
- Authorization is a service concern: check the caller's `profiles.role` in the
  service (RLS is the second line of defence, not the only one).

## Validation

`lib/validation/text.validation.ts` provides `sanitizeText`, `isSafeEmail`,
`isSafeName`, and `isSafePassword`. Every user-supplied string that reaches a
query or an Auth admin call goes through it.

## UI

- Tailwind v4, CSS-first config in `app/globals.css`; there is no
  `tailwind.config`.
- Design tokens are Material 3 names (`--color-primary*`, `--color-surface*`,
  `--color-on-surface*`, `--color-outline*`) derived from `--c-*` primitives.
  Use the token classes, not raw hex values.
- Dark mode is class-based (`@custom-variant dark`).
- Fonts: Plus Jakarta Sans (`font-sans`), JetBrains Mono (`font-mono`) for module
  codes and figures.
- Server components fetch; client components handle interaction. Keep
  request-scoped data out of shared caches (`cache: "no-store"` where the result
  depends on the user's cookies).
- Format level money through `lib/fee.util.ts` (`formatMmk` for tuition,
  `formatGbp` for exam fees, `formatDurationMonths` for duration) instead of
  repeating `Intl` setup in components.

## Documentation

`docs/` is living documentation. Update the affected page in the same task as
the code change; a stale doc is a bug.
