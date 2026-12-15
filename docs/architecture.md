# Architecture

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict)
- Tailwind CSS v4 + shadcn/ui (`base-nova`, built on `@base-ui/react`)
- Supabase (`@supabase/ssr`) for Postgres, Auth, Storage, and Realtime
- Zustand, react-hook-form, motion, next-themes
- BullMQ + Redis for background jobs

## Route groups and roles

`app/` is organised by role, and the URL prefix matches the group:

| Group | URLs | Role |
| --- | --- | --- |
| `app/(admin)` | `/admin/**` | admin |
| `app/(teacher)` | `/teacher/**` | teacher |
| `app/(student)` | `/student/**` | student |

Public pages live outside the groups: `/` (landing page for signed-out
visitors), `/login`, `/set-password`, `/auth/link-expired`, and
`/auth/callback`.

`proxy.ts` (exported as `proxy`, not `middleware`) refreshes the Supabase
session, redirects unauthenticated users away from role areas, and sends a
signed-in user to the wrong role area back to their own home.

## Request flow

A typical feature moves through these layers:

1. **Page** (`app/**/page.tsx`, a server component) reads data with
   `serverFetch`, which forwards the request cookies to the app's own API.
2. **API route** (`app/api/**/route.ts`) delegates to a controller.
3. **Controller** (`controllers/**/*.controllers.ts`) parses and validates
   request input (see `lib/api.util.ts`), then calls a service.
4. **Service** (`services/**/services.ts`) does the Supabase queries and the
   domain rules; the caller's identity always comes from the session.
5. **Types** (`types/*.type.ts`) describe the rows and payloads each layer
   hands to the next.

Client components call the REST routes directly with `fetch` when an action
needs to happen without a navigation.

## Supabase clients

| Module | Use |
| --- | --- |
| `lib/supabase/server.client.ts` | Server components, controllers, services; reads/writes cookies so RLS sees the signed-in user |
| `lib/supabase/browser.client.ts` | Client components (auth, realtime) |
| `lib/supabase/admin.client.ts` | Service-key calls: auth admin (inviting users) and the notification worker. Never import it into client code |

## Background work

Notifications are written by a BullMQ worker, not by the request. Producers
only enqueue; see [notifications.md](./notifications.md).
