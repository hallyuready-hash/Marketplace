import Link from "next/link";
import { euros, timeAgo } from "@/lib/format";

export type RequestRow = {
  id: number;
  title: string;
  subcategory: string;
  mode: string;
  budgetCents: number | null;
  status: string;
  createdAt: Date;
  pseudo: string;
  groupName: string | null;
  color: string | null;
  textColor: string | null;
  hangul: string | null;
  offers: number;
};

const MODE_LABEL: Record<string, string> = { achat: "Achat", echange: "Échange", both: "Achat ou échange" };

/** Carte d'une recherche « Je cherche » : ce que le fan veut, son budget, le nombre d'offres */
export default function RequestCard({ r }: { r: RequestRow }) {
  return (
    <Link href={`/je-cherche/${r.id}`} className="flex gap-3 rounded-[12px] border border-line p-3 hover:border-ink">
      <span
        className="grid h-[72px] w-[48px] shrink-0 place-items-center rounded-[6px] border-2 border-dashed font-hangul text-[13px]"
        style={{ borderColor: r.color ?? "#EBEBEB", color: r.color ?? "#767676" }}
      >
        ?
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[12px] font-bold">
          <span className="rounded-[4px] bg-seal px-1.5 py-px text-white">Je cherche</span>
          {r.groupName && <span className="truncate">{r.groupName}</span>}
        </span>
        <span className="mt-1 line-clamp-1 block text-[14px] font-bold">{r.title}</span>
        <span className="block text-[12px] text-stone">
          {MODE_LABEL[r.mode] ?? r.mode} · @{r.pseudo} · {timeAgo(r.createdAt)}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-[11px] text-stone">Budget</span>
        <span className="block text-[15px] font-bold">{r.budgetCents ? euros(r.budgetCents) : "—"}</span>
        <span className="mt-1 block text-[11px] font-semibold text-jade">
          {r.offers} offre{r.offers > 1 ? "s" : ""}
        </span>
      </span>
    </Link>
  );
}
