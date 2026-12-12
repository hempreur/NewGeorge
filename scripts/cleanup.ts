/** Lance la maintenance depuis la ligne de commande : `npm run cron:cleanup`. */
async function main() {
  const url = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const res = await fetch(`${url}/api/cron/cleanup`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
  console.log(res.status, await res.text());
  if (!res.ok) process.exit(1);
}
main();
