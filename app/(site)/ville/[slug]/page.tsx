import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CITIES, UNIVERSES, cityBySlug } from "@/lib/constants";
import { getGroupsWithCounts, listRequests, platformStats, searchListings } from "@/lib/queries";
import LaunchBlock from "@/components/LaunchBlock";
import Grid from "@/components/Grid";
import GroupRail from "@/components/GroupRail";
import RequestCard from "@/components/RequestCard";

export const dynamic = "force-dynamic";
type P = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const c = cityBySlug((await params).slug);
  if (!c) return {};
  return {
    title: `K-pop à ${c.name} : photocards, albums et merch d'occasion`,
    description: `Achète, vends et échange tes photocards, albums et lightsticks K-pop à ${c.name}. Remise en main propre ou envoi suivi, paiement bloqué jusqu'à la réception.`,
    alternates: { canonical: `/ville/${c.slug}` },
  };
}

const faq = (city: string) => [
  {
    q: `Comment acheter des photocards K-pop à ${city} ?`,
    a: `Cherche ton groupe et ton membre, puis filtre les annonces de ${city}. Tu paies en ligne : ton argent reste bloqué jusqu'à ce que tu confirmes avoir reçu la carte, que ce soit par envoi suivi ou en main propre.`,
  },
  {
    q: `Peut-on se retrouver en main propre à ${city} ?`,
    a: `Oui. Les vendeurs qui l'indiquent acceptent la remise en main propre à ${city}. Pour ta sécurité, choisis un lieu public et passe toujours par le paiement Hallyu Ready.`,
  },
  {
    q: `Combien coûte la vente de mes doubles ?`,
    a: `Rien pour le vendeur : 0 % de commission. L'acheteur paie Hallyu Ready Protect, la protection qui bloque son argent jusqu'à la réception, et la livraison (point relais, domicile ou main propre gratuite).`,
  },
  {
    q: `Je ne trouve pas la carte que je cherche à ${city}, que faire ?`,
    a: `Publie une recherche dans « Je cherche » avec ton budget. Les vendeurs qui ont la carte, à ${city} ou ailleurs en France, sont prévenus et te font une offre.`,
  },
];

export default async function CityPage({ params }: { params: P }) {
  const c = cityBySlug((await params).slug);
  if (!c) notFound();

  const [stats, local, latest, groups, reqs] = await Promise.all([
    platformStats(c.slug),
    searchListings({ ville: c.slug, limit: 10 }),
    searchListings({ limit: 10 }),
    getGroupsWithCounts(),
    listRequests({ limit: 4 }),
  ]);
  const others = CITIES.filter((x) => x.slug !== c.slug);
  const questions = faq(c.name);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
  };

  return (
    <div className="space-y-14">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero local */}
      <section className="-mx-4 bg-muted px-5 py-10 sm:mx-0 sm:rounded-[16px] sm:px-10 sm:py-14">
        <nav className="text-[13px] text-stone">
          <Link href="/" className="hover:text-ink">Accueil</Link> / <span>{c.name}</span>
        </nav>
        <p className="mt-6 text-[13px] font-bold text-seal">La marketplace 100 % Hallyu · {c.region}</p>
        <h1 className="mt-2 max-w-3xl text-[36px] font-extrabold leading-[1.02] tracking-[-0.05em] sm:text-[56px]">
          K-pop à {c.name} : achète, vends et échange entre fans
        </h1>
        <p className="mt-4 max-w-xl text-[16px] text-ink/75">
          Photocards, albums, lightsticks et merch. Remise en main propre à {c.near}, ou envoi suivi partout en France.
          Ton argent reste bloqué jusqu&apos;à la réception.
        </p>
        <form action="/recherche" className="mt-6 flex max-w-xl gap-2">
          <input name="q" placeholder="Groupe, membre, album…" className="field h-12 bg-white" aria-label="Rechercher" />
          <button className="btn h-12 shrink-0">Chercher</button>
        </form>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[14px] font-semibold">
          <Link href="/vendre" className="underline underline-offset-4">Vendre mes doubles à {c.name}</Link>
          <Link href="/je-cherche/nouvelle" className="underline underline-offset-4">Publier ce que je cherche</Link>
        </div>
      </section>

      {/* Chiffres (réels, issus de la base) */}
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-line bg-line lg:grid-cols-4">
        {(stats.listings >= 20
          ? [
              [stats.listings, "annonces en ligne"],
              [stats.local, `annonces à ${c.name}`],
              [stats.groups, "groupes référencés"],
              ["0 %", "de commission vendeur"],
            ]
          : [
              [stats.groups, "groupes référencés"],
              [stats.albums, "albums au catalogue"],
              ["0 %", "de commission vendeur"],
              ["100 %", "des paiements protégés"],
            ]
        ).map(([n, l]) => (
          <div key={String(l)} className="bg-white px-5 py-6">
            <p className="text-[34px] font-extrabold leading-none tracking-[-0.04em]">{n}</p>
            <p className="mt-1 text-[13px] text-stone">{l}</p>
          </div>
        ))}
      </section>

      {/* Annonces locales */}
      <section>
        <Title
          title={local.length ? `Annonces à ${c.name}` : `Les dernières annonces, livrées à ${c.name}`}
          sub={local.length ? "Remise en main propre possible avec ces vendeurs" : `Pas encore d'annonce publiée depuis ${c.name} : sois le premier, ou fais-toi livrer.`}
          href={local.length ? `/recherche?ville=${c.slug}` : "/recherche"}
        />
        {local.length || latest.length ? (
          <Grid items={local.length ? local : latest} empty={`Aucune annonce pour l'instant à ${c.name}.`} />
        ) : (
          <LaunchBlock city={c.name} />
        )}
      </section>

      {/* Réassurance */}
      <section className="rounded-[16px] bg-ink px-5 py-10 text-white sm:px-10">
        <h2 className="text-[26px] font-extrabold tracking-[-0.04em] sm:text-[32px]">Pourquoi acheter sur Hallyu Ready plutôt que sur un groupe Facebook ?</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Paiement bloqué", "Le vendeur n'est payé qu'une fois que tu as confirmé la réception. Fini les PC payées jamais reçues."],
            ["Vendeurs vérifiés", "Chaque vendeur fait vérifier son identité par Stripe avant de recevoir son argent."],
            ["Main propre ou envoi", `Rencontre un fan de ${c.name} en main propre, ou reçois ta carte en envoi suivi.`],
            ["Avis après chaque vente", "Tu vois la note et les avis du vendeur avant d'acheter."],
          ].map(([t, d], i) => (
            <div key={t}>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-seal text-[14px] font-bold">{i + 1}</span>
              <p className="mt-3 font-bold">{t}</p>
              <p className="mt-1 text-[14px] text-white/70">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Comment ça marche */}
      <section>
        <Title title="Comment ça marche" />
        <ol className="grid gap-3 sm:grid-cols-3">
          {[
            ["Trouve ta carte", "Filtre par groupe, membre, album et version. Ajoute-la à ta wishlist si elle n'est pas encore là."],
            ["Paie en sécurité", "Paiement protégé, ou échange suivi carte contre carte."],
            ["Confirme et note", "Tu confirmes la réception, le vendeur est payé, la carte rejoint ton binder."],
          ].map(([t, d], i) => (
            <li key={t} className="rounded-[12px] border border-line p-5">
              <p className="text-[13px] font-bold text-seal">Étape {i + 1}</p>
              <p className="mt-1 text-[17px] font-bold">{t}</p>
              <p className="mt-1 text-[14px] text-stone">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Groupes */}
      <section>
        <Title title={`Les groupes que les fans de ${c.name} collectionnent`} href="/photocards" />
        <GroupRail groups={groups} />
      </section>

      {/* Recherches des fans */}
      {reqs.length > 0 && (
        <section>
          <Title title="Ils cherchent" sub="Tu as l'une de ces cartes ? Fais une offre" href="/je-cherche" />
          <div className="grid gap-3 md:grid-cols-2">
            {reqs.map((r) => (
              <RequestCard key={r.id} r={r} />
            ))}
          </div>
        </section>
      )}

      {/* Catégories */}
      <section>
        <Title title={`Tout le hallyu à ${c.name}`} />
        <div className="flex flex-wrap gap-2">
          <Link href="/photocards" className="rounded-full border border-line px-4 py-2 text-[14px] font-semibold hover:border-ink">Photocards</Link>
          {UNIVERSES.map((u) => (
            <Link key={u.slug} href={`/u/${u.slug}`} className="rounded-full border border-line px-4 py-2 text-[14px] font-semibold hover:border-ink">
              {u.name}
            </Link>
          ))}
        </div>
      </section>

      {/* FAQ locale */}
      <section className="max-w-3xl">
        <Title title={`Questions fréquentes à ${c.name}`} />
        <div className="divide-y divide-line rounded-[12px] border border-line">
          {questions.map((x) => (
            <details key={x.q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                {x.q}
                <span className="text-[20px] text-stone transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-[15px] text-ink/75">{x.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA final */}
      <section className="flex flex-col items-start justify-between gap-5 rounded-[16px] bg-seal px-6 py-10 text-white sm:flex-row sm:items-center sm:px-10">
        <div>
          <h2 className="text-[26px] font-extrabold tracking-[-0.04em]">Des doubles qui dorment dans ton binder ?</h2>
          <p className="mt-1 text-white/85">Mets-les en vente en 2 minutes, sans commission.</p>
        </div>
        <Link href="/vendre" className="shrink-0 rounded-[10px] bg-white px-6 py-3.5 font-bold text-ink">Vendre maintenant</Link>
      </section>

      {/* Autres villes */}
      <section>
        <p className="mb-3 text-[14px] font-bold">Hallyu Ready dans d&apos;autres villes</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-stone">
          {others.map((o) => (
            <Link key={o.slug} href={`/ville/${o.slug}`} className="hover:text-ink">K-pop à {o.name}</Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function Title({ title, sub, href }: { title: string; sub?: string; href?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-[22px] font-bold tracking-[-0.03em]">{title}</h2>
        {sub && <p className="text-[13px] text-stone">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-[13px] font-semibold text-stone hover:text-ink">Voir tout →</Link>
      )}
    </div>
  );
}
