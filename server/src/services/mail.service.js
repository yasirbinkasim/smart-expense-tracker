import nodemailer from "nodemailer";

let transporter = null;

function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function send({ to, subject, text, html }) {
  const t = getTransporter();
  if (!t) {
    if (process.env.NODE_ENV === "production") throw new Error("SMTP is not configured");
    // Development fallback. The body contains the reset link, so it is never logged in production.
    console.log(`\n[mail:dev] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return { mocked: true };
  }
  return t.sendMail({ from: process.env.MAIL_FROM, to, subject, text, html });
}

export function sendPasswordReset({ to, name, url }) {
  const safeName = escapeHtml(name);
  return send({
    to,
    subject: "Reset your Expense Hub password",
    text: `Hi ${name},\n\nUse this link to reset your password. It expires in 15 minutes and works once:\n${url}\n\nIf you didn't request this, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;background:#1a102f;color:#fff;padding:32px">
      <h2 style="color:#00f2fe;margin-top:0">Reset your password</h2>
      <p>Hi ${safeName}, use the button below to choose a new password. The link expires in 15 minutes and works once.</p>
      <p><a href="${escapeHtml(url)}" style="background:#00f2fe;color:#1a102f;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Reset password</a></p>
      <p style="color:#aaa;font-size:12px">If you didn't request this, you can ignore this email.</p>
    </div>`,
  });
}
