/** Pictogrammes au trait doré (1.5 px), cohérents entre eux. */
type P = { className?: string };
const base = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const IconCloche = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden {...base}>
    <path d="M6 36h36M9 36a15 15 0 0 1 30 0M24 21v-3M21 18h6M4 40h40" />
  </svg>
);
export const IconMicro = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden {...base}>
    <rect x="18" y="5" width="12" height="22" rx="6" />
    <path d="M12 23a12 12 0 0 0 24 0M24 35v8M17 43h14M18 13h4M18 19h4" />
  </svg>
);
export const IconCalendar = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden {...base}>
    <rect x="6" y="10" width="36" height="32" rx="3" />
    <path d="M6 19h36M15 6v8M33 6v8M14 26h4M22 26h4M30 26h4M14 33h4M22 33h4" />
  </svg>
);
export const IconStar = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden {...base}>
    <path d="m24 5 5.6 12.2 13.3 1.4-10 9 2.9 13.1L24 34l-11.8 6.7 2.9-13.1-10-9 13.3-1.4z" />
  </svg>
);
export const IconDiamond = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden {...base}>
    <path d="M14 8h20l8 11-18 22L6 19zM6 19h36M19 8l-4 11 9 22 9-22-4-11" />
  </svg>
);
export const Chevron = ({ className = "h-3.5 w-3.5" }: P) => (
  <svg viewBox="0 0 16 16" className={className} aria-hidden {...base} strokeWidth={1.8}>
    <path d="m6 3 5 5-5 5" />
  </svg>
);
