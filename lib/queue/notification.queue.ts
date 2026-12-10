import { Queue } from "bullmq";

import { createRedisConnection } from "./redis";
import type { CreateNotificationPayload } from "@/types/notification.type";

export { REDIS_URL, createRedisConnection } from "./redis";

/** One queue for every notification write in the app. */
export const NOTIFICATION_QUEUE = "notifications";
export const NOTIFICATION_JOB = "create-notification";

export type NotificationJobData = CreateNotificationPayload;

type QueueGlobal = typeof globalThis & {
  __notificationQueue?: Queue<NotificationJobData>;
  __notificationQueueRedis?: ReturnType<typeof createRedisConnection>;
};

const queueGlobal = globalThis as QueueGlobal;

function getQueue(): Queue<NotificationJobData> {
  /* Cached on globalThis because Next.js re-evaluates modules on every hot
     reload, and a new Queue per reload would leak Redis connections. */
  if (!queueGlobal.__notificationQueue) {
    queueGlobal.__notificationQueueRedis = createRedisConnection();
    queueGlobal.__notificationQueue = new Queue<NotificationJobData>(NOTIFICATION_QUEUE, {
      connection: queueGlobal.__notificationQueueRedis,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 1000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    });
  }

  return queueGlobal.__notificationQueue;
}

/**
 * Hands one notification to the queue.
 *
 * Never throws: a notification is always a side effect of work that has
 * already been saved, so a Redis outage must not turn a successful request into
 * an error. The failure is logged for whoever is watching.
 */
export async function enqueueNotification(payload: NotificationJobData) {
  try {
    await getQueue().add(NOTIFICATION_JOB, payload);
  } catch (error) {
    console.error("[notifications] enqueue failed:", error);
  }
}
