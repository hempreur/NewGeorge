import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isSetupDone } from "@/lib/auth";
import { SetupForm } from "./SetupForm";

export const metadata = { title: "Première configuration" };

export default async function SetupPage() {
  const flag = await db.select().from(schema.settings).where(eq(schema.settings.key, "internal:setupCompletedAt"));
  if (flag.length || (await isSetupDone())) redirect("/administration/connexion");
  return <SetupForm needsToken={Boolean(process.env.SETUP_TOKEN)} />;
}
