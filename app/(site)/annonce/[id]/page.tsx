/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, avg, count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { favorites, reviews } from "@/lib/schema";
import { getListing, searchListings } from "@/lib/queries";
import { currentUser, isAdmin } from "@/lib/auth";
import { euros, siteUrl, timeAgo } from "@/lib/format";
import { getProtectConfig, getShippingConfig, packlinkReady } from "@/lib/commerce";
import { protectCents } from "@/lib/protect-core";
import { cheapestGrid, parcelOf, type ParcelSize } from "@/lib/shipping-core";
import Shield from "@/components/Shield";
import { cityBySlug, modeLabel } from "@/lib/constants";
import { addWish, answerOffer, makePriceOffer, removeListing, reportListing, startConversation } from "@/app/actions";
import { expired, finalCents, minOfferCents, myOfferOn, pendingOffersCount } from "@/lib/offers";
import { REPORT_REASONS } from "@/lib/safety";
import FavButton from "@/components/FavButton";
import { stripeEnabled } from "@/lib/stripe";
import Flash from "@/components/Flash";
import Avatar from "@/components/Avatar";
import Grid from "@/components/Grid";

export const dynamic = "force-dynamic";

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const l = await getListing(Number((await params).id));
  if (!l) return {};
  return {
    title: l.title,
    description: `${l.title} · ${l.condition}${l.priceCents ? ` · ${euros(l.priceCents)}` : ""}. Paiement bloqué jusqu'à la réception.`,
    alternates: { canonical: `/annonce/${l.id}` },
    openGraph: { type: "website", title: l.title, images: l.images[0] ? [l.images[0]] : undefined },
    robots: l.status === "active" ? undefined : { index: false },
  };
}

export default async function ListingPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const id = Number((await params).id);
  const sp = await searchParams;
  if (!id) notFound();
  const l = await getListing(id);
  if (!l || l.status === "removed") notFound();
  const user = await currentUser();
  // En modération ou refusée : visible seulement par le vendeur et l'admin
  if ((l.status === "pending" || l.status === "rejected") && user?.id !== l.sellerId && !isAdmin(user)) notFound();
  const [[rating], similar, [favCount], myFav] = await Promise.all([
    db
      .select({ n: count(), avg: avg(reviews.rating) })
      .from(reviews)
      .where(eq(reviews.targetId, l.sellerId)),
    l.groupSlug
      ? searchListings({ groupe: l.groupSlug, limit: 6 }).then((r) => r.filter((x) => x.id !== l.id).slice(0, 5))
      : Promise.resolve([]),
    db.select({ n: count() }).from(favorites).where(eq(favorites.listingId, l.id)),
    user
      ? db.select().from(favorites).where(and(eq(favorites.userId, user.id), eq(favorites.listingId, l.id)))
      : Promise.resolve([]),
  ]);

  const mine = user?.id === l.sellerId;
  const [myOffer, sellerPending] = await Promise.all([
    user && !mine ? myOfferOn(l.id, user.id) : Promise.resolve(null),
    user && mine ? pendingOffersCount(user.id) : Promise.resolve(0),
  ]);
  const offer = myOffer && !expired(myOffer) ? myOffer : null;
  const available = l.status === "active";
  const canBuy = available && !mine && l.mode !== "echange" && l.priceCents;
  const canTrade = available && !mine && l.mode !== "vente";
  const [protectCfg, shipCfg] = await Promise.all([getProtectConfig(), getShippingConfig()]);
  const fee = l.priceCents ? protectCents(protectCfg, l, l.priceCents) : 0;
  const ship = cheapestGrid(shipCfg, l.parcel as ParcelSize);
  const liveShip = packlinkReady(shipCfg);
  const isPC = l.subcategory === "Photocards";

  const base = siteUrl();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: l.title,
      description: l.description || `${l.title} · ${l.condition}`,
      image: l.images.map((src) => (src.startsWith("http") ? src : `${base}${src}`)),
      category: l.subcategory,
      ...(l.groupName ? { brand: { "@type": "Brand", name: l.groupName } } : {}),
      ...(l.priceCents && l.mode !== "echange"
        ? {
            offers: {
              "@type": "Offer",
              url: `${base}/annonce/${l.id}`,
              price: (l.priceCents / 100).toFixed(2),
              priceCurrency: "EUR",
              itemCondition: /neuf|scell/i.test(l.condition) ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
              availability: l.status === "active" ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
              seller: { "@type": "Person", name: `@${l.sellerPseudo}` },
            },
          }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: base },
        isPC
          ? { "@type": "ListItem", position: 2, name: "Photocards", item: `${base}/photocards` }
          : { "@type": "ListItem", position: 2, name: l.subcategory, item: `${base}/u/${l.universe}` },
        ...(l.groupSlug ? [{ "@type": "ListItem", position: 3, name: l.groupName, item: `${base}/groupe/${l.groupSlug}` }] : []),
      ],
    },
  ];

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {sp.nouvelle && (
        <div className="mb-5 rounded-[10px] border border-jade/30 bg-jade/10 px-4 py-3 font-bold text-jade">
          Annonce publiée ! Les fans qui la cherchaient viennent d&apos;être prévenus.
        </div>
      )}
      <Flash erreur={sp.erreur} ok={sp.ok} />
      {l.status === "pending" && (
        <div className="mb-5 rounded-[10px] border border-ink bg-muted px-4 py-3 text-[14px]">
          <p className="font-bold">Annonce en cours de vérification</p>
          <p className="text-stone">Notre équipe la relit avant publication, en général en moins de 24 h. Tu seras prévenu·e dès qu&apos;elle sera en ligne.</p>
        </div>
      )}
      {l.status === "rejected" && (
        <div className="mb-5 rounded-[10px] border border-alert/30 bg-alert/10 px-4 py-3 text-[14px]">
          <p className="font-bold text-alert">Annonce refusée</p>
          <p>{l.moderationNote}</p>
        </div>
      )}
      <nav className="mb-4 flex flex-wrap gap-1 text-[13px] text-stone">
        <Link href="/" className="hover:text-ink">Accueil</Link> /
        {l.subcategory === "Photocards" ? <Link href="/photocards" className="hover:text-ink">Photocards</Link> : <Link href={`/u/${l.universe}`} className="hover:text-ink">{l.subcategory}</Link>}
        {l.groupSlug && <> / <Link href={`/groupe/${l.groupSlug}`} className="hover:text-ink">{l.groupName}</Link></>}
      </nav>

      <div className="grid gap-8 md:grid-cols-[minmax(0,420px)_1fr]">
        {/* Visuels */}
        <div>
          <div className={isPC ? "toploader mx-auto max-w-[240px] sm:max-w-[320px]" : "border border-line rounded-[10px] bg-muted p-2"}>
            <div
              className={`holo ${isPC ? "aspect-pc" : "aspect-square"} w-full overflow-hidden`}
              style={{ background: l.groupColor ?? "#111114" }}
            >
              {l.images[0] ? (
                <img src={l.images[0]} alt={l.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full flex-col justify-between p-4" style={{ color: l.groupText ?? "#fff" }}>
                  <span />
                  <span className="stamp text-[26px] mt-auto">{l.memberName ?? l.groupName ?? l.title}</span>
                  <span className="text-xs font-bold">{l.albumTitle ?? "Photo à venir"}</span>
                </div>
              )}
            </div>
          </div>
          {l.images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {l.images.slice(1).map((src) => (
                <a key={src} href={src} target="_blank" rel="noreferrer" className="block w-20 border border-line bg-muted p-0.5">
                  <img src={src} alt="" className="aspect-square w-full object-cover" />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Infos */}
        <div>
          <div className="flex flex-wrap gap-1.5">
            {l.groupSlug && (
              <Link
                href={`/groupe/${l.groupSlug}`}
                className="border border-line px-2 py-0.5 text-[12px] font-bold"
                style={{ background: l.groupColor ?? undefined, color: l.groupText ?? undefined }}
              >
                {l.groupName}
              </Link>
            )}
            <span className="tag">{l.subcategory}</span>
            {l.version && <span className="tag">{l.version}</span>}
            <span className="tag">{l.official ? "Officiel" : "Non officiel"}</span>
          </div>

          <h1 className="stamp mt-3 text-[22px]">{l.title}</h1>
          <p className="mt-1 text-xs text-stone">
            {[l.memberName, l.albumTitle].filter(Boolean).join(" · ")} · publiée {timeAgo(l.createdAt)}
          </p>
          {l.city && cityBySlug(l.city) && (
            <Link href={`/ville/${l.city}`} className="mt-2 inline-flex items-center gap-1.5 rounded-[6px] bg-muted px-2.5 py-1 text-[13px] font-semibold">
              {cityBySlug(l.city)!.name} · remise en main propre possible
            </Link>
          )}

          <div className="panel mt-5 p-4">
            <div className="flex items-end justify-between">
              <p className="text-3xl font-semibold">
                {l.priceCents ? euros(l.priceCents) : <span className="text-cobalt">Échange uniquement</span>}
              </p>
              <span className="tag">{modeLabel(l.mode)}</span>
            </div>
            {l.priceCents && l.mode !== "echange" ? (
              <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-[13px]">
                <div className="flex items-center justify-between">
                  <dt className="flex items-center gap-1.5 font-semibold"><Shield size={15} className="text-seal" /> Hallyu Ready Protect</dt>
                  <dd>{fee ? euros(fee) : <span className="font-bold text-jade">Offert</span>}</dd>
                </div>
                <Row k={`Livraison · colis ${parcelOf(l.parcel).label.toLowerCase()}`} v={liveShip ? "calculée à l'étape suivante" : `dès ${euros(ship)}`} />
                {!liveShip && <Row k="Total estimé" v={`dès ${euros(l.priceCents + fee + ship)}`} strong />}
              </dl>
            ) : null}

            {!available && <p className="mt-4 font-bold text-alert">Cette annonce n&apos;est plus disponible.</p>}

            <div className="mt-4 grid gap-2">
              {canBuy && offer?.status === "accepted" && (
                <div className="rounded-[10px] border border-jade/40 bg-jade/10 p-3">
                  <p className="text-[13px] font-bold text-jade">Offre acceptée · {euros(finalCents(offer))}</p>
                  <p className="text-[12px] text-stone">
                    Total dès {euros(finalCents(offer) + protectCents(protectCfg, l, finalCents(offer)) + ship)} avec Protect et livraison · valable jusqu&apos;au{" "}
                    {offer.expiresAt.toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" })}
                  </p>
                  <Link href={`/acheter/${l.id}?offre=${offer.id}`} className="btn mt-2 w-full bg-seal hover:bg-seal/90">
                    Acheter à {euros(finalCents(offer))}
                  </Link>
                </div>
              )}
              {canBuy && (
                <Link href={`/acheter/${l.id}`} className={offer?.status === "accepted" ? "btn-ghost w-full" : "btn w-full"}>
                  {offer?.status === "accepted" ? "Acheter au prix affiché" : "Acheter"}
                </Link>
              )}
              {canBuy && user && offer?.status === "pending" && (
                <div className="rounded-[10px] bg-muted p-3 text-[13px]">
                  <p className="font-bold">Ton offre de {euros(offer.amountCents)} attend la réponse du vendeur.</p>
                  <form action={answerOffer} className="mt-1">
                    <input type="hidden" name="offerId" value={offer.id} />
                    <input type="hidden" name="decision" value="cancel" />
                    <input type="hidden" name="retour" value={`/annonce/${l.id}`} />
                    <button className="text-[12px] font-semibold text-stone underline">Annuler mon offre</button>
                  </form>
                </div>
              )}
              {canBuy && user && offer?.status === "countered" && (
                <div className="rounded-[10px] border border-ink p-3 text-[13px]">
                  <p className="font-bold">Contre-offre du vendeur : {euros(offer.counterCents!)}</p>
                  <p className="text-[12px] text-stone">Tu avais proposé {euros(offer.amountCents)}.</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <form action={answerOffer}>
                      <input type="hidden" name="offerId" value={offer.id} />
                      <input type="hidden" name="decision" value="accept" />
                      <input type="hidden" name="retour" value={`/annonce/${l.id}`} />
                      <button className="btn w-full px-3 py-2.5 text-[14px]">Accepter</button>
                    </form>
                    <form action={answerOffer}>
                      <input type="hidden" name="offerId" value={offer.id} />
                      <input type="hidden" name="decision" value="decline" />
                      <input type="hidden" name="retour" value={`/annonce/${l.id}`} />
                      <button className="btn-ghost w-full px-3 py-2.5 text-[14px]">Refuser</button>
                    </form>
                  </div>
                </div>
              )}
              {canBuy && (!user || !offer || offer.status === "declined") && (
                <details className="group rounded-[10px] border border-line">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-bold">
                    Faire une offre
                    <span className="text-stone transition group-open:rotate-45">+</span>
                  </summary>
                  <form action={makePriceOffer} className="border-t border-line p-4">
                    <input type="hidden" name="listingId" value={l.id} />
                    {offer?.status === "declined" && (
                      <p className="mb-2 text-[12px] text-alert">Ton offre de {euros(offer.amountCents)} a été refusée. Tu peux en proposer une autre.</p>
                    )}
                    <label htmlFor="montant" className="text-[13px] font-semibold">Ton prix</label>
                    <div className="mt-1 flex gap-2">
                      <div className="relative flex-1">
                        <input id="montant" name="montant" inputMode="decimal" required placeholder={((l.priceCents! * 0.85) / 100).toFixed(2).replace(".", ",")} className="field pr-8" />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-stone">€</span>
                      </div>
                      <button className="btn shrink-0">Envoyer</button>
                    </div>
                    <p className="mt-2 text-[12px] text-stone">
                      Minimum {euros(minOfferCents(l.priceCents!))}. Le vendeur a 48 h pour accepter, refuser ou te faire une contre-offre. Rien n&apos;est payé avant ton accord.
                    </p>
                  </form>
                </details>
              )}
              {canTrade && (
                <Link href={`/echanges/proposer/${l.id}`} className="btn-ghost w-full">
                  Proposer un échange
                </Link>
              )}
              {!mine && available && (
                <form action={startConversation}>
                  <input type="hidden" name="listingId" value={l.id} />
                  <button className="btn-ghost w-full">Écrire au vendeur</button>
                </form>
              )}
              {mine && sellerPending > 0 && (
                <Link href="/compte/offres" className="btn w-full bg-seal hover:bg-seal/90">
                  {sellerPending} offre{sellerPending > 1 ? "s" : ""} à traiter
                </Link>
              )}
              {mine && available && (
                <Link href={`/compte/annonces/${l.id}`} className="btn-ghost w-full">Modifier l&apos;annonce</Link>
              )}
              {mine && available && (
                <form action={removeListing}>
                  <input type="hidden" name="id" value={l.id} />
                  <button className="btn-danger w-full">Retirer l&apos;annonce</button>
                </form>
              )}
            </div>
            {canBuy && !stripeEnabled() && (
              <p className="mt-2 text-[11px] text-stone">Mode démo : aucun paiement réel n&apos;est effectué.</p>
            )}
            <div className="mt-4 border-t border-line pt-3 text-[13px]">
              <p className="flex items-center gap-1.5 font-extrabold"><Shield size={16} className="text-seal" /> Protégé par Hallyu Ready Protect</p>
              <ul className="mt-1.5 space-y-1 text-stone">
                <li>✓ Argent bloqué jusqu&apos;à ta confirmation de réception</li>
                <li>✓ Remboursé si le colis n&apos;arrive pas ou ne correspond pas</li>
                <li>✓ Point relais Mondial Relay, domicile ou main propre</li>
              </ul>
            </div>
            {l.mode !== "echange" && (
              <div className="mt-4 border-t border-line pt-3 text-[13px]">
                <p className="font-extrabold">Livraison</p>
                <ul className="mt-1.5 space-y-1.5">
                  {shipCfg.methods.relais && (
                    <li className="flex justify-between gap-3">
                      <span>Point relais {liveShip ? "" : shipCfg.relayCarrier}<span className="block text-[12px] text-stone">3 à 5 jours</span></span>
                      <span className="font-semibold">{liveShip ? "selon distance" : `dès ${euros(shipCfg.grid.relais[l.parcel as ParcelSize])}`}</span>
                    </li>
                  )}
                  {shipCfg.methods.domicile && (
                    <li className="flex justify-between gap-3">
                      <span>À domicile {liveShip ? "" : shipCfg.homeCarrier}<span className="block text-[12px] text-stone">2 à 3 jours</span></span>
                      <span className="font-semibold">{liveShip ? "selon distance" : `dès ${euros(shipCfg.grid.domicile[l.parcel as ParcelSize])}`}</span>
                    </li>
                  )}
                  {shipCfg.methods.main_propre && l.city && (
                    <li className="flex justify-between gap-3">
                      <span>Main propre à {cityBySlug(l.city)?.name ?? l.city}<span className="block text-[12px] text-stone">Paiement débloqué en scannant un QR code</span></span>
                      <span className="font-semibold">Gratuit</span>
                    </li>
                  )}
                </ul>
                <p className="mt-2 text-[12px] text-stone">Colis {parcelOf(l.parcel).label.toLowerCase()} · envoyé sous 5 jours avec numéro de suivi.</p>
              </div>
            )}
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-2 text-sm">
            <Info k="État" v={l.condition} />
            <Info k="Version" v={l.version ?? "—"} />
          </dl>

          {l.description && <p className="mt-5 whitespace-pre-line text-[15px] leading-relaxed">{l.description}</p>}

          <Link href={`/@${encodeURIComponent(l.sellerPseudo)}`} className="mt-6 flex items-center gap-3 rounded-[12px] border border-line px-4 py-3 hover:bg-muted">
            <Avatar src={l.sellerAvatar} name={l.sellerShopName ?? l.sellerPseudo} size={48} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-extrabold">{l.sellerShopName ?? `@${l.sellerPseudo}`}</span>
              <span className="block text-[12px] text-stone">
                @{l.sellerPseudo} · membre {timeAgo(l.sellerSince)}
              </span>
              {l.sellerVerified && <span className="mt-1 inline-block rounded-[4px] bg-jade/10 px-1.5 py-0.5 text-[11px] font-bold text-jade">Identité vérifiée</span>}
            </span>
            <span className="shrink-0 text-right text-[13px]">
              <span className="block font-bold">{rating.n ? `★ ${Number(rating.avg).toFixed(1)}` : "Nouveau"}</span>
              <span className="text-stone">{rating.n ? `${rating.n} avis` : "Voir la boutique"}</span>
            </span>
          </Link>

          {l.groupId && !mine && (
            <form action={addWish} className="mt-3">
              <input type="hidden" name="groupId" value={l.groupId} />
              {l.memberId && <input type="hidden" name="memberId" value={l.memberId} />}
              {l.albumId && <input type="hidden" name="albumId" value={l.albumId} />}
              <input type="hidden" name="retour" value={`/annonce/${l.id}`} />
              <button className="w-full rounded-lg border-2 border-dashed border-line px-3 py-2 text-sm font-bold hover:bg-card">
                M&apos;alerter des cartes similaires
              </button>
            </form>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            {!mine ? (
              <FavButton listingId={l.id} initial={myFav.length > 0} loggedIn={!!user} variant="big" count={favCount.n} />
            ) : (
              <span className="text-[13px] text-stone">♥ {favCount.n} fan{favCount.n > 1 ? "s" : ""} en favori</span>
            )}
            {!mine && user && (
              <details className="text-[13px]">
                <summary className="cursor-pointer text-stone underline">Signaler l&apos;annonce</summary>
                <form action={reportListing} className="mt-2 w-72 space-y-2 rounded-[10px] border border-line p-3">
                  <input type="hidden" name="listingId" value={l.id} />
                  <select name="reason" required className="field py-2 text-[14px]" defaultValue="">
                    <option value="" disabled>Motif…</option>
                    {REPORT_REASONS.map((r) => <option key={r}>{r}</option>)}
                  </select>
                  <textarea name="details" rows={2} maxLength={500} placeholder="Précisions (optionnel)" className="field text-[14px]" />
                  <button className="btn w-full py-2 text-[14px]">Envoyer le signalement</button>
                </form>
              </details>
            )}
          </div>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mt-12">
          <h2 className="stamp mb-4 text-[19px]">Autres annonces {l.groupName}</h2>
          <Grid items={similar} />
        </section>
      )}
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "pt-1 text-sm font-semibold" : ""}`}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div className="border border-line bg-card px-3 py-2">
      <dt className="text-[11px] font-bold text-stone">{k}</dt>
      <dd className="font-bold">{v}</dd>
    </div>
  );
}
