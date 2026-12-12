/**
 * Données initiales minimales (idempotent) :
 * - services de réservation par défaut (à ajuster dans Administration › Capacités) ;
 * - catégories de la carte demandées.
 * Aucun plat, prix ni avis n'est inventé.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  });
  const db = drizzle(pool, { schema });

  const existingServices = await db.select().from(schema.services).limit(1);
  if (existingServices.length === 0) {
    const rows: (typeof schema.services.$inferInsert)[] = [];
    for (const day of [2, 3, 4, 5, 6, 0]) {
      rows.push({ name: "Midi", dayOfWeek: day, firstSeating: "12:00", lastSeating: "13:30", slotMinutes: 30, capacity: 80 });
      rows.push({ name: "Soir", dayOfWeek: day, firstSeating: "19:00", lastSeating: "21:30", slotMinutes: 30, capacity: 80 });
    }
    await db.insert(schema.services).values(rows);
    console.log("Services par défaut créés (mardi → dimanche, midi et soir, 80 couverts).");
  }

  const existingCats = await db.select().from(schema.menuCategories).limit(1);
  if (existingCats.length === 0) {
    const cats = ["Entrées", "Plats portugais", "Spécialités de la maison", "Viandes", "Poissons", "Accompagnements", "Desserts", "Boissons"];
    await db.insert(schema.menuCategories).values(cats.map((name, i) => ({ name, sort: i * 10 })));
    console.log("Catégories de la carte créées.");
  }
  await pool.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
