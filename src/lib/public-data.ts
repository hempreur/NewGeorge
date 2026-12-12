import "server-only";
import { cache } from "react";
import { and, asc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSettings } from "./settings";
import { mediaUrl } from "./media";
import { todayParis } from "./time";

export const getSiteChrome = cache(async () => {
  const settings = await getSettings();
  const now = new Date();
  const banners = await db
    .select()
    .from(schema.banners)
    .where(
      and(
        eq(schema.banners.active, true),
        or(isNull(schema.banners.startsAt), lte(schema.banners.startsAt, now)),
        or(isNull(schema.banners.endsAt), gte(schema.banners.endsAt, now)),
      ),
    )
    .orderBy(asc(schema.banners.id));
  return { settings, logoUrl: mediaUrl(settings.general.logoMediaId), banners };
});

export async function upcomingEvents(limit = 50) {
  return db
    .select()
    .from(schema.events)
    .where(and(eq(schema.events.published, true), gte(schema.events.date, todayParis())))
    .orderBy(asc(schema.events.date), asc(schema.events.startTime))
    .limit(limit);
}
