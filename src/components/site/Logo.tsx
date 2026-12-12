/**
 * Affiche le logo officiel téléversé depuis l'administration.
 * Tant qu'aucun logo n'est fourni, le nom de l'établissement est composé
 * en typographie (ce n'est pas un logo de substitution).
 */
export function Logo({
  logoUrl,
  size = "md",
  className = "",
}: {
  logoUrl: string | null;
  size?: "sm" | "md" | "xl";
  className?: string;
}) {
  const h = { sm: "h-10", md: "h-14", xl: "h-40 sm:h-56" }[size];
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt="New George's" className={`${h} w-auto object-contain ${className}`} />;
  }
  const text = { sm: "text-xl", md: "text-2xl", xl: "text-6xl sm:text-8xl" }[size];
  return (
    <span className={`font-display font-semibold tracking-[0.12em] text-metal ${text} ${className}`}>
      NEW GEORGE&apos;S
    </span>
  );
}
