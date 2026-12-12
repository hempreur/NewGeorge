// Données initiales minimales (idempotent) : services de réservation par défaut
// et catégories de la carte. Aucun plat, prix ni avis n'est inventé.
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
});
const { rows: s } = await pool.query("SELECT 1 FROM services LIMIT 1");
if (s.length === 0) {
  for (const day of [2, 3, 4, 5, 6, 0]) {
    await pool.query(
      "INSERT INTO services(name, day_of_week, first_seating, last_seating, slot_minutes, capacity) VALUES ('Midi',$1,'12:00','13:30',30,80), ('Soir',$1,'19:00','21:30',30,80)",
      [day],
    );
  }
  console.log("Services par défaut créés (mardi → dimanche, midi et soir, 80 couverts) : à ajuster dans l'administration.");
}
const { rows: c } = await pool.query("SELECT 1 FROM menu_categories LIMIT 1");
if (c.length === 0) {
  const cats = ["Entrées", "Plats portugais", "Spécialités de la maison", "Viandes", "Poissons", "Accompagnements", "Desserts", "Boissons"];
  for (const [i, name] of cats.entries()) await pool.query("INSERT INTO menu_categories(name, sort) VALUES ($1,$2)", [name, i * 10]);
  console.log("Catégories de la carte créées.");
}
await pool.end();
