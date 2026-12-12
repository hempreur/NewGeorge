// Capture du site public en pages statiques pour la vitrine GitHub Pages.
// Usage : node scripts/vitrine-snapshot.mjs http://localhost:3000 /NewGeorge out
// (le serveur doit tourner, construit avec NEXT_PUBLIC_BASE_PATH et NEXT_PUBLIC_VITRINE=1)
import { mkdir, writeFile, cp, rm } from "node:fs/promises";
import { dirname, join } from "node:path";

const [origin = "http://localhost:3000", base = "", out = "out"] = process.argv.slice(2);
const START = ["/", "/menu", "/evenements", "/contact", "/reserver"];
const EXCLUDE = /^\/(administration|api|reservation\/)/;

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const seen = new Set();
const queue = [...START];
const assets = new Set();
let failed = 0;

while (queue.length) {
  const path = queue.shift();
  if (seen.has(path)) continue;
  seen.add(path);
  const res = await fetch(origin + base + path, { redirect: "follow" });
  if (!res.ok) {
    console.warn(`! ${path} → ${res.status}`);
    failed++;
    continue;
  }
  const html = await res.text();
  const file = path === "/" ? join(out, "index.html") : join(out, path, "index.html");
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
  console.log(`✓ ${path}`);
  const re = new RegExp(`(?:href|src)="${base.replace(/\//g, "\\/")}(\\/[^"#?]*)(\\?[^"]*)?"`, "g");
  for (const m of html.matchAll(re)) {
    const p = m[1];
    if (p.startsWith("/_next/") || p.startsWith("/ambiance/")) continue;
    if (p.startsWith("/media/") || /\.(svg|png|ico|webp)$/.test(p)) assets.add(p);
    else if (!EXCLUDE.test(p) && !seen.has(p)) queue.push(p.replace(/\/$/, "") || "/");
  }
}

for (const a of assets) {
  const res = await fetch(origin + base + a);
  if (!res.ok) continue;
  const file = join(out, a);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  console.log(`✓ ${a}`);
}

const nf = await fetch(origin + base + "/page-introuvable-vitrine");
await writeFile(join(out, "404.html"), await nf.text());
await cp(".next/static", join(out, "_next/static"), { recursive: true });
await cp("public", out, { recursive: true });
await writeFile(join(out, ".nojekyll"), "");
if (failed) {
  console.error(`${failed} page(s) en erreur : vitrine non publiée.`);
  process.exit(1);
}
console.log(`Vitrine générée dans ${out}/ (${seen.size} pages).`);
