import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import { ActionForm, Submit } from "@/components/admin/ActionForm";
import { PageTitle, Panel } from "@/components/admin/ui";
import { changePasswordAction, revokeOtherSessionsAction } from "./actions";
import { RegenerateCode } from "./RegenerateCode";

export const metadata = { title: "Mon compte & sécurité" };

export default async function SecurityPage() {
  const admin = await requireAdmin();
  const sessions = await db.select().from(schema.adminSessions).where(eq(schema.adminSessions.userId, admin.id)).orderBy(desc(schema.adminSessions.lastSeenAt));
  return (
    <>
      <PageTitle>Mon compte &amp; sécurité</PageTitle>
      <div className="grid gap-8 xl:grid-cols-2">
        <Panel title="Changer de mot de passe">
          <ActionForm action={changePasswordAction} className="space-y-4" resetOnSuccess>
            <div><label className="label" htmlFor="cp-cur">Mot de passe actuel</label><input id="cp-cur" name="current" type="password" required autoComplete="current-password" className="field" /></div>
            <div><label className="label" htmlFor="cp-new">Nouveau mot de passe</label><input id="cp-new" name="password" type="password" required minLength={12} autoComplete="new-password" className="field" /></div>
            <div><label className="label" htmlFor="cp-conf">Confirmation</label><input id="cp-conf" name="confirm" type="password" required minLength={12} autoComplete="new-password" className="field" /></div>
            <Submit>Modifier le mot de passe</Submit>
          </ActionForm>
        </Panel>
        <Panel title="Code de récupération">
          <p className="mb-4 text-sm">
            {admin.recoveryCodeCreatedAt ? `Code actuel généré le ${formatDateTime(admin.recoveryCodeCreatedAt)}.` : "Aucun code de récupération : générez-en un maintenant."}
          </p>
          <RegenerateCode />
        </Panel>
        <Panel title="Sessions ouvertes" className="xl:col-span-2">
          <ul className="mb-4 divide-y divide-anthracite-line text-sm">
            {sessions.map((s) => (
              <li key={s.id} className="py-2">
                <span>{s.userAgent?.slice(0, 90) || "Navigateur inconnu"}</span>
                <span className="block text-xs text-cendre">IP {s.ip} · ouverte le {formatDateTime(s.createdAt)} · dernière activité {formatDateTime(s.lastSeenAt)}</span>
              </li>
            ))}
          </ul>
          <ActionForm action={revokeOtherSessionsAction}>
            <Submit className="btn-outline" pending="…">Déconnecter les autres sessions</Submit>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
