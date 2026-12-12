import { NextResponse } from "next/server";
import { getSettings } from "@/lib/settings";
import { getDayAvailability } from "@/lib/availability";
import { computeDeposit, expireHolds } from "@/lib/reservations";
import { addDays, isDay, todayParis } from "@/lib/time";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp, sha256 } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * GET /api/availability?date=YYYY-MM-DD&party=4      → créneaux d'une journée
 * GET /api/availability?month=YYYY-MM&party=4        → jours ouverts du mois
 */
export async function GET(req: Request) {
  const ip = await getClientIp();
  if (!(await rateLimit(`avail:${sha256(ip)}`, 240, 300)))
    return NextResponse.json({ error: "Trop de requêtes, patientez un instant." }, { status: 429 });
  const url = new URL(req.url);
  const party = Math.min(500, Math.max(1, Number(url.searchParams.get("party")) || 2));
  const settings = await getSettings();
  await expireHolds();

  const month = url.searchParams.get("month");
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const today = todayParis();
    const last = addDays(today, settings.booking.maxDaysAhead);
    const days: Record<string, { open: boolean; reason?: string }> = {};
    for (let d = `${month}-01`; d.startsWith(month); d = addDays(d, 1)) {
      if (d < today || d > last) {
        days[d] = { open: false };
        continue;
      }
      const a = await getDayAvailability(d, settings, { partySize: party });
      days[d] = { open: a.open, reason: a.open ? undefined : a.closedReason };
    }
    return NextResponse.json({ month, days, maxDate: last, minDate: today });
  }

  const date = url.searchParams.get("date") ?? "";
  if (!isDay(date)) return NextResponse.json({ error: "Date invalide." }, { status: 400 });
  const a = await getDayAvailability(date, settings, { partySize: party });
  return NextResponse.json({
    date,
    open: a.open,
    closedReason: a.closedReason,
    holiday: a.holiday,
    deposit: computeDeposit(settings, party),
    services: a.services.map((s) => ({
      name: s.name,
      closedReason: s.closedReason,
      slots: s.slots.filter((x) => x.available).map((x) => ({ time: x.time, remaining: x.remaining })),
    })),
  });
}
