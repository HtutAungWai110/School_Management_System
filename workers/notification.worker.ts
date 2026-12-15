import type { EmailJobData } from "../lib/queue/email.queue";
import type { NotificationJobData } from "../lib/queue/notification.queue";

/**
 * Background worker.
 *
 * Runs as its own process (`npm run worker:notifications`) because BullMQ
 * workers are long-lived and must not be created inside a request handler.
 * Producers only enqueue; this process consumes two queues:
 *
 * - `notifications`: writes in-app inbox rows.
 * - `emails`: renders and sends email (payment invoices) over SMTP.
 *
 * Both run with the service key, since there is no signed-in user here.
 */

/* Node 24 can load a dotenv file itself; the app's variables live in
   .env.local, which Next.js reads but a bare Node process does not. This runs
   before the dynamic imports below because the queue module reads REDIS_URL at
   module scope. */
const maybeLoadEnv = (process as NodeJS.Process & { loadEnvFile?: (path?: string) => void })
  .loadEnvFile;
try {
  maybeLoadEnv?.(".env.local");
} catch {
  // No .env.local (e.g. CI): rely on the real environment.
}

async function main() {
  const [
    { Worker },
    { createAdminClient },
    { NOTIFICATION_QUEUE, createRedisConnection },
    { EMAIL_QUEUE },
    { sendEmail },
    { buildPaymentInvoiceEmail },
  ] = await Promise.all([
    import("bullmq"),
    import("../lib/supabase/admin.client"),
    import("../lib/queue/notification.queue"),
    import("../lib/queue/email.queue"),
    import("../lib/email/mailer"),
    import("../lib/payment-invoice.util"),
  ]);

  async function createNotification(job: { data: NotificationJobData }) {
    const { data, senderIds, recipientId, type } = job.data;
    const admin = createAdminClient();

    const { error } = await admin.rpc("create_notification", {
      p_recipient_id: recipientId,
      p_type: type,
      p_data: data,
      p_sender_ids: senderIds.length > 0 ? senderIds : [],
    });

    if (error) throw new Error(error.message);
  }

  async function sendPaymentInvoice(job: { data: EmailJobData }) {
    const { levelDescription, paymentId, studentId } = job.data;
    const admin = createAdminClient();

    const { data: payment, error } = await admin
      .from("payments")
      .select("id, amount, pay_date, payment_plan, invoice_sent")
      .eq("id", paymentId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!payment) throw new Error(`Payment ${paymentId} not found.`);

    /* A retried job must not bill twice: the flag is the idempotency marker.
       An admin reminder is the one exception. */
    if (payment.invoice_sent && !job.data.reminder) return;
    if (!payment.pay_date) throw new Error(`Payment ${paymentId} has no due date.`);

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("full_name, email")
      .eq("id", studentId)
      .maybeSingle();

    if (profileError) throw new Error(profileError.message);
    if (!profile?.email) throw new Error("The student has no email address.");

    const mail = buildPaymentInvoiceEmail({
      studentName: profile.full_name,
      levelDescription,
      paymentPlan: payment.payment_plan,
      amount: Number(payment.amount),
      payDate: payment.pay_date,
      paymentId: payment.id,
      siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    });

    await sendEmail({ to: profile.email, ...mail });

    const { error: updateError } = await admin
      .from("payments")
      .update({ invoice_sent: true, invoice_sent_date: new Date().toISOString() })
      .eq("id", payment.id);

    if (updateError) throw new Error(updateError.message);
  }

  /* One connection per worker: each Worker issues blocking commands and must
     not share a connection with another. */
  const notificationConnection = createRedisConnection({ forWorker: true });
  const emailConnection = createRedisConnection({ forWorker: true });

  const worker = new Worker<NotificationJobData>(NOTIFICATION_QUEUE, createNotification, {
    connection: notificationConnection,
    concurrency: 5,
  });

  const emailWorker = new Worker<EmailJobData>(EMAIL_QUEUE, sendPaymentInvoice, {
    connection: emailConnection,
    concurrency: 2,
  });

  worker.on("completed", (job) => {
    console.log(`[notifications] job ${job.id} completed`);
  });

  worker.on("failed", (job, error) => {
    console.error(`[notifications] job ${job?.id ?? "?"} failed:`, error.message);
  });

  worker.on("error", (error) => {
    console.error("[notifications] worker error:", error.message);
  });

  emailWorker.on("completed", (job) => {
    console.log(`[email] job ${job.id} completed`);
  });

  emailWorker.on("failed", (job, error) => {
    console.error(`[email] job ${job?.id ?? "?"} failed:`, error.message);
  });

  emailWorker.on("error", (error) => {
    console.error("[email] worker error:", error.message);
  });

  async function shutdown(signal: string) {
    console.log(`[worker] ${signal} received, closing workers…`);
    await Promise.all([worker.close(), emailWorker.close()]);
    await Promise.all([notificationConnection.quit(), emailConnection.quit()]);
    process.exit(0);
  }

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  console.log(`[worker] listening on "${NOTIFICATION_QUEUE}" and "${EMAIL_QUEUE}"`);
}

void main();
