/**
 * Motif d'azulejo tracé en fil d'or : la signature graphique du site.
 * Un carreau = un carré avec quadrilobe, rosace centrale et écoinçons.
 */
type Props = { className?: string; animated?: boolean; strokeWidth?: number };

export function AzulejoTile({ className, animated, strokeWidth = 0.6 }: Props) {
  const draw = animated
    ? { strokeDasharray: 420, strokeDashoffset: 420, animation: "draw 2.6s cubic-bezier(.5,0,.2,1) forwards" }
    : undefined;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="az-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8c6a24" />
          <stop offset=".45" stopColor="#e6c977" />
          <stop offset="1" stopColor="#a88331" />
        </linearGradient>
      </defs>
      <g stroke="url(#az-gold)" strokeWidth={strokeWidth} strokeLinecap="round">
        <rect x="2" y="2" width="96" height="96" style={draw} />
        <path
          d="M50 10 C62 22 62 38 50 50 C38 38 38 22 50 10 Z M90 50 C78 62 62 62 50 50 C62 38 78 38 90 50 Z M50 90 C38 78 38 62 50 50 C62 62 62 78 50 90 Z M10 50 C22 38 38 38 50 50 C38 62 22 62 10 50 Z"
          style={draw && { ...draw, animationDelay: ".25s" }}
        />
        <circle cx="50" cy="50" r="22" style={draw && { ...draw, animationDelay: ".5s" }} />
        <circle cx="50" cy="50" r="5" style={draw && { ...draw, animationDelay: ".9s" }} />
        <path
          d="M2 20 Q14 14 20 2 M80 2 Q86 14 98 20 M98 80 Q86 86 80 98 M20 98 Q14 86 2 80"
          style={draw && { ...draw, animationDelay: ".7s" }}
        />
        <path
          d="M28 28 L36 36 M72 28 L64 36 M72 72 L64 64 M28 72 L36 64"
          style={draw && { ...draw, animationDelay: "1s" }}
        />
      </g>
    </svg>
  );
}

/** Fond répétant le carreau, très discret. */
export function AzulejoPattern({ className, opacity = 0.12, size = 120 }: { className?: string; opacity?: number; size?: number }) {
  return (
    <svg className={className} aria-hidden="true" width="100%" height="100%" style={{ opacity }}>
      <defs>
        <linearGradient id="azp-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8c6a24" />
          <stop offset=".5" stopColor="#e6c977" />
          <stop offset="1" stopColor="#a88331" />
        </linearGradient>
        <pattern id={`azp-${size}`} width={size} height={size} patternUnits="userSpaceOnUse">
          <g transform={`scale(${size / 100})`} stroke="url(#azp-gold)" strokeWidth={0.5} fill="none">
            <rect x="0" y="0" width="100" height="100" />
            <path d="M50 10 C62 22 62 38 50 50 C38 38 38 22 50 10 Z M90 50 C78 62 62 62 50 50 C62 38 78 38 90 50 Z M50 90 C38 78 38 62 50 50 C62 62 62 78 50 90 Z M10 50 C22 38 38 38 50 50 C38 62 22 62 10 50 Z" />
            <circle cx="50" cy="50" r="22" />
            <path d="M0 18 Q12 12 18 0 M82 0 Q88 12 100 18 M100 82 Q88 88 82 100 M18 100 Q12 88 0 82" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#azp-${size})`} />
    </svg>
  );
}
