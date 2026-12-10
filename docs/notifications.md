# Notifications

## Why a queue

A notification is always a side effect of work that has already been saved
(an assignment reviewed, a score published, an announcement posted). Writing it
inline would let a slow inbox write delay or fail that request, so every
notification is handed to BullMQ and processed in a separate worker.

## Pipeline

```
endpoint / service
  → NotificationsService.<domain method>   (resolve recipients, build message + link)
  → NotificationsService.create            (one recipient)
  → enqueueNotification                    (BullMQ producer)
  → Redis queue "notifications"
  → workers/notification.worker.ts          (consumer, separate process)
  → create_notification RPC                (service key, bypasses RLS)
  → public.notifications
  → Supabase Realtime → NotificationBell
```

- **Producer**: `lib/queue/notification.queue.ts`. The queue is lazy and cached
  on `globalThis` so Next.js hot reloads do not leak Redis connections. Jobs get
  3 attempts with exponential backoff. Enqueue failures are logged and
  swallowed: a notification must never turn a successful request into an error.
- **Consumer**: `workers/notification.worker.ts`, run with
  `npm run worker:notifications`. It has no request context, so it uses the
  service-key client. The same process also consumes the `emails` queue (payment
  invoices over SMTP); see [payments.md](./payments.md).
- **Write path**: `public.create_notification` is `SECURITY DEFINER`; it is the
  only way rows are created (`notifications` has no INSERT policy). It validates
  that a signed-in caller only sends as themselves or as an admin; `service_role`
  has a null `auth.uid()` and bypasses that check, which is why the worker is
  trusted to pass the sender ids resolved by the service.

## Adding a notification

1. Add the type to `NotificationType` in `types/notification.type.ts`.
2. Add a message/link builder in `lib/notification.util.ts`.
3. Add a `NotificationsService` method that resolves recipients and calls
   `NotificationsService.create` per recipient.
4. Call it from the service that performs the action, after the write succeeds.
5. The worker needs no change: it processes any `CreateNotificationPayload`.

## Operations

- Redis: `school-redis` container on port 6380 (`REDIS_URL`).
- Worker: `npm run worker:notifications`; `npm run dev` starts it with the dev
  server. Without a running worker, jobs sit in `bull:notifications:wait` and no
  notification rows (and therefore no Realtime events) are created.
- Jobs are removed on completion (last 1000 kept) and on failure (last 5000
  kept) for inspection.
