import Link from "next/link";

/** Affiché tant que la marketplace n'a encore aucune annonce (lancement). */
export default function LaunchBlock({ city }: { city?: string }) {
  const points = [
    ["0 %", "de commission", "Tu gardes tout le prix de ta vente. L'acheteur paie de petits frais de protection."],
    ["1ʳᵉ", "page garantie", "Les premières annonces s'affichent en tête de l'accueil, des groupes et des recherches."],
    ["3 min", "pour publier", "Choisis le groupe, le membre et l'album, ajoute tes photos, c'est en ligne."],
  ];
  return (
    <div className="overflow-hidden rounded-[14px] border border-ink">
      <div className="flex items-center justify-between gap-3 bg-ink px-5 py-3 text-white">
        <p className="text-[13px] font-bold">Ouverture de la marketplace{city ? ` · ${city}` : ""}</p>
        <span className="font-hangul text-[15px] text-seal">오픈</span>
      </div>
      <div className="p-5 sm:p-7">
        <h3 className="max-w-[560px] text-[24px] font-extrabold leading-[1.1] tracking-[-0.04em] sm:text-[30px]">
          Les premières annonces arrivent. Mets tes doubles en vitrine avant tout le monde.
        </h3>
        <div className="mt-6 grid gap-px overflow-hidden rounded-[10px] border border-line bg-line sm:grid-cols-3">
          {points.map(([n, l, d]) => (
            <div key={l} className="bg-white p-4">
              <p className="text-[26px] font-extrabold leading-none tracking-[-0.04em]">{n}</p>
              <p className="mt-1 text-[13px] font-bold">{l}</p>
              <p className="mt-1.5 text-[13px] leading-snug text-stone">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/vendre" className="btn bg-seal hover:bg-seal/90">+ Mettre une annonce</Link>
          <Link href="/je-cherche/nouvelle" className="btn-ghost">Publier ce que je cherche</Link>
          <Link href="/wishlist" className="btn-ghost">Créer ma wishlist</Link>
        </div>
        <p className="mt-4 text-[12px] text-stone">
          Tu cherches une carte précise ? Ajoute-la à ta wishlist : tu seras prévenu dès qu&apos;un fan la met en vente.
        </p>
      </div>
    </div>
  );
}
