import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { contactSchema, firstIssue } from "@/lib/validation";
import { getClientIp, isSameOrigin, sha256 } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";
import { checkFormToken } from "@/lib/form-token";
import { getSettings } from "@/lib/settings";
import { renderMail, sendMail } from "@/lib/email";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const ip = await getClientIp();
  if (!(await rateLimit(`contact:${sha256(ip)}`, 5, 3600)))
    return NextResponse.json({ error: "Trop de messages envoyés. Réessayez dans une heure." }, { status: 429 });

  const body = await req.json().catch(() => null);
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });
  const d = parsed.data;
  if (d.website || !checkFormToken("contact", d.token))
    return NextResponse.json({ error: "Le formulaire a expiré. Rechargez la page puis réessayez." }, { status: 400 });

  await db.insert(schema.contactMessages).values({
    name: d.name,
    email: d.email,
    phone: d.phone || null,
    subject: d.subject,
    message: d.message,
  });

  const settings = await getSettings();
  const to = settings.notifications.restaurantEmail || settings.contact.email || process.env.RESTAURANT_NOTIFICATION_EMAIL;
  if (to) {
    const mail = renderMail({
      title: `Nouveau message : ${d.subject}`,
      intro: `${d.name} – ${d.email}${d.phone ? ` – ${d.phone}` : ""}`,
      paragraphs: d.message.split("\n"),
    });
    await sendMail({ to, subject: `[Site] ${d.subject}`, template: "CONTACT", replyTo: d.email, ...mail });
  }
  return NextResponse.json({ ok: true });
}
