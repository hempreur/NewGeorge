import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { mediaUrl } from "@/lib/media";
import { formatEuros } from "@/lib/time";

export const metadata: Metadata = {
  title: "La carte",
  description: "La carte du New George's : spécialités portugaises, viandes, poissons, pizzas, desserts et boissons.",
};

export default async function MenuPage() {
  const cats = await db
    .select()
    .from(schema.menuCategories)
    .where(eq(schema.menuCategories.visible, true))
    .orderBy(asc(schema.menuCategories.sort), asc(schema.menuCategories.id));
  const items = await db
    .select()
    .from(schema.menuItems)
    .where(eq(schema.menuItems.visible, true))
    .orderBy(asc(schema.menuItems.sort), asc(schema.menuItems.id));
  const groups = cats
    .map((c) => ({ ...c, items: items.filter((i) => i.categoryId === c.id) }))
    .filter((c) => c.items.length > 0);

  return (
    <div className="section pb-10 pt-16">
      <header className="mx-auto max-w-2xl text-center">
        <h1 className="text-6xl sm:text-7xl">La carte</h1>
        <div className="rule-gold mx-auto my-6 w-32" />
        <p className="text-creme-dim">
          Cuisine portugaise et plats traditionnels. Menus de groupe et menus sur mesure sur demande.
        </p>
      </header>

      {groups.length === 0 ? (
        <p className="mx-auto mt-16 max-w-xl text-center text-cendre">
          La carte est en cours de mise en ligne. Contactez-nous pour connaître les plats du moment.
        </p>
      ) : (
        <>
          <nav aria-label="Catégories de la carte" className="sticky top-20 z-30 -mx-5 mt-12 overflow-x-auto border-y border-or/20 bg-noir/90 px-5 backdrop-blur sm:mx-0">
            <ul className="flex gap-7 whitespace-nowrap py-3 text-sm">
              {groups.map((g) => (
                <li key={g.id}>
                  <a href={`#cat-${g.id}`} className="text-creme-dim hover:text-or-clair">{g.name}</a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mx-auto mt-6 max-w-4xl">
            {groups.map((g) => (
              <section key={g.id} id={`cat-${g.id}`} className="scroll-mt-36 pt-14">
                <h2 className="mb-8 text-center text-4xl text-or-clair">{g.name}</h2>
                <ul className="space-y-8">
                  {g.items.map((d) => (
                    <li key={d.id} className={`flex gap-5 ${d.available ? "" : "opacity-50"}`}>
                      {d.photoMediaId && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={mediaUrl(d.photoMediaId)!} alt={d.name} loading="lazy" className="h-20 w-20 shrink-0 object-cover sm:h-24 sm:w-24" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-3">
                          <h3 className="font-display text-2xl leading-tight">{d.name}</h3>
                          <span aria-hidden className="mb-1 min-w-6 flex-1 border-b border-dotted border-or/40" />
                          {d.priceCents != null && <span className="shrink-0 text-lg text-or-clair">{formatEuros(d.priceCents)}</span>}
                        </div>
                        {d.description && <p className="mt-1 text-sm text-creme-dim">{d.description}</p>}
                        <p className="mt-1 text-xs text-cendre">
                          {!d.available && <span className="mr-3 text-or">Indisponible en ce moment</span>}
                          {d.allergens.length > 0 && <>Allergènes : {d.allergens.join(", ")}</>}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <p className="mt-16 text-center text-xs text-cendre">
              Prix nets en euros, service compris. Informations sur les allergènes disponibles auprès de notre équipe.
            </p>
          </div>
        </>
      )}
      <div className="mt-16 text-center">
        <Link href="/reserver" className="btn-gold">Réserver une table</Link>
      </div>
    </div>
  );
}
