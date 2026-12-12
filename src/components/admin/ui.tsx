import { useId } from "react";
import type { ReservationStatus } from "@/db/schema";
import { STATUS_LABELS } from "@/lib/reservations";

export function PageTitle({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-4xl sm:text-5xl">{children}</h1>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}

export function Panel({ title, children, className = "", actions }: { title?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={`border border-anthracite-line bg-anthracite/50 p-5 sm:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-display text-2xl">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

const STATUS_STYLE: Record<ReservationStatus, string> = {
  PENDING_PAYMENT: "border-[#b8892f] text-[#e6c977]",
  PENDING_CONFIRMATION: "border-[#7aa2c9] text-[#a9c6e2]",
  CONFIRMED: "border-[#5f9c6b] text-[#9fd3a9]",
  CANCELLED: "border-[#7a5a5a] text-[#c9a3a3]",
  REFUSED: "border-[#a0503f] text-[#f0a090]",
  COMPLETED: "border-[#55555c] text-creme-dim",
  NO_SHOW: "border-[#a0503f] text-[#f0a090]",
  EXPIRED: "border-[#44444a] text-cendre",
};

export function StatusBadge({ status }: { status: ReservationStatus }) {
  return <span className={`inline-block whitespace-nowrap border px-2 py-0.5 text-xs ${STATUS_STYLE[status]}`}>{STATUS_LABELS[status]}</span>;
}

export function Field({
  label,
  name,
  type = "text",
  defaultValue,
  required,
  hint,
  className = "",
  ...rest
}: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string | number | null;
  required?: boolean;
  hint?: string;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue">) {
  const auto = useId();
  const id = rest.id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <input {...rest} id={id} name={name} type={type} defaultValue={defaultValue ?? undefined} required={required} className="field" />
      {hint && <p className="mt-1 text-xs text-cendre">{hint}</p>}
    </div>
  );
}

export function TextArea({ label, name, defaultValue, rows = 4, hint, className = "", required }: { label: string; name: string; defaultValue?: string | null; rows?: number; hint?: string; className?: string; required?: boolean }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <textarea id={id} name={name} rows={rows} defaultValue={defaultValue ?? undefined} required={required} className="field" />
      {hint && <p className="mt-1 text-xs text-cendre">{hint}</p>}
    </div>
  );
}

export function Check({ label, name, defaultChecked, hint }: { label: string; name: string; defaultChecked?: boolean; hint?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 h-5 w-5 shrink-0 accent-[#c9a24a]" />
      <span>
        {label}
        {hint && <span className="block text-xs text-cendre">{hint}</span>}
      </span>
    </label>
  );
}

export function Select({ label, name, defaultValue, options, className = "" }: { label: string; name: string; defaultValue?: string; options: { value: string; label: string }[]; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <select id={id} name={name} defaultValue={defaultValue} className="field">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="border border-anthracite-line bg-anthracite/50 p-5">
      <p className="text-sm text-cendre">{label}</p>
      <p className="mt-1 font-display text-4xl text-creme">{value}</p>
      {hint && <p className="mt-1 text-xs text-cendre">{hint}</p>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-cendre">{children}</p>;
}
