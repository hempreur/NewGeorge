"use client";
import { useState } from "react";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { RecoveryCodeSheet } from "@/components/admin/RecoveryCodeSheet";
import { regenerateCodeAction } from "./actions";

export function RegenerateCode() {
  const [res, setRes] = useState<{ code: string; username: string } | null>(null);
  if (res) return <RecoveryCodeSheet code={res.code} username={res.username} onContinue={() => setRes(null)} continueLabel="Terminé" />;
  return (
    <ActionForm action={regenerateCodeAction} className="space-y-4" onDone={(s) => s?.data?.code && setRes({ code: String(s.data.code), username: String(s.data.username) })}>
      <p className="text-sm text-cendre">Génère un nouveau code et invalide immédiatement l&apos;ancien. À faire si le code a été perdu ou vu par un tiers.</p>
      <div>
        <label className="label" htmlFor="rg-pw">Votre mot de passe</label>
        <input id="rg-pw" name="current" type="password" required autoComplete="current-password" className="field" />
      </div>
      <Submit className="btn-outline" pending="Génération…">Générer un nouveau code</Submit>
    </ActionForm>
  );
}
