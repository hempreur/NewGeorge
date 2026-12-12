import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSettings } from "@/lib/settings";
import { buildLegalPage, LEGAL_TITLES } from "@/lib/legal";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: LEGAL_TITLES[slug] ?? "Informations légales" };
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = await getSettings();
  const page = buildLegalPage(slug, s);
  if (!page) notFound();
  return (
    <article className="section max-w-3xl pb-10 pt-16">
      <h1 className="text-5xl sm:text-6xl">{page.title}</h1>
      <div className="rule-gold my-8 w-24" />
      <div className="prose-ng">
        {page.blocks.map((b, i) => (
          <section key={i}>
            {b.h && <h2>{b.h}</h2>}
            {b.p?.map((p, j) => <p key={j}>{p}</p>)}
            {b.ul && <ul>{b.ul.map((li, j) => <li key={j}>{li}</li>)}</ul>}
          </section>
        ))}
      </div>
      {s.legal.lastUpdated && <p className="mt-12 text-sm text-cendre">Dernière mise à jour : {s.legal.lastUpdated}</p>}
    </article>
  );
}
