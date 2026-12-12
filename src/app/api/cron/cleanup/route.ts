import { NextResponse } from "next/server";
import { runMaintenance } from "@/lib/maintenance";
import { safeEqual } from "@/lib/security";

/** À appeler toutes les 5 minutes (cron de l'hébergeur) avec l'en-tête Authorization: Bearer CRON_SECRET. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  return NextResponse.json(await runMaintenance());
}
