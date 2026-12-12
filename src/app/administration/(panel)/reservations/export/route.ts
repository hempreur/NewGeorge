import { getCurrentAdmin } from "@/lib/auth";
import { listReservations } from "@/lib/admin-queries";
import { STATUS_LABELS } from "@/lib/reservations";
import { audit } from "@/lib/audit";

/** Cellule CSV sûre : guillemets échappés et neutralisation des formules (=, +, -, @). */
function cell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) return new Response("Non autorisé", { status: 401 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const rows = await listReservations({ from: sp.from, to: sp.to, status: sp.status, q: sp.q, event: sp.event }, 20000);
  const header = ["Référence", "Date", "Heure", "Service", "Événement", "Personnes", "Statut", "Nom", "Prénom", "Téléphone", "E-mail", "Acompte dû (€)", "Acompte payé (€)", "Remboursé (€)", "Demande", "Note interne", "Origine", "Créée le"];
  const lines = rows.map(({ r, c, e }) =>
    [
      r.reference, r.date, r.time, r.serviceName ?? "", e?.title ?? "", r.partySize, STATUS_LABELS[r.status],
      c.lastName, c.firstName, c.phone, c.email,
      (r.depositDueCents / 100).toFixed(2).replace(".", ","), (r.depositPaidCents / 100).toFixed(2).replace(".", ","), (r.refundedCents / 100).toFixed(2).replace(".", ","),
      r.comment ?? "", r.internalNote ?? "", r.source === "ADMIN" ? "Administration" : "En ligne", r.createdAt.toISOString(),
    ].map(cell).join(";"),
  );
  await audit(admin, "Export CSV des réservations", "reservation", null, { lignes: rows.length });
  const body = "﻿" + [header.map(cell).join(";"), ...lines].join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reservations-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
