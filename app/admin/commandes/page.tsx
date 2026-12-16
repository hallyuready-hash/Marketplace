import Link from "next/link";
import { alias } from "drizzle-orm/pg-core";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, orders, users } from "@/lib/schema";
import { euros, timeAgo } from "@/lib/format";
import { AdminTitle, Card, Status, Table } from "@/components/AdminUI";

export const metadata = { title: "Commandes" };

export default async function AdminOrders() {
  const buyer = alias(users, "buyer");
  const seller = alias(users, "seller");
  const rows = await db
    .select({ o: orders, title: listings.title, buyer: buyer.pseudo, seller: seller.pseudo })
    .from(orders)
    .innerJoin(listings, eq(listings.id, orders.listingId))
    .innerJoin(buyer, eq(buyer.id, orders.buyerId))
    .innerJoin(seller, eq(seller.id, orders.sellerId))
    .orderBy(desc(orders.createdAt))
    .limit(200);
  return (
    <div>
      <AdminTitle title="Commandes" sub="Suivi des paiements, envois et réceptions" />
      {rows.length === 0 ? (
        <Card><p className="text-[14px] text-stone">Aucune commande pour l&apos;instant.</p></Card>
      ) : (
        <Table head={["Commande", "Acheteur → vendeur", "Article", "Frais", "Suivi", "Statut"]}>
          {rows.map(({ o, title, buyer, seller }) => (
            <tr key={o.id}>
              <td className="px-4 py-3"><Link href={`/annonce/${o.listingId}`} className="font-semibold hover:underline">#{o.id} {title}</Link><p className="text-[12px] text-stone">{timeAgo(o.createdAt)}{o.demo ? " · démo" : ""}</p></td>
              <td className="px-4 py-3">@{buyer} → @{seller}</td>
              <td className="px-4 py-3">{euros(o.itemCents)}</td>
              <td className="px-4 py-3">{euros(o.feeCents)}</td>
              <td className="px-4 py-3 text-[13px]">{o.tracking ?? "—"}</td>
              <td className="px-4 py-3"><Status value={o.status} /></td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
