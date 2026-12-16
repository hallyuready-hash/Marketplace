import { desc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, users } from "@/lib/schema";
import { euros, timeAgo } from "@/lib/format";
import { AdminTitle, Table } from "@/components/AdminUI";

export const metadata = { title: "Utilisateurs" };

export default async function AdminUsers() {
  const rows = await db
    .select({
      id: users.id,
      pseudo: users.pseudo,
      email: users.email,
      createdAt: users.createdAt,
      stripe: users.stripeOnboarded,
      newsletter: users.newsletter,
      wallet: sql<number>`(select coalesce(sum(w.amount_cents), 0) from wallet_entries w where w.user_id = ${users.id})`.mapWith(Number),
      active: sql<number>`(select count(*) from ${listings} l where l.seller_id = ${users.id} and l.status = 'active')`.mapWith(Number),
    })
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(300);
  return (
    <div>
      <AdminTitle title="Utilisateurs" sub={`${rows.length} comptes · ${rows.filter((u) => u.newsletter).length} abonnés à la newsletter`}>
        <a href="/api/admin/newsletter" className="btn">Exporter les abonnés (CSV)</a>
      </AdminTitle>
      <Table head={["Pseudo", "E-mail", "Annonces en ligne", "Wallet", "Paiements", "Newsletter", "Inscription"]}>
        {rows.map((u) => (
          <tr key={u.id}>
            <td className="px-4 py-3 font-semibold">@{u.pseudo}</td>
            <td className="px-4 py-3 text-[13px]">{u.email}</td>
            <td className="px-4 py-3">{u.active}</td>
            <td className="px-4 py-3">{euros(u.wallet)}</td>
            <td className="px-4 py-3 text-[13px]">{u.stripe ? "Activés" : "Non activés"}</td>
            <td className="px-4 py-3 text-[13px]">{u.newsletter ? "Oui" : "—"}</td>
            <td className="px-4 py-3 text-[13px] text-stone">{timeAgo(u.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
