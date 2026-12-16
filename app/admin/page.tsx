import Link from "next/link";
import { count, desc, eq, gte, sql, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { disputes, listings, orders, reports, requests, trades, users } from "@/lib/schema";
import { euros, timeAgo } from "@/lib/format";
import { stripeEnabled } from "@/lib/stripe";
import { AdminTitle, Card, Kpi, Status, Table } from "@/components/AdminUI";

export const metadata = { title: "Tableau de bord" };

export default async function AdminHome() {
  const since = new Date(Date.now() - 7 * 86400000);
  const since14 = new Date(Date.now() - 14 * 86400000);
  const [[openReports], [pendingMod], [openDisputes], [held]] = await Promise.all([
    db.select({ n: count() }).from(reports).where(eq(reports.status, "open")),
    db.select({ n: count() }).from(listings).where(eq(listings.status, "pending")),
    db.select({ n: count() }).from(disputes).where(eq(disputes.status, "open")),
    db
      .select({ v: sql<number>`coalesce(sum(${orders.itemCents} + ${orders.feeCents} + ${orders.shippingCents} - ${orders.refundedCents}), 0)`.mapWith(Number), n: count() })
      .from(orders)
      .where(sql`${orders.status} in ('paid','shipped') and ${orders.releasedAt} is null`),
  ]);
  const [[u], [u7], [l], [l7], [o], [vol], [t], [r], latest, lastOrders, [fees], daily] = await Promise.all([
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
    db.select({ v: sum(orders.feeCents) }).from(orders).where(sql`${orders.status} in ('paid','shipped','delivered')`),
    db
      .select({ d: sql<string>`to_char(${listings.createdAt}, 'YYYY-MM-DD')`, n: count() })
      .from(listings)
      .where(gte(listings.createdAt, since14))
      .groupBy(sql`1`),
  ]);
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400000);
    const key = d.toISOString().slice(0, 10);
    return { key, label: d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }), n: daily.find((x) => x.d === key)?.n ?? 0 };
  });
  const maxDay = Math.max(...days.map((d) => d.n), 1);

  return (
    <div className="space-y-8">
      <AdminTitle title="Tableau de bord" sub="Vue d'ensemble de la marketplace" />
      {!stripeEnabled() && (
        <p className="rounded-[10px] bg-seal/10 px-4 py-3 text-[14px] font-semibold text-seal">
          Mode démo : Stripe n&apos;est pas configuré, les achats sont simulés.
        </p>
      )}
      {(pendingMod.n > 0 || openDisputes.n > 0 || held.n > 0) && (
        <div className="grid gap-2 sm:grid-cols-3">
          {pendingMod.n > 0 && (
            <Link href="/admin/moderation" className="rounded-[10px] bg-ink px-4 py-3 text-[14px] font-bold text-white">
              {pendingMod.n} annonce{pendingMod.n > 1 ? "s" : ""} à vérifier →
            </Link>
          )}
          {openDisputes.n > 0 && (
            <Link href="/admin/litiges" className="rounded-[10px] bg-seal px-4 py-3 text-[14px] font-bold text-white">
              {openDisputes.n} litige{openDisputes.n > 1 ? "s" : ""} ouvert{openDisputes.n > 1 ? "s" : ""} →
            </Link>
          )}
          {held.n > 0 && (
            <Link href="/admin/sequestre" className="rounded-[10px] bg-white px-4 py-3 text-[14px] font-bold">
              {euros(held.v)} en séquestre ({held.n}) →
            </Link>
          )}
        </div>
      )}
      {openReports.n > 0 && (
        <Link href="/admin/signalements" className="block rounded-[10px] bg-white px-4 py-3 text-[14px] font-bold text-seal">
          {openReports.n} signalement{openReports.n > 1 ? "s" : ""} à traiter →
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Inscrits" value={u.n} hint={`+${u7.n} cette semaine`} />
        <Kpi label="Annonces en ligne" value={l.n} hint={`+${l7.n} cette semaine`} />
        <Kpi label="Commandes" value={o.n} hint={`Volume ${euros(Number(vol.v ?? 0))}`} />
        <Kpi label="Échanges terminés" value={t.n} hint={`${r.n} recherches ouvertes`} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <h2 className="text-[17px] font-bold">Nouvelles annonces · 14 derniers jours</h2>
          <div className="mt-5 flex h-36 items-end gap-1.5">
            {days.map((d) => (
              <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-stone">{d.n || ""}</span>
                <div className={`w-full rounded-t-[3px] ${d.n ? "bg-seal" : "bg-muted"}`} style={{ height: `${Math.max(3, (d.n / maxDay) * 100)}px` }} />
                <span className="hidden text-[9px] text-stone sm:block">{d.label}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="text-[17px] font-bold">Revenus de la plateforme</h2>
          <p className="mt-3 text-[34px] font-extrabold leading-none tracking-[-0.04em]">{euros(Number(fees.v ?? 0))}</p>
          <p className="mt-1 text-[13px] text-stone">Hallyu Ready Protect encaissé (commandes payées)</p>
          <p className="mt-4 text-[13px] text-stone">Volume vendu : <strong className="text-ink">{euros(Number(vol.v ?? 0))}</strong></p>
        </Card>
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
