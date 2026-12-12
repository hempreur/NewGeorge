/**
 * Dernier recours (accès serveur requis) : si tous les comptes propriétaires
 * ont été perdus ET le code de récupération aussi, ce script supprime les
 * comptes d'administration et rouvre l'assistant de première configuration.
 * Les réservations, clients et paramètres sont conservés.
 * Usage : npx tsx scripts/reset-setup.ts --confirmer
 */
import { Pool } from "pg";

async function main() {
  if (!process.argv.includes("--confirmer")) {
    console.log("Ajoutez --confirmer pour supprimer tous les comptes d'administration et rouvrir l'installation.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query("BEGIN");
  await pool.query("DELETE FROM admin_sessions");
  await pool.query("UPDATE audit_logs SET admin_id = NULL");
  await pool.query("DELETE FROM admin_users");
  await pool.query("DELETE FROM settings WHERE key = 'internal:setupCompletedAt'");
  await pool.query("INSERT INTO audit_logs(action) VALUES ('Réinitialisation de l''installation depuis le serveur')");
  await pool.query("COMMIT");
  await pool.end();
  console.log("Assistant de configuration rouvert : rendez-vous sur /administration/configuration (pensez à définir SETUP_TOKEN).");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
