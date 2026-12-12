"use client";
import { useState } from "react";

/**
 * Affiche le code de récupération une seule fois (il n'existe qu'en mémoire du navigateur),
 * avec impression et téléchargement PDF générés localement.
 */
export function RecoveryCodeSheet({ code, username, onContinue, continueLabel = "Continuer" }: { code: string; username: string; onContinue: () => void; continueLabel?: string }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function downloadPdf() {
    setBusy(true);
    try {
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const pdf = await PDFDocument.create();
      const page = pdf.addPage([595.28, 841.89]);
      const serif = await pdf.embedFont(StandardFonts.TimesRoman);
      const bold = await pdf.embedFont(StandardFonts.CourierBold);
      const sans = await pdf.embedFont(StandardFonts.Helvetica);
      const gold = rgb(0.55, 0.42, 0.14);
      const w = page.getWidth();
      const center = (t: string, y: number, font: typeof serif, size: number, color = rgb(0, 0, 0)) =>
        page.drawText(t, { x: (w - font.widthOfTextAtSize(t, size)) / 2, y, font, size, color });
      page.drawRectangle({ x: 40, y: 40, width: w - 80, height: 761, borderColor: gold, borderWidth: 1 });
      center("NEW GEORGE'S", 740, serif, 30, gold);
      center("Code de récupération de l'administration", 700, sans, 14);
      center(`Compte : ${username}`, 660, sans, 12);
      page.drawRectangle({ x: 70, y: 560, width: w - 140, height: 70, borderColor: gold, borderWidth: 1.5 });
      center(code, 587, bold, 19);
      center(`Généré le ${new Date().toLocaleString("fr-FR")}`, 530, sans, 10, rgb(0.35, 0.35, 0.35));
      const lines = [
        "Ce code permet de réinitialiser le mot de passe administrateur en cas d'oubli.",
        "Il ne fonctionne qu'une seule fois : après utilisation, un nouveau code est généré.",
        "Conservez ce document dans un endroit sûr (coffre, classeur fermé à clé).",
        "Ne le photographiez pas, ne l'envoyez pas par e-mail, ne le partagez pas.",
        "Si vous pensez qu'il a été vu par un tiers, régénérez-le depuis",
        "Administration > Sécurité.",
      ];
      lines.forEach((l, i) => center(l, 470 - i * 20, sans, 11));
      const bytes = await pdf.save();
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "new-georges-code-de-recuperation.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="print-area border border-or/60 p-6 text-center">
        <p className="text-sm text-cendre print:text-black">Code de récupération du compte « {username} »</p>
        <p className="mt-3 select-all break-all font-mono text-2xl tracking-wider text-or-clair print:text-black sm:text-3xl">{code}</p>
        <p className="mt-3 hidden text-xs print:block">New George&apos;s – à conserver en lieu sûr. Usage unique.</p>
      </div>
      <p className="text-sm text-creme-dim">
        Ce code ne sera <strong>plus jamais affiché</strong>. Il est le seul moyen de réinitialiser le mot de passe si vous l&apos;oubliez.
        Imprimez-le ou téléchargez-le, puis rangez-le en lieu sûr.
      </p>
      <div className="flex flex-wrap gap-3 print:hidden">
        <button type="button" className="btn-outline" onClick={() => window.print()}>Imprimer</button>
        <button type="button" className="btn-outline" onClick={downloadPdf} disabled={busy}>{busy ? "Création…" : "Télécharger le PDF"}</button>
      </div>
      <label className="flex items-start gap-3 text-sm print:hidden">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#c9a24a]" />
        J&apos;ai imprimé ou téléchargé ce code et je le conserve en lieu sûr.
      </label>
      <button type="button" className="btn-gold print:hidden" disabled={!saved} onClick={onContinue}>
        {continueLabel}
      </button>
      <style>{`@media print { body * { visibility: hidden !important; } .print-area, .print-area * { visibility: visible !important; color: #000 !important; } .print-area { position: fixed; top: 40px; left: 40px; right: 40px; border-color: #000 !important; } }`}</style>
    </div>
  );
}
