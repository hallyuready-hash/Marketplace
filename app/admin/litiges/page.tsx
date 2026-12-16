import Link from "next/link";
import { alias } from "drizzle-orm/pg-core";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { disputes, listings, orders, users } from "@/lib/schema";
import { euros, timeAgo } from "@/lib/format";
import { DISPUTE_REASONS } from "@/lib/safety";
import { AdminTitle, Card, Status, Table } from "@/components/AdminUI";

export const dynamic = "force-dynamic";
export const metadata = { title: "Litiges" };
type SP = Promise<Record<string, string | undefined>>;

export default async function Disputes({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const all = sp.vue === "tous";
  const buyer = alias(users, "buyer");
  const seller = alias(users, "seller");
  const rows = await db
    .select({
      d: disputes,
      o: orders,
      title: listings.title,
      buyer: buyer.pseudo,
      seller: seller.pseudo,
      messages: sql<number>`(select count(*) from dispute_messages m where m.dispute_id = ${disputes.id})`.mapWith(Number),
    })
    .from(disputes)
    .innerJoin(orders, eq(orders.id, disputes.orderId))
    .innerJoin(listings, eq(listings.id, orders.listingId))
    .innerJoin(buyer, eq(buyer.id, orders.buyerId))
    .innerJoin(seller, eq(seller.id, orders.sellerId))
    .where(all ? undefined : eq(disputes.status, "open"))
    .orderBy(desc(disputes.createdAt))
    .limit(200);

  return (
    <div>
      <AdminTitle title="Litiges" sub="Problèmes signalés par les acheteurs : le paiement au vendeur est suspendu jusqu'à ta décision">
        <nav className="flex gap-2 text-[14px]">
          <Link href="/admin/litiges" className={`rounded-full px-3 py-1.5 font-semibold ${!all ? "bg-ink text-white" : "bg-white"}`}>Ouverts</Link>
          <Link href="/admin/litiges?vue=tous" className={`rounded-full px-3 py-1.5 font-semibold ${all ? "bg-ink text-white" : "bg-white"}`}>Tous</Link>
        </nav>
      </AdminTitle>
      {rows.length === 0 ? (
        <Card><p className="text-[14px] text-stone">{all ? "Aucun litige." : "Aucun litige ouvert. 👌"}</p></Card>
      ) : (
        <Table head={["Litige", "Motif", "Acheteur → vendeur", "Montant", "Messages", "Statut"]}>
          {rows.map(({ d, o, title, buyer, seller, messages }) => (
            <tr key={d.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/litiges/${d.id}`} className="font-semibold hover:underline">n° {d.id} · commande {o.id}</Link>
                <span className="block max-w-[220px] truncate text-[12px] text-stone">{title} · {timeAgo(d.createdAt)}</span>
              </td>
              <td className="px-4 py-3">{DISPUTE_REASONS[d.reason] ?? d.reason}</td>
              <td className="px-4 py-3 text-[13px]">@{buyer} → @{seller}</td>
              <td className="px-4 py-3">{euros(o.itemCents + o.feeCents + o.shippingCents)}</td>
              <td className="px-4 py-3">{messages}</td>
              <td className="px-4 py-3"><Status value={d.status} /></td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
