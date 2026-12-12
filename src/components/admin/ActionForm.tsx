"use client";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

export type ActionState = { ok?: string; error?: string; data?: Record<string, unknown> } | null;
export type FormAction = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  confirm,
  onDone,
}: {
  action: FormAction;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
  onDone?: (s: ActionState) => void;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
    if (state) onDone?.(state);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      {state?.error && <p role="alert" className="mt-3 text-sm text-[#f0a090]">{state.error}</p>}
      {state?.ok && <p role="status" className="mt-3 text-sm text-or-clair">{state.ok}</p>}
    </form>
  );
}

export function Submit({ children, className = "btn-gold", pending }: { children: React.ReactNode; className?: string; pending?: string }) {
  const { pending: p } = useFormStatus();
  return (
    <button type="submit" disabled={p} className={className}>
      {p ? (pending ?? "Enregistrement…") : children}
    </button>
  );
}
