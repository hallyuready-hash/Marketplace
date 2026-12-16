import Link from "next/link";
import type { Metadata } from "next";
import { and, desc, eq, ne } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { listings, orders, reviews, users } from "@/lib/schema";
import { confirmDelivery, leaveReview, markShipped } from "@/app/actions";
import { euros, timeAgo } from "@/lib/format";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Achats et ventes" };
type SP = Promise<Record<string, string | undefined>>;

const STATUS: Record<string, string> = {
  pending: "Paiement en cours",
  paid: "Payé · à expédier",
  shipped: "Expédié",
  delivered: "Reçu · terminé",
  cancelled: "Annulé",
};

export default async function OrdersPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/commandes");
  const sp = await searchParams;
  const ventes = sp.vue === "ventes";

  const rows = await db
    .select({
      o: orders,
      title: listings.title,
      other: users.pseudo,
    })
    .from(orders)
    .innerJoin(listings, eq(listings.id, orders.listingId))
    .innerJoin(users, eq(users.id, ventes ? orders.buyerId : orders.sellerId))
    .where(and(eq(ventes ? orders.sellerId : orders.buyerId, user.id), ne(orders.status, "cancelled")))
    .orderBy(desc(orders.createdAt))
    .limit(100);
  const mine = await db.select({ orderId: reviews.orderId }).from(reviews).where(eq(reviews.authorId, user.id));
  const reviewed = new Set(mine.map((r) => r.orderId));

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="stamp text-[26px]">{ventes ? "Mes ventes" : "Mes achats"}</h1>
      <div className="my-4 flex gap-2">
        <Link href="/commandes" className={`rounded-full px-4 py-1.5 text-sm font-bold ${!ventes ? "bg-ink text-hanji" : "border border-line bg-card text-ink/85"}`}>Achats</Link>
        <Link href="/commandes?vue=ventes" className={`rounded-full px-4 py-1.5 text-sm font-bold ${ventes ? "bg-ink text-hanji" : "border border-line bg-card text-ink/85"}`}>Ventes</Link>
      </div>
      <Flash erreur={sp.erreur} ok={sp.ok} />

      {rows.length === 0 && (
        <p className="border-2 border-dashed border-line px-4 py-8 text-center text-sm">Rien ici pour l&apos;instant.</p>
      )}

      <ul className="space-y-3">
        {rows.map(({ o, title, other }) => (
          <li key={o.id} className="panel p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <Link href={`/annonce/${o.listingId}`} className="font-extrabold hover:underline">{title}</Link>
                <p className="text-xs text-stone">
                  #{o.id} · {ventes ? "acheteur" : "vendeur"} @{other} · {timeAgo(o.createdAt)}
                  {o.demo && " · démo"}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold">
                  {euros(ventes ? o.itemCents + o.shippingCents : o.itemCents + o.feeCents + o.shippingCents)}
                </p>
                <span className="tag">{STATUS[o.status] ?? o.status}</span>
              </div>
            </div>
            {o.tracking && <p className="mt-2 text-xs">Suivi : {o.tracking}</p>}

            {ventes && o.status === "paid" && (
              <form action={markShipped} className="mt-3 flex gap-2">
                <input type="hidden" name="orderId" value={o.id} />
                <input name="tracking" required placeholder="N° de suivi du colis" className="field py-1.5 text-sm" />
                <button className="btn-ink px-3 py-1.5">Expédié</button>
              </form>
            )}
            {ventes && o.status === "shipped" && (
              <p className="mt-2 text-xs text-stone">Le paiement te sera versé dès que l&apos;acheteur confirme la réception.</p>
            )}
            {!ventes && o.status === "paid" && (
              <p className="mt-2 text-xs text-stone">Le vendeur prépare ton colis. Ton argent est bloqué en attendant.</p>
            )}
            {!ventes && o.status === "shipped" && (
              <form action={confirmDelivery} className="mt-3">
                <input type="hidden" name="orderId" value={o.id} />
                <button className="btn w-full">J&apos;ai reçu l&apos;article, tout est OK</button>
                <p className="mt-1 text-[11px] text-stone">Un problème ? Ne confirme pas et contacte le support.</p>
              </form>
            )}
            {o.status === "delivered" && !reviewed.has(o.id) && (
              <form action={leaveReview} className="mt-3 flex flex-wrap items-center gap-2">
                <input type="hidden" name="orderId" value={o.id} />
                <select name="rating" defaultValue="5" className="field w-auto py-1.5" aria-label="Note">
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
                </select>
                <input name="comment" placeholder="Un avis ?" className="field flex-1 py-1.5" />
                <button className="btn-ink px-3 py-1.5">Noter</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
