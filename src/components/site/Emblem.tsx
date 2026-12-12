import { TreeMark } from "./TreeMark";

/**
 * Emblème rond de New George's : double anneau doré, nom en capitales,
 * arbre doré et, en grand format, la devise sur le pourtour.
 */
export function Emblem({
  className = "",
  ringText = "Restaurant · Karaoké · Événements privés · Soirées animées ·",
  withRing = true,
  animated = false,
}: {
  className?: string;
  ringText?: string;
  withRing?: boolean;
  animated?: boolean;
}) {
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label="New George's">
      <defs>
        <linearGradient id="em-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8c6a24" />
          <stop offset=".35" stopColor="#f3e2a6" />
          <stop offset=".6" stopColor="#c9a24a" />
          <stop offset="1" stopColor="#7a5a1c" />
        </linearGradient>
        <linearGradient id="em-text" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e7b4" />
          <stop offset="1" stopColor="#b8892f" />
        </linearGradient>
        <radialGradient id="em-bg" cx=".5" cy=".42" r=".6">
          <stop offset="0" stopColor="#17130b" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <filter id="em-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <path id="em-arc" d="M100 100 m-77 0 a77 77 0 1 1 154 0 a77 77 0 1 1 -154 0" />
      </defs>
      <circle cx="100" cy="100" r="97" fill="url(#em-bg)" />
      <circle
        cx="100"
        cy="100"
        r="95"
        fill="none"
        stroke="url(#em-gold)"
        strokeWidth="2.6"
        filter="url(#em-glow)"
        style={animated ? { strokeDasharray: 600, strokeDashoffset: 600, animation: "draw 2.2s cubic-bezier(.5,0,.2,1) .2s forwards" } : undefined}
      />
      <circle cx="100" cy="100" r={withRing ? 66 : 88} fill="none" stroke="url(#em-gold)" strokeWidth=".7" opacity=".7" />
      {withRing && (
        <text fill="url(#em-text)" fontFamily="Cinzel, serif" fontSize="11.2" letterSpacing="1.4">
          <textPath href="#em-arc" startOffset="0">
            {ringText}
          </textPath>
        </text>
      )}
      <text x="100" y={withRing ? 72 : 62} textAnchor="middle" fill="url(#em-text)" fontFamily="Cinzel, serif" fontWeight="600" fontSize={withRing ? 13 : 17} letterSpacing="3">
        NEW
      </text>
      <text x="100" y={withRing ? 93 : 88} textAnchor="middle" fill="url(#em-text)" fontFamily="Cinzel, serif" fontWeight="700" fontSize={withRing ? 22 : 27} letterSpacing="1.5">
        GEORGE&apos;S
      </text>
      {withRing ? <TreeMark x={66} y={94} size={68} /> : <TreeMark x={56} y={90} size={88} />}
    </svg>
  );
}
