import Link from "next/link";
import { count, desc, eq, gte, sql, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, orders, requests, trades, users } from "@/lib/schema";
import { euros, timeAgo } from "@/lib/format";
import { stripeEnabled } from "@/lib/stripe";
import { AdminTitle, Card, Kpi, Status, Table } from "@/components/AdminUI";

export const metadata = { title: "Tableau de bord" };

export default async function AdminHome() {
  const since = new Date(Date.now() - 7 * 86400000);
  const [[u], [u7], [l], [l7], [o], [vol], [t], [r], latest, lastOrders] = await Promise.all([
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(users).where(gte(users.createdAt, since)),
    db.select({ n: count() }).from(listings).where(eq(listings.status, "active")),
    db.select({ n: count() }).from(listings).where(gte(listings.createdAt, since)),
    db.select({ n: count() }).from(orders).where(sql`${orders.status} <> 'cancelled'`),
    db.select({ v: sum(orders.itemCents) }).from(orders).where(sql`${orders.status} in ('paid','shipped','delivered')`),
    db.select({ n: count() }).from(trades).where(eq(trades.status, "completed")),
    db.select({ n: count() }).from(requests).where(eq(requests.status, "open")),
    db
      .select({ id: listings.id, title: listings.title, priceCents: listings.priceCents, status: listings.status, createdAt: listings.createdAt, seller: users.pseudo })
      .from(listings)
      .innerJoin(users, eq(users.id, listings.sellerId))
      .orderBy(desc(listings.createdAt))
      .limit(6),
    db
      .select({ id: orders.id, status: orders.status, item: orders.itemCents, fee: orders.feeCents, createdAt: orders.createdAt, title: listings.title })
      .from(orders)
      .innerJoin(listings, eq(listings.id, orders.listingId))
      .orderBy(desc(orders.createdAt))
      .limit(6),
  ]);

  return (
    <div className="space-y-8">
      <AdminTitle title="Tableau de bord" sub="Vue d'ensemble de la marketplace" />
      {!stripeEnabled() && (
        <p className="rounded-[10px] bg-seal/10 px-4 py-3 text-[14px] font-semibold text-seal">
          Mode démo : Stripe n&apos;est pas configuré, les achats sont simulés.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Inscrits" value={u.n} hint={`+${u7.n} cette semaine`} />
        <Kpi label="Annonces en ligne" value={l.n} hint={`+${l7.n} cette semaine`} />
        <Kpi label="Commandes" value={o.n} hint={`Volume ${euros(Number(vol.v ?? 0))}`} />
        <Kpi label="Échanges terminés" value={t.n} hint={`${r.n} recherches ouvertes`} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 2xl:grid-cols-2">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[17px] font-bold">Dernières annonces</h2>
            <Link href="/admin/annonces" className="text-[13px] font-semibold text-stone hover:text-ink">Tout voir →</Link>
          </div>
          <Table head={["Annonce", "Vendeur", "Prix", "Statut"]}>
            {latest.map((x) => (
              <tr key={x.id}>
                <td className="px-4 py-3"><Link href={`/annonce/${x.id}`} className="font-semibold hover:underline">{x.title}</Link><p className="text-[12px] text-stone">{timeAgo(x.createdAt)}</p></td>
                <td className="px-4 py-3">@{x.seller}</td>
                <td className="px-4 py-3">{x.priceCents ? euros(x.priceCents) : "Échange"}</td>
                <td className="px-4 py-3"><Status value={x.status} /></td>
              </tr>
            ))}
          </Table>
        </section>
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[17px] font-bold">Dernières commandes</h2>
            <Link href="/admin/commandes" className="text-[13px] font-semibold text-stone hover:text-ink">Tout voir →</Link>
          </div>
          {lastOrders.length === 0 ? (
            <Card><p className="text-[14px] text-stone">Aucune commande pour l&apos;instant.</p></Card>
          ) : (
            <Table head={["Commande", "Montant", "Frais", "Statut"]}>
              {lastOrders.map((x) => (
                <tr key={x.id}>
                  <td className="px-4 py-3"><span className="font-semibold">#{x.id}</span> {x.title}<p className="text-[12px] text-stone">{timeAgo(x.createdAt)}</p></td>
                  <td className="px-4 py-3">{euros(x.item)}</td>
                  <td className="px-4 py-3">{euros(x.fee)}</td>
                  <td className="px-4 py-3"><Status value={x.status} /></td>
                </tr>
              ))}
            </Table>
          )}
        </section>
      </div>
    </div>
  );
}
