import Link from "next/link";
import { listRequests } from "@/lib/queries";
import { euros, timeAgo } from "@/lib/format";
import { adminCloseRequest } from "@/app/actions";
import { AdminTitle, Status, Table } from "@/components/AdminUI";

export const metadata = { title: "Recherches" };

export default async function AdminRequests() {
  const rows = await listRequests({ status: "all", limit: 200 });
  return (
    <div>
      <AdminTitle title="Recherches « Je cherche »" sub="Ce que les fans demandent : utile pour savoir quoi mettre en avant." />
      <Table head={["Recherche", "Fan", "Budget", "Offres", "Statut", ""]}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="px-4 py-3"><Link href={`/je-cherche/${r.id}`} className="font-semibold hover:underline">{r.title}</Link><p className="text-[12px] text-stone">{r.groupName ?? r.subcategory} · {timeAgo(r.createdAt)}</p></td>
            <td className="px-4 py-3">@{r.pseudo}</td>
            <td className="px-4 py-3">{r.budgetCents ? euros(r.budgetCents) : "—"}</td>
            <td className="px-4 py-3">{r.offers}</td>
            <td className="px-4 py-3"><Status value={r.status} /></td>
            <td className="px-4 py-3 text-right">
              {r.status === "open" && (
                <form action={adminCloseRequest}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="rounded-[8px] bg-muted px-3 py-1.5 text-[13px] font-bold">Fermer</button>
                </form>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
