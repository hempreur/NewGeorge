import { TreeMark } from "./TreeMark";

/** Filet doré interrompu par le petit arbre : séparateur signature. */
export function Ornament({ className = "", width = "w-64" }: { className?: string; width?: string }) {
  return (
    <div aria-hidden className={`flex items-center gap-3 ${width} ${className}`}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-or/80" />
      <span className="h-1 w-1 rotate-45 bg-or" />
      <TreeMark className="h-8 w-8 shrink-0" />
      <span className="h-1 w-1 rotate-45 bg-or" />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-or/80" />
    </div>
  );
}
