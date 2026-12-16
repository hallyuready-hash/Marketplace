import Link from "next/link";
import {
  listRequests,
  countsByCategory,
  getComebackGroups,
  getGroupsWithCounts,
  mostWanted,
  searchListings,
} from "@/lib/queries";
import GroupRail from "@/components/GroupRail";
import Grid, { favoriteIds } from "@/components/Grid";
import LaunchBlock from "@/components/LaunchBlock";
import RequestCard from "@/components/RequestCard";
import { getSettings } from "@/lib/settings";
import { UNIVERSES, universeBySlug } from "@/lib/constants";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | undefined>>;

const SORTS = [
  { v: "", label: "Plus récentes" },
  { v: "prix_asc", label: "Prix croissant" },
  { v: "prix_desc", label: "Prix décroissant" },
];
const MODES = [
  { v: "", label: "Tout" },
  { v: "vente", label: "À vendre" },
  { v: "echange", label: "À échanger" },
];

export default async function Home({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const univers = universeBySlug(sp.univers ?? "") ? sp.univers : undefined;
  const sous = univers && universeBySlug(univers)!.subcategories.includes(sp.sous ?? "") ? sp.sous : undefined;
  const feedParams = { univers, sous, tri: sp.tri, mode: sp.mode, limit: 24 };

  const [groups, comebacks, wanted, counts, feed, reqs, st] = await Promise.all([
    getGroupsWithCounts(),
    getComebackGroups(),
    mostWanted(10),
    countsByCategory(),
    searchListings(feedParams),
    listRequests({ limit: 4 }),
    getSettings(),
  ]);
  const cb = comebacks[0];
  const cbCards = cb ? await searchListings({ groupe: cb.slug, limit: 10 }) : [];
  const { user: viewer, set: favSet } = await favoriteIds(cbCards.map((l) => l.id));
  const fan = cbCards.filter((l) => l.subcategory === "Photocards").slice(0, 3);
  // Hero : réglages de l'admin, sinon comeback du moment
  const heroBg = st["hero.background"];
  const heroImg = st["hero.image"];
  const overlay = Math.min(85, Math.max(0, Number(st["hero.overlay"] ?? 40))) / 100;
  const heroTitle = st["hero.title"] || cb?.name || "Trouve la PC qui te manque";
  const heroHref = st["hero.cta_href"] || (cb ? `/groupe/${cb.slug}` : "/photocards");

  // Construit un lien vers l'espace annonces en gardant les filtres courants
  const feedLink = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged: Record<string, string | undefined> = { univers, sous, tri: sp.tri, mode: sp.mode, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    const s = q.toString();
    return `/${s ? `?${s}` : ""}#annonces`;
  };
  const moreLink = `/recherche?${new URLSearchParams(
    Object.entries({ univers, sous, tri: sp.tri, mode: sp.mode }).filter(([, v]) => !!v) as [string, string][]
  )}`;
  const currentUni = univers ? universeBySlug(univers)! : null;

  return (
    <div className="space-y-12">
      {/* ───────── Hero ───────── */}
      <section className="-mx-4 grid gap-3 sm:mx-0 lg:grid-cols-3">
        <Link
          href={heroHref}
          className="relative flex min-h-[320px] items-center overflow-hidden px-6 py-8 sm:rounded-[16px] sm:px-10 lg:col-span-2 lg:min-h-[440px]"
          style={heroBg ? { color: "#fff", background: "#111" } : { background: cb?.color ?? "#F4F4F5", color: cb?.textColor ?? "#111" }}
        >
          {heroBg ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={heroBg} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute inset-0" style={{ background: `linear-gradient(90deg, rgba(0,0,0,${overlay}) 0%, rgba(0,0,0,${overlay * 0.55}) 55%, rgba(0,0,0,${overlay * 0.15}) 100%)` }} />
            </>
          ) : (
            cb && (
              <span aria-hidden className="pointer-events-none absolute -bottom-6 left-4 font-hangul text-[110px] leading-none opacity-[0.08] lg:text-[190px]">
                {cb.hangul}
              </span>
            )
          )}
          <div className="relative z-10 sm:max-w-[50%]">
            <span className="mb-3 block text-[12px] font-semibold opacity-80">{st["hero.kicker"] || "La marketplace 100 % Hallyu"}</span>
            {cb && !st["hero.title"] && (
              <span className="inline-block rounded-[4px] bg-white px-2 py-1 text-[12px] font-bold text-seal">Comeback{cb.comebackLabel ? ` · ${cb.comebackLabel}` : ""}</span>
            )}
            <h1 className="mt-4 text-[40px] font-extrabold leading-[0.95] tracking-[-0.05em] sm:text-[56px] lg:text-[68px]">{heroTitle}</h1>
            <p className="mt-3 text-[15px] font-medium opacity-90 sm:text-[17px]">
              {st["hero.subtitle"] || "Photocards, albums et merch du moment, entre fans."}
            </p>
            <span className="mt-6 inline-flex items-center gap-2 rounded-[10px] bg-white px-5 py-3 text-[15px] font-bold text-ink">
              {st["hero.cta_label"] || "Voir les annonces"} <span aria-hidden>→</span>
            </span>
          </div>
          {heroImg ? (
            <div aria-hidden className="absolute bottom-0 right-0 top-0 hidden w-[46%] sm:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={heroImg} alt="" className="h-full w-full object-contain object-right-bottom p-6" />
            </div>
          ) : (
            !heroBg &&
            fan.length > 0 && (
              <div aria-hidden className="absolute right-2 top-1/2 hidden h-[260px] w-[46%] -translate-y-1/2 sm:right-8 sm:block lg:h-[340px]">
                {fan.map((l, i) => (
                  <div
                    key={l.id}
                    className="absolute left-1/2 top-1/2 w-[38%] max-w-[170px] rounded-[10px] bg-white p-[5px] shadow-[0_18px_40px_-12px_rgba(0,0,0,.45)]"
                    style={{
                      transform: `translate(-50%,-50%) translateX(${(i - (fan.length - 1) / 2) * 62}%) rotate(${(i - (fan.length - 1) / 2) * 8}deg)`,
                      zIndex: i === 1 ? 3 : 2,
                    }}
                  >
                    <div className="flex aspect-pc flex-col justify-end rounded-[6px] p-2.5" style={{ background: cb?.color, color: cb?.textColor, filter: `brightness(${0.85 + i * 0.08})` }}>
                      <span className="text-[16px] font-extrabold leading-none lg:text-[20px]">{l.memberName}</span>
                      <span className="mt-1 truncate text-[9px] font-semibold opacity-80">{l.albumTitle}</span>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </Link>

        <div className="grid grid-cols-2 gap-3 px-4 sm:px-0 lg:grid-cols-1">
          <Tile
            href="/vendre"
            image={st["tile.sell.image"]}
            dark
            kicker="0 % de commission"
            title="Vends tes doubles"
            cta="+ Publier une annonce"
          />
          <Tile
            href="/je-cherche/nouvelle"
            image={st["tile.wtb.image"]}
            kicker="Recherche inversée"
            title="Dis ce que tu cherches"
            cta="Les vendeurs viennent à toi"
            watermark="구해요"
          />
        </div>
      </section>

      {/* ───────── Groupes ───────── */}
      <section>
        <SectionTitle title="Groupes" href="/photocards" />
        <GroupRail groups={groups} />
      </section>

      {/* ───────── Sélections (côté e-commerce) ───────── */}
      <section>
        <SectionTitle title="Sélections" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { href: "/recherche?prixMax=5", t: "Moins de 5 €", d: "Les petits prix pour compléter", k: "5€" },
            { href: `/recherche?etat=${encodeURIComponent("Neuf / scellé")}`, t: "Neuf et scellé", d: "Albums et merch jamais ouverts", k: "새것" },
            { href: "/recherche?officiel=1", t: "Officiel", d: "Uniquement du merch officiel", k: "정품" },
            { href: "/recherche?mode=echange", t: "À échanger", d: "Propose tes doubles en échange", k: "교환" },
          ].map((s) => (
            <Link key={s.t} href={s.href} className="group flex items-center gap-3 rounded-[12px] border border-line p-3 hover:border-ink sm:p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-muted font-hangul text-[13px] sm:h-12 sm:w-12 group-hover:bg-seal group-hover:text-white">{s.k}</span>
              <span className="min-w-0">
                <span className="block text-[14px] font-bold leading-tight sm:text-[15px]">{s.t}</span>
                <span className="hidden truncate text-[12px] text-stone sm:block">{s.d}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ───────── Comeback ───────── */}
      {cb && cbCards.length > 0 && (
        <section>
          <SectionTitle title={`Comeback ${cb.name}`} sub="Les dernières annonces du groupe" href={`/groupe/${cb.slug}`} />
          <div className="scroll-row -mx-4 gap-3 px-4">
            {cbCards.map((l) => (
              <div key={l.id} className="w-[150px] shrink-0 sm:w-[180px]">
                <Grid.Card l={l} fav={favSet.has(l.id)} loggedIn={!!viewer} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ───────── Recherche inversée ───────── */}
      <section>
        <SectionTitle title="Ils cherchent" sub="Tu as l'article ? Propose ton annonce au fan qui le cherche" href="/je-cherche" />
        {reqs.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {reqs.map((r) => (
              <RequestCard key={r.id} r={r} />
            ))}
          </div>
        ) : (
          <Link href="/je-cherche/nouvelle" className="block rounded-[12px] bg-muted p-5 font-bold">
            Publie la première recherche : la carte qui te manque, ton budget, et les vendeurs viennent à toi →
          </Link>
        )}
      </section>

      {/* ───────── Les plus recherchées ───────── */}
      {wanted.length > 0 && (
        <section>
          <SectionTitle title="Les plus recherchées" sub="Les cartes les plus présentes dans les wishlists" />
          <div className="scroll-row -mx-4 gap-2 px-4">
            {wanted.map((w, i) => (
              <Link
                key={i}
                href={`/groupe/${w.groupSlug}?${new URLSearchParams({
                  ...(w.memberId ? { membre: String(w.memberId) } : {}),
                  ...(w.albumId ? { album: String(w.albumId) } : {}),
                })}`}
                className="shrink-0 rounded-full border border-line px-4 py-2 text-[14px] font-semibold hover:border-ink"
              >
                <span className="text-stone">{w.groupName}</span> {[w.memberName, w.albumTitle].filter(Boolean).join(" · ") || "Tout le groupe"}
                <span className="ml-1.5 text-seal">♥ {w.wants}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ───────── Espace annonces ───────── */}
      <section id="annonces" className="scroll-mt-4 md:scroll-mt-48 border-t border-line pt-10">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-[26px] font-extrabold tracking-[-0.04em] sm:text-[32px]">
              {sous ?? currentUni?.name ?? "Toutes les annonces"}
            </h2>
            <p className="text-[13px] text-stone">
              {counts.total === 0
                ? "Ouverture : les premières annonces arrivent"
                : `${(sous ? counts.bySub[`${univers}/${sous}`] : univers ? counts.byUni[univers] : counts.total) ?? 0} annonces en ligne`}
            </p>
          </div>
          <Link href="/vendre" className="hidden text-[14px] font-bold underline underline-offset-4 sm:block">
            + Mettre une annonce
          </Link>
        </div>

        {/* Mobile : univers puis catégories en onglets */}
        <div className="lg:hidden">
          <div className="scroll-row -mx-4 gap-2 px-4">
            <Chip href={feedLink({ univers: undefined, sous: undefined })} active={!univers}>Tout</Chip>
            {UNIVERSES.map((u) => (
              <Chip key={u.slug} href={feedLink({ univers: u.slug, sous: undefined })} active={univers === u.slug}>
                {u.short}
              </Chip>
            ))}
          </div>
          {currentUni && (
            <div className="scroll-row -mx-4 gap-2 px-4">
              {currentUni.subcategories.map((s) => (
                <Chip key={s} small href={feedLink({ sous: sous === s ? undefined : s })} active={sous === s}>
                  {s}
                </Chip>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
          {/* Ordinateur : colonne des univers */}
          <aside className="hidden lg:block">
            <div className="sticky top-48 space-y-6">
              <div>
                <p className="mb-2 text-[13px] font-bold">Univers</p>
                <ul className="space-y-0.5 text-[14px]">
                  <SideLink href={feedLink({ univers: undefined, sous: undefined })} active={!univers} n={counts.total}>
                    Tout le hallyu
                  </SideLink>
                  {UNIVERSES.map((u) => (
                    <li key={u.slug}>
                      <SideLink href={feedLink({ univers: u.slug, sous: undefined })} active={univers === u.slug && !sous} n={counts.byUni[u.slug] ?? 0} bare>
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full" style={{ background: u.line }} />
                          {u.name}
                        </span>
                      </SideLink>
                      {univers === u.slug && (
                        <ul className="mb-2 ml-4 mt-0.5 space-y-0.5 border-l border-line pl-3 text-[13px]">
                          {u.subcategories.map((s) => (
                            <SideLink key={s} href={feedLink({ univers: u.slug, sous: s })} active={sous === s} n={counts.bySub[`${u.slug}/${s}`] ?? 0}>
                              {s}
                            </SideLink>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-2 text-[13px] font-bold">Type d&apos;annonce</p>
                <div className="flex flex-wrap gap-1.5">
                  {MODES.map((m) => (
                    <Chip key={m.v} small href={feedLink({ mode: m.v || undefined })} active={(sp.mode ?? "") === m.v}>
                      {m.label}
                    </Chip>
                  ))}
                </div>
              </div>
              <Link href="/wishlist" className="block rounded-[12px] bg-muted p-4 text-[13px]">
                <span className="block font-bold">Une carte introuvable ?</span>
                <span className="text-stone">Ajoute-la à ta wishlist, on te prévient dès qu&apos;elle arrive.</span>
              </Link>
            </div>
          </aside>

          <div>
            {/* Barre d'outils */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line pb-3 text-[13px]">
              <div className="flex gap-1.5 lg:hidden">
                {MODES.map((m) => (
                  <Chip key={m.v} small href={feedLink({ mode: m.v || undefined })} active={(sp.mode ?? "") === m.v}>
                    {m.label}
                  </Chip>
                ))}
              </div>
              <span className="hidden text-stone lg:block">{feed.length > 0 ? `${feed.length} annonces affichées` : ""}</span>
              <div className="flex shrink-0 gap-3">
                {SORTS.map((s) => (
                  <Link
                    key={s.v}
                    href={feedLink({ tri: s.v || undefined })}
                    className={`${(sp.tri ?? "") === s.v ? "font-bold text-ink" : "text-stone hover:text-ink"} ${s.v ? "" : "hidden sm:inline"}`}
                  >
                    {s.label}
                  </Link>
                ))}
              </div>
            </div>

            {counts.total === 0 ? <LaunchBlock /> : <Grid items={feed} />}

            {feed.length >= 24 && (
              <div className="mt-8 text-center">
                <Link href={moreLink} className="btn-ghost">Voir plus d&apos;annonces</Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function SectionTitle({ title, sub, href }: { title: string; sub?: string; href?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-[21px] font-bold tracking-[-0.03em]">{title}</h2>
        {sub && <p className="text-[13px] text-stone">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-[13px] font-semibold text-stone hover:text-ink">
          Voir tout →
        </Link>
      )}
    </div>
  );
}

function Chip({ href, active, small, children }: { href: string; active: boolean; small?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      className={`shrink-0 rounded-full border font-semibold ${small ? "px-3 py-1 text-[13px]" : "px-4 py-2 text-[14px]"} ${
        active ? "border-ink bg-ink text-white" : "border-line text-ink hover:border-ink"
      }`}
    >
      {children}
    </Link>
  );
}

function SideLink({ href, active, n, bare, children }: { href: string; active: boolean; n: number; bare?: boolean; children: React.ReactNode }) {
  const link = (
    <Link
      href={href}
      scroll={false}
      className={`flex items-center justify-between rounded-[8px] px-2.5 py-1.5 ${active ? "bg-muted font-bold" : "hover:bg-muted"}`}
    >
      <span>{children}</span>
      {n > 0 && <span className="text-[12px] text-stone">{n}</span>}
    </Link>
  );
  return bare ? link : <li>{link}</li>;
}

function Tile({ href, image, dark, kicker, title, cta, watermark }: { href: string; image?: string; dark?: boolean; kicker: string; title: string; cta: string; watermark?: string }) {
  const light = !image && !dark;
  return (
    <Link
      href={href}
      className={`relative flex min-h-[170px] flex-col justify-between overflow-hidden rounded-[16px] p-5 lg:min-h-0 lg:p-7 ${light ? "bg-muted text-ink" : "bg-ink text-white"}`}
    >
      {image ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/40 to-black/35" />
        </>
      ) : (
        watermark && <span aria-hidden className="absolute -right-2 -top-3 font-hangul text-[64px] leading-none text-ink/[0.06] lg:text-[90px]">{watermark}</span>
      )}
      <span className={`relative text-[12px] font-semibold ${light ? "text-seal" : "text-white/70"}`}>{kicker}</span>
      <span className="relative">
        <span className="block text-[19px] font-extrabold leading-tight tracking-[-0.04em] lg:text-[30px]">{title}</span>
        <span className="mt-2 inline-block text-[13px] font-semibold underline underline-offset-4">{cta}</span>
      </span>
    </Link>
  );
}
