import { Queue } from "bullmq";

import { createRedisConnection } from "./redis";

/** Email is its own queue: a slow SMTP send must not hold up an in-app
 *  notification, and the two retry independently. */
export const EMAIL_QUEUE = "emails";
export const PAYMENT_INVOICE_JOB = "payment-invoice";

export type EmailJobData = {
  kind: "payment-invoice";
  paymentId: string;
  studentId: string;
  /** Level title, so the invoice does not re-derive it from the enrolment. */
  levelDescription: string;
  /** Admin reminder: send again even though the invoice is already marked
   *  sent. The sent date is refreshed either way. */
  reminder?: boolean;
};

type QueueGlobal = typeof globalThis & {
  __emailQueue?: Queue<EmailJobData>;
  __emailQueueRedis?: ReturnType<typeof createRedisConnection>;
};

const queueGlobal = globalThis as QueueGlobal;

function getQueue(): Queue<EmailJobData> {
  /* Cached on globalThis for the same reason as the notification queue:
     Next.js hot reloads re-evaluate modules and would leak connections. */
  if (!queueGlobal.__emailQueue) {
    queueGlobal.__emailQueueRedis = createRedisConnection();
    queueGlobal.__emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE, {
      connection: queueGlobal.__emailQueueRedis,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 500,
        removeOnFail: 2000,
      },
    });
  }

  return queueGlobal.__emailQueue;
}

/** Never throws: the payment rows are already committed when this is called, so
 *  a Redis outage must not fail the enrollment. */
export async function enqueueEmail(payload: EmailJobData) {
  try {
    await getQueue().add(payload.kind, payload);
  } catch (error) {
    console.error("[email] enqueue failed:", error);
  }
}
