import { NextResponse } from "next/server";
import { isSameOrigin, sha256, getClientIp } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";
import { BookingError, cancelByCustomer } from "@/lib/reservations";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  if (!(await rateLimit(`cancel:${sha256(await getClientIp())}`, 10, 3600)))
    return NextResponse.json({ error: "Trop de tentatives." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { token?: string } | null;
  if (!body?.token || body.token.length > 100) return NextResponse.json({ error: "Lien invalide." }, { status: 400 });
  try {
    const res = await cancelByCustomer(body.token);
    return NextResponse.json({ ok: true, ...res });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[cancel]", e);
    return NextResponse.json({ error: "L'annulation a échoué. Contactez le restaurant." }, { status: 500 });
  }
}
