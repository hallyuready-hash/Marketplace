import { desc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, users } from "@/lib/schema";
import { timeAgo } from "@/lib/format";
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
      active: sql<number>`(select count(*) from ${listings} l where l.seller_id = ${users.id} and l.status = 'active')`.mapWith(Number),
    })
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(300);
  return (
    <div>
      <AdminTitle title="Utilisateurs" sub={`${rows.length} comptes`} />
      <Table head={["Pseudo", "E-mail", "Annonces en ligne", "Paiements", "Inscription"]}>
        {rows.map((u) => (
          <tr key={u.id}>
            <td className="px-4 py-3 font-semibold">@{u.pseudo}</td>
            <td className="px-4 py-3 text-[13px]">{u.email}</td>
            <td className="px-4 py-3">{u.active}</td>
            <td className="px-4 py-3 text-[13px]">{u.stripe ? "Activés" : "Non activés"}</td>
            <td className="px-4 py-3 text-[13px] text-stone">{timeAgo(u.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
