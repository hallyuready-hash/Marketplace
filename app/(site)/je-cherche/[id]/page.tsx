import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { albums, groups, listings, members, requestOffers, requests, users } from "@/lib/schema";
import { currentUser } from "@/lib/auth";
import { searchListings } from "@/lib/queries";
import { euros, timeAgo } from "@/lib/format";
import { closeRequest, offerOnRequest, respondOffer } from "@/app/actions";
import Flash from "@/components/Flash";
import Grid from "@/components/Grid";

export const dynamic = "force-dynamic";
type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;

const MODE_LABEL: Record<string, string> = { achat: "Achat", echange: "Échange", both: "Achat ou échange" };
const STATUS: Record<string, string> = { open: "Ouverte", fulfilled: "Trouvée", closed: "Fermée" };

async function load(id: number) {
  const rows = await db
    .select({
      r: requests,
      pseudo: users.pseudo,
      groupName: groups.name,
      groupSlug: groups.slug,
      color: groups.color,
      textColor: groups.textColor,
      memberName: members.name,
      albumTitle: albums.title,
    })
    .from(requests)
    .innerJoin(users, eq(users.id, requests.userId))
    .leftJoin(groups, eq(groups.id, requests.groupId))
    .leftJoin(members, eq(members.id, requests.memberId))
    .leftJoin(albums, eq(albums.id, requests.albumId))
    .where(eq(requests.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const x = await load(Number((await params).id));
  return x ? { title: `Je cherche : ${x.r.title}` } : {};
}

export default async function RequestPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const id = Number((await params).id);
  const sp = await searchParams;
  if (!id) notFound();
  const x = await load(id);
  if (!x) notFound();
  const { r } = x;
  const user = await currentUser();
  const mine = user?.id === r.userId;

  const [offers, matches, myListings] = await Promise.all([
    db
      .select({
        id: requestOffers.id,
        status: requestOffers.status,
        message: requestOffers.message,
        createdAt: requestOffers.createdAt,
        listingId: listings.id,
        title: listings.title,
        priceCents: listings.priceCents,
        condition: listings.condition,
        listingStatus: listings.status,
        seller: users.pseudo,
      })
      .from(requestOffers)
      .innerJoin(listings, eq(listings.id, requestOffers.listingId))
      .innerJoin(users, eq(users.id, requestOffers.sellerId))
      .where(eq(requestOffers.requestId, r.id))
      .orderBy(desc(requestOffers.createdAt)),
    // Annonces déjà en ligne qui correspondent
    x.groupSlug
      ? searchListings({
          groupe: x.groupSlug,
          membre: r.memberId ? String(r.memberId) : undefined,
          album: r.albumId ? String(r.albumId) : undefined,
          limit: 10,
        })
      : searchListings({ univers: r.universe, sous: r.subcategory, limit: 10 }),
    user && !mine
      ? db
          .select({ id: listings.id, title: listings.title, priceCents: listings.priceCents })
          .from(listings)
          .where(and(eq(listings.sellerId, user.id), eq(listings.status, "active")))
          .orderBy(desc(listings.createdAt))
      : Promise.resolve([]),
  ]);
  const existing = matches.filter((l) => l.sellerPseudo !== x.pseudo);
  const alreadyOffered = new Set(offers.map((o) => o.listingId));
  const prefill = new URLSearchParams({
    demande: String(r.id),
    universe: r.universe,
    subcategory: r.subcategory,
    ...(r.groupId ? { groupId: String(r.groupId) } : {}),
    ...(r.memberId ? { memberId: String(r.memberId) } : {}),
    ...(r.albumId ? { albumId: String(r.albumId) } : {}),
  });

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/je-cherche" className="text-[13px] font-semibold text-stone hover:text-ink">← Toutes les recherches</Link>
      <div className="mt-3">
        <Flash erreur={sp.erreur} ok={sp.ok === "demande" ? "demande" : sp.ok === "offre" ? "offre" : undefined} />
      </div>

      <section className="grid gap-6 border-b border-line pb-8 sm:grid-cols-[150px_1fr]">
        <div
          className="mx-auto grid aspect-pc w-[130px] place-items-center rounded-[10px] border-[3px] border-dashed text-center sm:w-full"
          style={{ borderColor: x.color ?? "#EBEBEB" }}
        >
          <span className="px-2">
            <span className="block text-[40px] font-extrabold leading-none" style={{ color: x.color ?? "#767676" }}>?</span>
            <span className="mt-1 block text-[12px] font-bold">{x.memberName ?? x.groupName ?? r.subcategory}</span>
          </span>
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-bold">
            <span className="rounded-[4px] bg-seal px-1.5 py-0.5 text-white">Je cherche</span>
            {x.groupName && (
              <span className="rounded-[4px] px-1.5 py-0.5" style={{ background: x.color ?? undefined, color: x.textColor ?? undefined }}>{x.groupName}</span>
            )}
            <span className="tag">{STATUS[r.status]}</span>
          </div>
          <h1 className="mt-3 text-[28px] font-extrabold leading-tight tracking-[-0.04em]">{r.title}</h1>
          <p className="mt-1 text-[13px] text-stone">
            {[x.albumTitle, r.version].filter(Boolean).join(" · ")} {x.albumTitle || r.version ? "·" : ""} par @{x.pseudo}, {timeAgo(r.createdAt)}
          </p>
          <dl className="mt-4 flex gap-6">
            <div>
              <dt className="text-[12px] text-stone">Budget max</dt>
              <dd className="text-[22px] font-extrabold">{r.budgetCents ? euros(r.budgetCents) : "—"}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-stone">Type</dt>
              <dd className="text-[16px] font-bold">{MODE_LABEL[r.mode]}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-stone">Offres</dt>
              <dd className="text-[16px] font-bold">{offers.length}</dd>
            </div>
          </dl>
          {r.description && <p className="mt-4 whitespace-pre-line text-[15px]">{r.description}</p>}
          {mine && r.status === "open" && (
            <form action={closeRequest} className="mt-4">
              <input type="hidden" name="requestId" value={r.id} />
              <button className="btn-ghost px-4 py-2 text-[14px]">Fermer ma recherche</button>
            </form>
          )}
        </div>
      </section>

      {/* Proposer une annonce (vendeurs) */}
      {!mine && r.status === "open" && (
        <section className="border-b border-line py-8">
          <h2 className="text-[19px] font-bold tracking-[-0.03em]">Tu l&apos;as ? Fais une offre</h2>
          {!user ? (
            <Link href={`/connexion?suite=${encodeURIComponent(`/je-cherche/${r.id}`)}`} className="btn mt-3">Se connecter pour proposer</Link>
          ) : (
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {myListings.length > 0 && (
                <form action={offerOnRequest} className="space-y-2 rounded-[12px] border border-line p-4">
                  <input type="hidden" name="requestId" value={r.id} />
                  <label className="label" htmlFor="listingId">Proposer une de mes annonces</label>
                  <select id="listingId" name="listingId" required className="field">
                    {myListings.filter((l) => !alreadyOffered.has(l.id)).map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}{l.priceCents ? ` · ${euros(l.priceCents)}` : ""}
                      </option>
                    ))}
                  </select>
                  <input name="message" maxLength={400} placeholder="Un mot (optionnel)" className="field" />
                  <button className="btn w-full">Envoyer l&apos;offre</button>
                </form>
              )}
              <Link href={`/vendre?${prefill}`} className="flex flex-col justify-center rounded-[12px] bg-muted p-4 hover:bg-line">
                <span className="font-bold">Créer l&apos;annonce et la proposer</span>
                <span className="text-[13px] text-stone">Le formulaire est pré-rempli avec ce que le fan cherche.</span>
              </Link>
            </div>
          )}
        </section>
      )}

      {/* Offres reçues */}
      <section className="border-b border-line py-8">
        <h2 className="text-[19px] font-bold tracking-[-0.03em]">Offres reçues</h2>
        {offers.length === 0 ? (
          <p className="mt-2 text-[14px] text-stone">Pas encore d&apos;offre. Les vendeurs concernés ont été prévenus.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-[12px] border border-line">
            {offers.map((o) => {
              const over = r.budgetCents && o.priceCents && o.priceCents > r.budgetCents;
              return (
                <li key={o.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <Link href={`/annonce/${o.listingId}`} className="font-bold hover:underline">{o.title}</Link>
                    <p className="text-[12px] text-stone">
                      @{o.seller} · {o.condition} · {timeAgo(o.createdAt)}
                    </p>
                    {o.message && <p className="mt-1 text-[14px]">« {o.message} »</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-[17px] font-extrabold">{o.priceCents ? euros(o.priceCents) : "Échange"}</p>
                    {over ? <p className="text-[11px] font-semibold text-alert">Au-dessus du budget</p> : null}
                    {o.status !== "pending" && <p className="text-[11px] font-semibold text-stone">{o.status === "accepted" ? "Retenue" : "Refusée"}</p>}
                  </div>
                  {mine && o.status === "pending" && r.status === "open" && (
                    <div className="flex w-full gap-2 sm:w-auto">
                      <form action={respondOffer} className="flex-1">
                        <input type="hidden" name="offerId" value={o.id} />
                        <input type="hidden" name="reponse" value="accepter" />
                        <button className="btn w-full px-4 py-2 text-[14px]">Retenir</button>
                      </form>
                      <form action={respondOffer}>
                        <input type="hidden" name="offerId" value={o.id} />
                        <input type="hidden" name="reponse" value="refuser" />
                        <button className="btn-ghost px-4 py-2 text-[14px]">Refuser</button>
                      </form>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Déjà en vente */}
      {existing.length > 0 && (
        <section className="py-8">
          <h2 className="mb-3 text-[19px] font-bold tracking-[-0.03em]">Déjà en vente</h2>
          <Grid items={existing} />
        </section>
      )}
    </div>
  );
}
