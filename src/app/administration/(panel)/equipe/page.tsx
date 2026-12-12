import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { Field, PageTitle, Panel, Select } from "@/components/admin/ui";
import { addUserAction, userAction } from "./actions";

export const metadata = { title: "Équipe" };

export default async function TeamPage() {
  const me = await requireAdmin("OWNER");
  const users = await db.select().from(schema.adminUsers).orderBy(asc(schema.adminUsers.id));
  return (
    <>
      <PageTitle>Équipe</PageTitle>
      <p className="mb-6 max-w-prose text-sm text-cendre">
        Les comptes « Équipe » gèrent les réservations, la carte, les événements et les contenus. Seuls les comptes « Propriétaire » accèdent aux paramètres, aux remboursements, à l&apos;effacement des données clients et à la gestion de l&apos;équipe.
      </p>
      <div className="grid gap-8 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Comptes">
          <ul className="divide-y divide-anthracite-line">
            {users.map((u) => (
              <li key={u.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className={u.active ? "" : "text-cendre line-through"}>{u.username} <span className="text-xs text-or">{u.role === "OWNER" ? "Propriétaire" : "Équipe"}</span>{u.id === me.id && <span className="text-xs text-cendre"> (vous)</span>}</p>
                    <p className="text-xs text-cendre">{u.email} · dernière connexion : {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "jamais"} · code de récupération : {u.recoveryCodeHash ? "oui" : "non généré"}</p>
                  </div>
                  {u.id !== me.id && (
                    <div className="flex flex-wrap gap-2">
                      <ActionForm action={userAction}>
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="op" value={u.active ? "disable" : "enable"} />
                        <Submit className="btn-outline px-3 py-2 text-sm" pending="…">{u.active ? "Désactiver" : "Réactiver"}</Submit>
                      </ActionForm>
                      <ActionForm action={userAction} confirm={`Supprimer le compte ${u.username} ?`}>
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="op" value="delete" />
                        <Submit className="btn px-3 py-2 text-sm text-[#f0a090]" pending="…">Supprimer</Submit>
                      </ActionForm>
                    </div>
                  )}
                </div>
                {u.id !== me.id && (
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer text-cendre hover:text-or-clair">Définir un nouveau mot de passe</summary>
                    <ActionForm action={userAction} className="mt-2 flex flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="op" value="password" />
                      <Field label="Nouveau mot de passe" name="password" type="password" autoComplete="new-password" minLength={12} required />
                      <Submit className="btn-outline px-3 py-3" pending="…">Appliquer</Submit>
                    </ActionForm>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Ajouter un compte">
          <ActionForm action={addUserAction} className="space-y-4" resetOnSuccess>
            <Field label="Identifiant" name="username" required autoComplete="off" />
            <Field label="E-mail" name="email" type="email" required />
            <Field label="Mot de passe provisoire" name="password" type="password" required minLength={12} autoComplete="new-password" />
            <Select label="Rôle" name="role" options={[{ value: "STAFF", label: "Équipe" }, { value: "OWNER", label: "Propriétaire" }]} />
            <Submit>Créer le compte</Submit>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
