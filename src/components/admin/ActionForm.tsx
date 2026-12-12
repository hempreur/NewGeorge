"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef } from "react";

export type ActionState = { ok?: string; error?: string; data?: Record<string, unknown> } | null;
export type FormAction = (prev: ActionState, form: FormData) => Promise<ActionState>;

const Pending = createContext(false);

/**
 * Formulaire relié à une Server Action.
 * La soumission passe par onSubmit pour éviter la réinitialisation automatique
 * des champs par React 19 en cas d'erreur (l'utilisateur garde sa saisie).
 */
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
  const [state, formAction, isPending] = useActionState(action, null);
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
        e.preventDefault();
        if (isPending) return;
        if (confirm && !window.confirm(confirm)) return;
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(fd));
      }}
    >
      <Pending.Provider value={isPending}>{children}</Pending.Provider>
      {state?.error && <p role="alert" className="mt-3 text-sm text-[#f0a090]">{state.error}</p>}
      {state?.ok && <p role="status" className="mt-3 text-sm text-or-clair">{state.ok}</p>}
    </form>
  );
}

export function Submit({ children, className = "btn-gold", pending }: { children: React.ReactNode; className?: string; pending?: string }) {
  const p = useContext(Pending);
  return (
    <button type="submit" disabled={p} className={className}>
      {p ? (pending ?? "Enregistrement…") : children}
    </button>
  );
}
