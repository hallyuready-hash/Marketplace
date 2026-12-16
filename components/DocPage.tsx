import Link from "next/link";

/** Gabarit des pages d'information (légal, FAQ…) : sommaire à gauche, texte lisible à droite */
export default function DocPage({
  kicker,
  title,
  updated,
  draft,
  children,
}: {
  kicker: string;
  title: string;
  updated?: string;
  draft?: boolean;
  children: React.ReactNode;
}) {
  const links = [
    ["/faq", "FAQ"],
    ["/mentions-legales", "Mentions légales"],
    ["/cgv", "CGV"],
    ["/cgu", "CGU"],
    ["/confidentialite", "Confidentialité"],
    ["/rgpd", "RGPD"],
    ["/mediation", "Médiation"],
  ];
  return (
    <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
      <aside className="hidden lg:block">
        <nav className="sticky top-48 space-y-1 text-[14px]">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="block rounded-[8px] px-3 py-1.5 text-stone hover:bg-muted hover:text-ink">
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <article className="max-w-3xl">
        <p className="text-[13px] font-bold text-seal">{kicker}</p>
        <h1 className="mt-1 text-[34px] font-extrabold leading-tight tracking-[-0.04em]">{title}</h1>
        {updated && <p className="mt-1 text-[13px] text-stone">Dernière mise à jour : {updated}</p>}
        {draft && (
          <p className="mt-5 rounded-[10px] border border-seal/30 bg-seal/5 px-4 py-3 text-[14px] font-semibold text-seal">
            Modèle à compléter et à faire valider par un juriste avant l&apos;ouverture publique. Les éléments entre crochets sont à remplacer.
          </p>
        )}
        <div className="doc mt-8">{children}</div>
      </article>
    </div>
  );
}
