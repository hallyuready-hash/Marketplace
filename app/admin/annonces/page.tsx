import Link from "next/link";
import { and, desc, eq, ilike, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, users } from "@/lib/schema";
import { euros, timeAgo } from "@/lib/format";
import { universeBySlug } from "@/lib/constants";
import { adminSetListingStatus } from "@/app/actions";
import { AdminTitle, Status, Table } from "@/components/AdminUI";

export const metadata = { title: "Annonces" };
type SP = Promise<Record<string, string | undefined>>;

export default async function AdminListings({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const where: SQL[] = [];
  if (sp.statut) where.push(eq(listings.status, sp.statut));
  if (sp.q) where.push(ilike(listings.title, `%${sp.q}%`));
  const rows = await db
    .select({ id: listings.id, title: listings.title, universe: listings.universe, subcategory: listings.subcategory, priceCents: listings.priceCents, status: listings.status, official: listings.official, createdAt: listings.createdAt, seller: users.pseudo })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.sellerId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(listings.createdAt))
    .limit(200);

  return (
    <div>
      <AdminTitle title="Annonces" sub="Modération : retire une annonce qui enfreint les règles, le vendeur est prévenu." />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Rechercher un titre" className="field max-w-xs bg-white py-2" />
        <select name="statut" defaultValue={sp.statut ?? ""} className="field w-auto bg-white py-2">
          <option value="">Tous les statuts</option>
          <option value="active">En ligne</option>
          <option value="reserved">Réservées</option>
          <option value="sold">Vendues</option>
          <option value="traded">Échangées</option>
          <option value="removed">Retirées</option>
        </select>
        <button className="btn-ink px-4 py-2">Filtrer</button>
      </form>
      <Table head={["Annonce", "Catégorie", "Vendeur", "Prix", "Statut", ""]}>
        {rows.map((x) => (
          <tr key={x.id}>
            <td className="px-4 py-3">
              <Link href={`/annonce/${x.id}`} className="font-semibold hover:underline">{x.title}</Link>
              <p className="text-[12px] text-stone">#{x.id} · {timeAgo(x.createdAt)} · {x.official ? "officiel" : "non officiel"}</p>
            </td>
            <td className="px-4 py-3 text-[13px]">{universeBySlug(x.universe)?.short} · {x.subcategory}</td>
            <td className="px-4 py-3">@{x.seller}</td>
            <td className="px-4 py-3">{x.priceCents ? euros(x.priceCents) : "Échange"}</td>
            <td className="px-4 py-3"><Status value={x.status} /></td>
            <td className="px-4 py-3 text-right">
              {(x.status === "active" || x.status === "removed") && (
                <form action={adminSetListingStatus}>
                  <input type="hidden" name="id" value={x.id} />
                  <input type="hidden" name="status" value={x.status === "active" ? "removed" : "active"} />
                  <button className={`rounded-[8px] px-3 py-1.5 text-[13px] font-bold ${x.status === "active" ? "bg-seal/10 text-seal" : "bg-jade/10 text-jade"}`}>
                    {x.status === "active" ? "Retirer" : "Remettre en ligne"}
                  </button>
                </form>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
