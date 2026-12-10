import nodemailer, { type Transporter } from "nodemailer";

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (transporter) return transporter;

  const user = process.env.APP_EMAIL;
  const pass = process.env.APP_PASSWORD;

  if (!user || !pass) {
    throw new Error("APP_EMAIL and APP_PASSWORD are required to send email.");
  }

  /* Gmail SMTP with an app password, the same mailbox Supabase Auth uses.
     STARTTLS on 587; override the host/port for another provider. */
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: false,
    auth: { user, pass },
  });

  return transporter;
}

/** Sends one email. Runs in the worker only: the SMTP credentials are
 *  server-side and must never reach a client bundle. */
export async function sendEmail({
  to,
  subject,
  html,
  text,
}: {
  to: string;
  subject: string;
  html: string;
  text: string;
}) {
  const from = process.env.APP_EMAIL;

  await getTransporter().sendMail({
    from: `"CodePoint Academy" <${from}>`,
    to,
    subject,
    html,
    text,
  });
}
