import Link from "next/link";
export default function NotFound() {
  return (
    <div className="section max-w-2xl py-28">
      <h1 className="text-6xl">Page introuvable</h1>
      <p className="mt-4 text-creme-dim">Cette page n&apos;existe pas ou a été déplacée.</p>
      <Link href="/" className="btn-outline mt-8">Retour à l&apos;accueil</Link>
    </div>
  );
}
