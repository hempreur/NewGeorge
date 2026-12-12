const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const DAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

export function EventDate({ date, large }: { date: string; large?: boolean }) {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return (
    <div className={`flex shrink-0 flex-col items-center border border-or/40 ${large ? "w-28 py-4" : "w-20 py-2"}`}>
      <span className="text-xs text-cendre">{DAYS[dow]}</span>
      <span className={`font-display leading-none text-metal ${large ? "text-6xl" : "text-4xl"}`}>{d}</span>
      <span className="text-xs text-creme-dim">{MONTHS[m! - 1]}</span>
    </div>
  );
}
