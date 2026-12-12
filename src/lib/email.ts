import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { db, schema } from "@/db";
import { escapeHtml } from "./html";

let transport: Transporter | null = null;

export function emailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM);
}

function getTransport(): Transporter {
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });
  return transport;
}

export type MailBlock = { label: string; value: string };

/** Gabarit HTML sobre, noir et or, compatible clients mail. */
export function renderMail(opts: {
  title: string;
  intro: string;
  blocks?: MailBlock[];
  paragraphs?: string[];
  button?: { label: string; url: string };
}): { html: string; text: string } {
  const rows = (opts.blocks ?? [])
    .map(
      (b) =>
        `<tr><td style="padding:6px 0;color:#8f8a80;font-size:14px;width:160px">${escapeHtml(b.label)}</td><td style="padding:6px 0;color:#f2ede3;font-size:15px">${escapeHtml(b.value)}</td></tr>`,
    )
    .join("");
  const paras = (opts.paragraphs ?? [])
    .map((p) => `<p style="margin:0 0 14px;color:#d8d2c6;font-size:15px;line-height:1.6">${escapeHtml(p)}</p>`)
    .join("");
  const btn = opts.button
    ? `<p style="margin:26px 0"><a href="${escapeHtml(opts.button.url)}" style="display:inline-block;border:1px solid #c9a24a;color:#e6c977;text-decoration:none;padding:12px 26px;font-size:15px">${escapeHtml(opts.button.label)}</a></p>`
    : "";
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#000;padding:32px 16px;font-family:Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#141416;border:1px solid #3a3220">
<tr><td style="padding:28px 32px;border-bottom:1px solid #3a3220;text-align:center;font-family:Georgia,serif;font-size:24px;letter-spacing:4px;color:#e6c977">NEW GEORGE'S</td></tr>
<tr><td style="padding:28px 32px">
<h1 style="margin:0 0 14px;font-family:Georgia,serif;font-weight:normal;font-size:24px;color:#f2ede3">${escapeHtml(opts.title)}</h1>
<p style="margin:0 0 20px;color:#d8d2c6;font-size:15px;line-height:1.6">${escapeHtml(opts.intro)}</p>
${rows ? `<table role="presentation" width="100%" style="margin:0 0 20px;border-top:1px solid #2a2a2d;border-bottom:1px solid #2a2a2d">${rows}</table>` : ""}
${paras}${btn}
</td></tr></table></body></html>`;
  const text = [
    opts.title,
    "",
    opts.intro,
    "",
    ...(opts.blocks ?? []).map((b) => `${b.label} : ${b.value}`),
    "",
    ...(opts.paragraphs ?? []),
    opts.button ? `${opts.button.label} : ${opts.button.url}` : "",
  ].join("\n");
  return { html, text };
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  template: string;
  html: string;
  text: string;
  replyTo?: string;
  reservationId?: number;
}) {
  if (!opts.to) return;
  if (!emailConfigured()) {
    await db.insert(schema.emailLog).values({
      to: opts.to,
      subject: opts.subject,
      template: opts.template,
      status: "SKIPPED",
      error: "SMTP non configuré",
      reservationId: opts.reservationId ?? null,
    });
    console.warn(`[email] SMTP non configuré : « ${opts.subject} » non envoyé à ${opts.to}`);
    return;
  }
  try {
    await getTransport().sendMail({
      from: process.env.MAIL_FROM,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      replyTo: opts.replyTo,
    });
    await db.insert(schema.emailLog).values({
      to: opts.to,
      subject: opts.subject,
      template: opts.template,
      status: "SENT",
      reservationId: opts.reservationId ?? null,
    });
  } catch (e) {
    console.error("[email] échec", e);
    await db.insert(schema.emailLog).values({
      to: opts.to,
      subject: opts.subject,
      template: opts.template,
      status: "FAILED",
      error: String((e as Error).message ?? e).slice(0, 500),
      reservationId: opts.reservationId ?? null,
    });
  }
}
