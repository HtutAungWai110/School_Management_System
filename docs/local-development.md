# Local development

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Starts Next.js on `http://localhost:3000` **and** the notification worker |
| `npm run dev:web` | Starts only Next.js |
| `npm run lint` | ESLint |
| `npm test` | Jest, service tests in `services/__tests__` |
| `npm run test:integration` | Jest integration tests against the local Supabase stack |
| `npm run build` | Production build; also the typecheck |
| `npm run start` | Serves the production build |
| `npm run worker:notifications` | Notification worker (BullMQ) |
| `supabase start` / `supabase stop` | Local Supabase stack |
| `supabase status` | Local stack URLs and keys |

The usual verification order after a change is `npm run lint`, `npm test`, then
`npm run build`. The notification worker must be running for notifications to
be delivered; `npm run dev` starts it alongside Next.js, and
`npm run worker:notifications` runs it alone. The app keeps working without it,
but nothing is written to inboxes.

## Local services and ports

| Service | Port | Notes |
| --- | --- | --- |
| Next.js | 3000 | `NEXT_PUBLIC_SITE_URL` |
| Supabase API (Kong) | 54321 | REST, Auth, Storage, MCP |
| Postgres | 54322 | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| Supabase Studio | 54323 | Dashboard |
| Mailpit | 54324 | Catches mail when SMTP is disabled |
| Redis | 6380 | `school-redis` container (`redis:7-alpine`) |

Redis is a local Docker container; `REDIS_URL` points at it. One Redis can be
shared, but a dedicated container avoids clashing with other projects.

## Environment variables (`.env.local`)

Start from the template: `cp .env.example .env.local`.

| Variable | Used by |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Every Supabase client |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Server and browser clients |
| `SUPABASE_SECRET_KEY` | `lib/supabase/admin.client.ts` only (server-side) |
| `NEXT_PUBLIC_SITE_URL` | Auth redirects and links |
| `SUPABASE_AUTH_EXTERNAL_GOOGLE_ID` / `..._SECRET` | Google OAuth (Supabase CLI) |
| `APP_EMAIL` / `APP_PASSWORD` | Gmail SMTP for local auth emails (Supabase CLI) |
| `REDIS_URL` | BullMQ queue and worker |

`.env*` files are gitignored. Never expose the secret key through a
`NEXT_PUBLIC_` variable.

## Local Supabase configuration

`supabase/config.toml` controls the local stack: auth settings, SMTP, email
templates, redirect allow-list, and site URL. Restart the stack
(`supabase stop` then `supabase start`) after editing it.
