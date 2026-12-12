import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin, isSetupDone } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { loginAction } from "../actions";

export const metadata = { title: "Connexion" };

export default async function LoginPage() {
  if (!(await isSetupDone())) redirect("/administration/configuration");
  if (await getCurrentAdmin()) redirect("/administration");
  return (
    <>
      <h1 className="mb-6 text-3xl">Connexion</h1>
      <ActionForm action={loginAction} className="space-y-4">
        <div>
          <label className="label" htmlFor="l-user">Identifiant</label>
          <input id="l-user" name="username" required autoComplete="username" className="field" />
        </div>
        <div>
          <label className="label" htmlFor="l-pw">Mot de passe</label>
          <input id="l-pw" name="password" type="password" required autoComplete="current-password" className="field" />
        </div>
        <Submit className="btn-gold w-full" pending="Connexion…">Se connecter</Submit>
      </ActionForm>
      <p className="mt-6 text-center text-sm">
        <Link href="/administration/recuperation" className="text-cendre underline-offset-4 hover:text-or-clair hover:underline">
          Mot de passe oublié ? Utiliser le code de récupération
        </Link>
      </p>
    </>
  );
}
