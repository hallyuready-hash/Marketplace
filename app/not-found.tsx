import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="font-display text-[120px] font-black leading-none">404</p>
      <p className="stamp text-[19px]">Carte introuvable</p>
      <p className="mt-2 text-sm text-stone">Elle a peut-être déjà trouvé un nouveau binder.</p>
      <Link href="/" className="btn mt-6">Retour à l&apos;accueil</Link>
    </div>
  );
}
