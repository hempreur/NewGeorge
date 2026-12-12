"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { RecoveryCodeSheet } from "@/components/admin/RecoveryCodeSheet";
import { setupAction } from "../actions";

export function SetupForm({ needsToken }: { needsToken: boolean }) {
  const [result, setResult] = useState<{ code: string; username: string } | null>(null);
  const router = useRouter();
  if (result)
    return (
      <>
        <h1 className="mb-2 text-3xl">Votre code de récupération</h1>
        <RecoveryCodeSheet code={result.code} username={result.username} onContinue={() => router.replace("/administration/connexion")} continueLabel="Se connecter à l'administration" />
      </>
    );
  return (
    <>
      <h1 className="text-3xl">Première configuration</h1>
      <p className="mb-6 mt-2 text-sm text-creme-dim">
        Créez le compte propriétaire de l&apos;administration. Cet assistant ne sera plus accessible ensuite.
      </p>
      <ActionForm
        action={setupAction}
        className="space-y-4"
        onDone={(s) => s?.data?.code && setResult({ code: String(s.data.code), username: String(s.data.username) })}
      >
        {needsToken && (
          <div>
            <label className="label" htmlFor="s-token">Jeton d&apos;installation</label>
            <input id="s-token" name="setupToken" required className="field" autoComplete="off" />
            <p className="mt-1 text-xs text-cendre">Valeur de la variable SETUP_TOKEN configurée sur le serveur.</p>
          </div>
        )}
        <div>
          <label className="label" htmlFor="s-user">Identifiant administrateur</label>
          <input id="s-user" name="username" required minLength={3} maxLength={40} pattern="[a-zA-Z0-9._\-]+" autoComplete="username" className="field" />
        </div>
        <div>
          <label className="label" htmlFor="s-email">Adresse e-mail de récupération</label>
          <input id="s-email" name="email" type="email" required className="field" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="s-pw">Mot de passe</label>
          <input id="s-pw" name="password" type="password" required minLength={12} autoComplete="new-password" className="field" />
          <p className="mt-1 text-xs text-cendre">12 caractères minimum, avec au moins trois types parmi : minuscules, majuscules, chiffres, symboles.</p>
        </div>
        <div>
          <label className="label" htmlFor="s-pw2">Confirmation du mot de passe</label>
          <input id="s-pw2" name="confirm" type="password" required minLength={12} autoComplete="new-password" className="field" />
        </div>
        <Submit className="btn-gold w-full" pending="Création du compte…">Créer le compte propriétaire</Submit>
      </ActionForm>
    </>
  );
}
