import Link from "next/link";

type Banner = { id: number; kind: "PROMO" | "INFO" | "ALERTE"; message: string; linkUrl: string | null; linkLabel: string | null };

export function BannerBar({ banners, info }: { banners: Banner[]; info?: string }) {
  if (banners.length === 0 && !info) return null;
  return (
    <div role="region" aria-label="Informations" className="relative z-50">
      {info && (
        <p className="bg-anthracite px-4 py-2 text-center text-sm text-creme">{info}</p>
      )}
      {banners.map((b) => (
        <p
          key={b.id}
          className={`px-4 py-2 text-center text-sm ${
            b.kind === "ALERTE" ? "bg-[#5a1d14] text-creme" : b.kind === "PROMO" ? "bg-or text-noir" : "bg-anthracite-light text-creme"
          }`}
        >
          {b.message}
          {b.linkUrl && (
            <>
              {" "}
              {b.linkUrl.startsWith("/") ? (
                <Link href={b.linkUrl} className="underline underline-offset-4">{b.linkLabel || "En savoir plus"}</Link>
              ) : (
                <a href={b.linkUrl} className="underline underline-offset-4" rel="noopener noreferrer">{b.linkLabel || "En savoir plus"}</a>
              )}
            </>
          )}
        </p>
      ))}
    </div>
  );
}
