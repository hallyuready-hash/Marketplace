import Link from "next/link";
import type { Metadata } from "next";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { listings, requestOffers, wishes } from "@/lib/schema";
import { euros, timeAgo } from "@/lib/format";
import { modeLabel } from "@/lib/constants";
import { removeListing, updateListingPrice } from "@/app/actions";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mes annonces" };
type SP = Promise<Record<string, string | undefined>>;

const TABS: [string, string, string[]][] = [
  ["", "En ligne", ["active"]],
  ["verification", "En vérification", ["pending", "rejected"]],
  ["reservees", "Réservées", ["reserved"]],
  ["terminees", "Vendues / échangées", ["sold", "traded"]],
  ["retirees", "Retirées", ["removed"]],
];

export default async function MyListings({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/compte/annonces");
  const sp = await searchParams;
  const tab = TABS.find((t) => t[0] === (sp.onglet ?? "")) ?? TABS[0];
  const rows = await db
    .select({
      l: listings,
      // Fans dont la wishlist correspond à l'annonce : un bon indicateur de demande
      interest: sql<number>`(select count(*) from ${wishes} w where w.group_id = ${listings.groupId} and (w.member_id is null or w.member_id = ${listings.memberId}) and (w.album_id is null or w.album_id = ${listings.albumId}))`.mapWith(Number),
      offers: sql<number>`(select count(*) from ${requestOffers} o where o.listing_id = ${listings.id})`.mapWith(Number),
    })
    .from(listings)
    .where(and(eq(listings.sellerId, user.id), inArray(listings.status, tab[2])))
    .orderBy(desc(listings.createdAt));

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[28px] font-extrabold tracking-[-0.04em]">Mes annonces</h1>
        <Link href="/vendre" className="btn bg-seal px-4 py-2 text-[14px] hover:bg-seal">+ Nouvelle annonce</Link>
      </div>
      <Flash erreur={sp.erreur} ok={sp.ok} />
      <nav className="scroll-row mb-4 gap-2">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/compte/annonces${k ? `?onglet=${k}` : ""}`} className={`shrink-0 rounded-full border px-4 py-1.5 text-[14px] font-semibold ${tab[0] === k ? "border-ink bg-ink text-white" : "border-line"}`}>
            {label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="rounded-[12px] bg-muted px-4 py-10 text-center">
          <p className="font-bold">Aucune annonce ici</p>
          <Link href="/vendre" className="btn mt-4">Mettre un article en vente</Link>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-[12px] border border-line">
          {rows.map(({ l, interest, offers }) => (
            <li key={l.id} className="flex flex-wrap items-center gap-4 p-4">
              <Link href={`/annonce/${l.id}`} className="min-w-0 flex-1">
                <span className="block truncate font-bold hover:underline">{l.title}</span>
                <span className="block text-[12px] text-stone">
                  {modeLabel(l.mode)} · {l.condition} · publiée {timeAgo(l.createdAt)}
                </span>
                <span className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  {l.groupId && <span className="rounded bg-muted px-1.5 py-0.5">♥ {interest} fan{interest > 1 ? "s" : ""} intéressé{interest > 1 ? "s" : ""}</span>}
                  {offers > 0 && <span className="rounded bg-jade/10 px-1.5 py-0.5 text-jade">Proposée à {offers} recherche{offers > 1 ? "s" : ""}</span>}
                  {!l.images.length && <span className="rounded bg-seal/10 px-1.5 py-0.5 text-seal">Sans photo</span>}
                  {l.status === "pending" && <span className="rounded bg-ink px-1.5 py-0.5 text-white">En vérification</span>}
                  {l.status === "rejected" && <span className="rounded bg-alert/10 px-1.5 py-0.5 text-alert">Refusée : {l.moderationNote}</span>}
                </span>
              </Link>
              {l.status === "active" && l.mode !== "echange" ? (
                <form action={updateListingPrice} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={l.id} />
                  <input name="price" defaultValue={((l.priceCents ?? 0) / 100).toFixed(2).replace(".", ",")} inputMode="decimal" className="field w-24 py-2 text-right font-bold" aria-label="Prix" />
                  <button className="rounded-[8px] bg-muted px-3 py-2 text-[13px] font-bold hover:bg-line">Modifier</button>
                </form>
              ) : (
                <span className="font-bold">{l.priceCents ? euros(l.priceCents) : "Échange"}</span>
              )}
              {l.status === "active" && (
                <Link href={`/compte/annonces/${l.id}`} className="text-[13px] font-semibold underline">Modifier</Link>
              )}
              {l.status === "active" && (
                <form action={removeListing}>
                  <input type="hidden" name="id" value={l.id} />
                  <button className="text-[13px] font-semibold text-stone underline hover:text-seal">Retirer</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
