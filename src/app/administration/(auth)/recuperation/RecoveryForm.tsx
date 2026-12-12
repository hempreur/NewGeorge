"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { RecoveryCodeSheet } from "@/components/admin/RecoveryCodeSheet";
import { recoveryAction } from "../actions";

export function RecoveryForm() {
  const [result, setResult] = useState<{ code: string; username: string } | null>(null);
  const router = useRouter();
  if (result)
    return (
      <>
        <h1 className="text-3xl">Mot de passe modifié</h1>
        <p className="mb-6 mt-2 text-sm text-creme-dim">
          L&apos;ancien code de récupération est désormais invalide. Voici votre nouveau code.
        </p>
        <RecoveryCodeSheet code={result.code} username={result.username} onContinue={() => router.replace("/administration")} continueLabel="Accéder à l'administration" />
      </>
    );
  return (
    <>
      <h1 className="text-3xl">Récupération du compte</h1>
      <p className="mb-6 mt-2 text-sm text-creme-dim">
        Saisissez le code de récupération imprimé lors de l&apos;installation, puis choisissez un nouveau mot de passe.
      </p>
      <ActionForm
        action={recoveryAction}
        className="space-y-4"
        onDone={(s) => s?.data?.code && setResult({ code: String(s.data.code), username: String(s.data.username) })}
      >
        <div>
          <label className="label" htmlFor="r-user">Identifiant</label>
          <input id="r-user" name="username" required autoComplete="username" className="field" />
        </div>
        <div>
          <label className="label" htmlFor="r-code">Code de récupération</label>
          <input id="r-code" name="code" required autoComplete="off" spellCheck={false} className="field font-mono uppercase tracking-wider" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX" />
        </div>
        <div>
          <label className="label" htmlFor="r-pw">Nouveau mot de passe</label>
          <input id="r-pw" name="password" type="password" required minLength={12} autoComplete="new-password" className="field" />
        </div>
        <div>
          <label className="label" htmlFor="r-pw2">Confirmation</label>
          <input id="r-pw2" name="confirm" type="password" required minLength={12} autoComplete="new-password" className="field" />
        </div>
        <Submit className="btn-gold w-full" pending="Vérification…">Réinitialiser le mot de passe</Submit>
      </ActionForm>
      <p className="mt-6 text-center text-sm">
        <Link href="/administration/connexion" className="text-cendre hover:text-or-clair">Retour à la connexion</Link>
      </p>
    </>
  );
}
