import { Emblem } from "./Emblem";

/**
 * Logo : le fichier officiel téléversé dans l'administration s'il existe,
 * sinon l'emblème doré vectoriel du site.
 */
export function Logo({
  logoUrl,
  size = "md",
  className = "",
  animated,
}: {
  logoUrl: string | null;
  size?: "sm" | "md" | "xl";
  className?: string;
  animated?: boolean;
}) {
  const h = { sm: "h-14 w-14 sm:h-16 sm:w-16", md: "h-28 w-28", xl: "h-72 w-72 sm:h-[26rem] sm:w-[26rem]" }[size];
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt="New George's" className={`${h} object-contain ${className}`} />;
  }
  return <Emblem className={`${h} ${className}`} withRing={size !== "sm"} animated={animated} />;
}
