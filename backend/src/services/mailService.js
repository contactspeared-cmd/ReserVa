import nodemailer from 'nodemailer';

let transporter = null;

export function isMailConfigured() {
  return Boolean(process.env.SMTP_HOST);
}

function getTransporter() {
  if (!isMailConfigured()) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

/**
 * Sends an email. Without SMTP settings the message is logged in development
 * (so password-reset links can still be tested) and skipped in production.
 * Never throws: callers must not reveal delivery failures to the requester.
 */
export async function sendMail({ to, subject, text, html }) {
  const t = getTransporter();
  if (!t) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Mail:dev] To: ${to}\nSubject: ${subject}\n${text}\n`);
    } else {
      console.warn('[Mail] SMTP is not configured; email to', to, 'was not sent.');
    }
    return { delivered: false };
  }
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html,
    });
    return { delivered: true };
  } catch (err) {
    console.error('[Mail] Failed to send email:', err.message);
    return { delivered: false };
  }
}
