import Link from "next/link";
import type { Metadata } from "next";
import { desc, eq, inArray, or } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { listings, reviews, trades, users } from "@/lib/schema";
import { cancelTrade, leaveReview, respondTrade, tradeReceived, tradeTracking } from "@/app/actions";
import { timeAgo } from "@/lib/format";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mes échanges" };
type SP = Promise<Record<string, string | undefined>>;

const STATUS: Record<string, [string, string]> = {
  proposed: ["En attente", "bg-card"],
  accepted: ["Accepté · envois en cours", "bg-jade text-white"],
  refused: ["Refusé", "bg-hanji"],
  cancelled: ["Annulé", "bg-hanji"],
  completed: ["Terminé", "bg-cobalt text-white"],
};

export default async function TradesPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/echanges");
  const sp = await searchParams;
  const ts = await db
    .select()
    .from(trades)
    .where(or(eq(trades.proposerId, user.id), eq(trades.receiverId, user.id)))
    .orderBy(desc(trades.createdAt))
    .limit(100);

  const listingIds = Array.from(new Set(ts.flatMap((t) => [t.targetListingId, ...t.offeredListingIds])));
  const userIds = Array.from(new Set(ts.flatMap((t) => [t.proposerId, t.receiverId])));
  const [ls, us, myReviews] = await Promise.all([
    listingIds.length ? db.select({ id: listings.id, title: listings.title }).from(listings).where(inArray(listings.id, listingIds)) : [],
    userIds.length ? db.select({ id: users.id, pseudo: users.pseudo }).from(users).where(inArray(users.id, userIds)) : [],
    db.select({ tradeId: reviews.tradeId }).from(reviews).where(eq(reviews.authorId, user.id)),
  ]);
  const title = (id: number) => ls.find((l) => l.id === id)?.title ?? `#${id}`;
  const pseudo = (id: number) => us.find((u) => u.id === id)?.pseudo ?? "?";
  const reviewed = new Set(myReviews.map((r) => r.tradeId));

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="stamp text-[26px]">Mes échanges</h1>
      <p className="mb-5 mt-1 text-sm text-stone">
        Chacun envoie avec un suivi. L&apos;échange se valide quand les deux colis sont arrivés.
      </p>
      <Flash erreur={sp.erreur} ok={sp.ok} />

      {ts.length === 0 && (
        <div className="border-2 border-dashed border-line px-4 py-8 text-center text-sm">
          Aucun échange pour l&apos;instant. Cherche une annonce marquée « Échange ».
          <div className="mt-4">
            <Link href="/recherche?mode=echange" className="btn">Voir les cartes à échanger</Link>
          </div>
        </div>
      )}

      <ul className="space-y-4">
        {ts.map((t) => {
          const iAmProposer = t.proposerId === user.id;
          const other = iAmProposer ? t.receiverId : t.proposerId;
          const myTracking = iAmProposer ? t.proposerTracking : t.receiverTracking;
          const theirTracking = iAmProposer ? t.receiverTracking : t.proposerTracking;
          const iReceived = iAmProposer ? t.proposerReceived : t.receiverReceived;
          const [label, cls] = STATUS[t.status] ?? [t.status, "bg-card"];
          return (
            <li key={t.id} id={`t${t.id}`} className="panel p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-stone">
                  #{t.id} · avec @{pseudo(other)} · {timeAgo(t.createdAt)}
                </p>
                <span className={`border border-line px-2 py-0.5 text-[12px] font-bold ${cls}`}>{label}</span>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                <div className="border border-line bg-muted p-2">
                  <p className="text-[11px] font-bold text-stone">{iAmProposer ? "Tu donnes" : `@${pseudo(other)} donne`}</p>
                  {t.offeredListingIds.map((id) => (
                    <Link key={id} href={`/annonce/${id}`} className="block truncate text-sm font-bold underline-offset-2 hover:underline">{title(id)}</Link>
                  ))}
                </div>
                <span className="text-center font-display text-2xl">⇄</span>
                <div className="border border-line bg-muted p-2">
                  <p className="text-[11px] font-bold text-stone">{iAmProposer ? "Tu reçois" : "Tu donnes"}</p>
                  <Link href={`/annonce/${t.targetListingId}`} className="block truncate text-sm font-bold hover:underline">{title(t.targetListingId)}</Link>
                </div>
              </div>
              {t.message && <p className="mt-3 border-l-4 border-line pl-3 text-sm italic">{t.message}</p>}

              {t.status === "proposed" && !iAmProposer && (
                <div className="mt-4 flex gap-2">
                  <form action={respondTrade}>
                    <input type="hidden" name="tradeId" value={t.id} />
                    <input type="hidden" name="reponse" value="accepter" />
                    <button className="btn">Accepter</button>
                  </form>
                  <form action={respondTrade}>
                    <input type="hidden" name="tradeId" value={t.id} />
                    <input type="hidden" name="reponse" value="refuser" />
                    <button className="btn-ghost">Refuser</button>
                  </form>
                </div>
              )}
              {t.status === "proposed" && iAmProposer && (
                <form action={cancelTrade} className="mt-4">
                  <input type="hidden" name="tradeId" value={t.id} />
                  <button className="btn-ghost">Annuler ma proposition</button>
                </form>
              )}

              {t.status === "accepted" && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="border border-line bg-muted p-3">
                    <p className="text-[11px] font-bold text-stone">Mon envoi</p>
                    {myTracking ? (
                      <p className="text-sm font-semibold">✓ {myTracking}</p>
                    ) : (
                      <form action={tradeTracking} className="mt-1 flex gap-2">
                        <input type="hidden" name="tradeId" value={t.id} />
                        <input name="tracking" required placeholder="N° de suivi" className="field py-1.5 text-sm" />
                        <button className="btn-ink px-3 py-1.5">OK</button>
                      </form>
                    )}
                  </div>
                  <div className="border border-line bg-muted p-3">
                    <p className="text-[11px] font-bold text-stone">Son envoi</p>
                    <p className="text-sm font-semibold">{theirTracking ?? "En attente…"}</p>
                    {theirTracking && !iReceived && (
                      <form action={tradeReceived} className="mt-2">
                        <input type="hidden" name="tradeId" value={t.id} />
                        <button className="btn w-full py-1.5">J&apos;ai bien reçu</button>
                      </form>
                    )}
                    {iReceived && <p className="mt-1 text-xs font-bold">✓ Réception confirmée</p>}
                  </div>
                </div>
              )}

              {t.status === "completed" && !reviewed.has(t.id) && (
                <form action={leaveReview} className="mt-4 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="tradeId" value={t.id} />
                  <select name="rating" defaultValue="5" className="field w-auto py-1.5" aria-label="Note">
                    {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
                  </select>
                  <input name="comment" placeholder="Un mot sur l'échange" className="field flex-1 py-1.5" />
                  <button className="btn-ink px-3 py-1.5">Noter</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
