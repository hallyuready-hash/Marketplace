import Link from "next/link";
import { alias } from "drizzle-orm/pg-core";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, reports, users } from "@/lib/schema";
import { timeAgo } from "@/lib/format";
import { adminResolveReport } from "@/app/actions";
import { AdminTitle, Card, Status, Table } from "@/components/AdminUI";

export const metadata = { title: "Signalements" };

export default async function AdminReports() {
  const seller = alias(users, "seller");
  const rows = await db
    .select({
      r: reports,
      title: listings.title,
      listingStatus: listings.status,
      reporter: users.pseudo,
      seller: seller.pseudo,
      total: sql<number>`(select count(*) from ${reports} x where x.listing_id = ${reports.listingId})`.mapWith(Number),
    })
    .from(reports)
    .innerJoin(listings, eq(listings.id, reports.listingId))
    .innerJoin(users, eq(users.id, reports.reporterId))
    .innerJoin(seller, eq(seller.id, listings.sellerId))
    .orderBy(sql`case when ${reports.status} = 'open' then 0 else 1 end`, desc(reports.createdAt))
    .limit(200);
  return (
    <div>
      <AdminTitle title="Signalements" sub="Annonces signalées par les fans : retire-les ou classe le signalement." />
      {rows.length === 0 ? (
        <Card><p className="text-[14px] text-stone">Aucun signalement.</p></Card>
      ) : (
        <Table head={["Annonce", "Motif", "Signalé par", "Statut", ""]}>
          {rows.map(({ r, title, listingStatus, reporter, seller, total }) => (
            <tr key={r.id} className={r.status === "open" ? "" : "opacity-60"}>
              <td className="px-4 py-3">
                <Link href={`/annonce/${r.listingId}`} className="font-semibold hover:underline">{title}</Link>
                <p className="text-[12px] text-stone">Vendeur @{seller} · <Status value={listingStatus} />{total > 1 ? ` · ${total} signalements` : ""}</p>
              </td>
              <td className="px-4 py-3 text-[13px]">
                <span className="font-semibold">{r.reason}</span>
                {r.details && <p className="text-stone">{r.details}</p>}
              </td>
              <td className="px-4 py-3 text-[13px]">@{reporter}<p className="text-stone">{timeAgo(r.createdAt)}</p></td>
              <td className="px-4 py-3 text-[13px] font-semibold">{r.status === "open" ? "À traiter" : r.status === "actioned" ? "Annonce retirée" : "Classé"}</td>
              <td className="px-4 py-3 text-right">
                {r.status === "open" && (
                  <div className="flex justify-end gap-2">
                    <form action={adminResolveReport}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="decision" value="retirer" />
                      <button className="rounded-[8px] bg-seal/10 px-3 py-1.5 text-[13px] font-bold text-seal">Retirer l&apos;annonce</button>
                    </form>
                    <form action={adminResolveReport}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="decision" value="classer" />
                      <button className="rounded-[8px] bg-muted px-3 py-1.5 text-[13px] font-bold">Classer</button>
                    </form>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
