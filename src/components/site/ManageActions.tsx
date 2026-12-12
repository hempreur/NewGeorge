"use client";
import { useState } from "react";

export function ManageActions({
  token,
  payable,
  cancellable,
  cancelText,
}: {
  token: string;
  payable: boolean;
  cancellable: boolean;
  cancelText: string;
}) {
  const [busy, setBusy] = useState<"pay" | "cancel" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function call(path: string, kind: "pay" | "cancel") {
    setBusy(kind);
    setMsg(null);
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && data?.redirect) return window.location.assign(data.redirect);
    if (res?.ok && kind === "cancel") {
      setMsg({
        ok: true,
        text:
          data.refunded > 0
            ? "Votre réservation est annulée. L'acompte vous est remboursé (délai bancaire de 5 à 10 jours)."
            : "Votre réservation est annulée. Un e-mail de confirmation vous a été envoyé.",
      });
      setTimeout(() => window.location.reload(), 2500);
    } else setMsg({ ok: false, text: data?.error ?? "L'opération a échoué. Réessayez." });
    setBusy(null);
    setConfirming(false);
  }

  if (!payable && !cancellable) return msg ? <p role="status" className="mt-8">{msg.text}</p> : null;
  return (
    <div className="mt-10 space-y-6">
      {payable && (
        <button type="button" disabled={busy !== null} onClick={() => call("/api/reservations/pay", "pay")} className="btn-gold">
          {busy === "pay" ? "Redirection…" : "Payer l'acompte"}
        </button>
      )}
      {cancellable && (
        <div className="border-t border-anthracite-line pt-6">
          <p className="mb-4 text-sm text-creme-dim">{cancelText}</p>
          {confirming ? (
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={busy !== null} onClick={() => call("/api/reservations/cancel", "cancel")} className="btn border border-[#c0604f] text-[#f0a090] hover:bg-[#c0604f]/10">
                {busy === "cancel" ? "Annulation…" : "Confirmer l'annulation"}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="btn text-creme-dim">Garder ma réservation</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="btn-outline">Annuler ma réservation</button>
          )}
        </div>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-or-clair" : "text-[#f0a090]"}>{msg.text}</p>}
    </div>
  );
}
