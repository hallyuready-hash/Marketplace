import Link from "next/link";
import type { Metadata } from "next";
import { desc, eq, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { albums, groups, listings, members, wishes } from "@/lib/schema";
import { getCatalog } from "@/lib/queries";
import { addWish, removeWish } from "@/app/actions";
import CatalogPicker from "@/components/CatalogPicker";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ma wishlist" };
type SP = Promise<Record<string, string | undefined>>;

export default async function WishlistPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/wishlist");
  const sp = await searchParams;
  const [catalog, rows] = await Promise.all([
    getCatalog(),
    db
      .select({
        id: wishes.id,
        groupId: wishes.groupId,
        memberId: wishes.memberId,
        albumId: wishes.albumId,
        version: wishes.version,
        groupName: groups.name,
        groupSlug: groups.slug,
        color: groups.color,
        textColor: groups.textColor,
        memberName: members.name,
        albumTitle: albums.title,
        matches: sql<number>`(
          select count(*) from ${listings} l
          where l.status = 'active' and l.group_id = ${wishes.groupId}
          and l.seller_id <> ${user.id}
          and (${wishes.memberId} is null or l.member_id = ${wishes.memberId})
          and (${wishes.albumId} is null or l.album_id = ${wishes.albumId})
        )`.mapWith(Number),
      })
      .from(wishes)
      .innerJoin(groups, eq(groups.id, wishes.groupId))
      .leftJoin(members, eq(members.id, wishes.memberId))
      .leftJoin(albums, eq(albums.id, wishes.albumId))
      .where(eq(wishes.userId, user.id))
      .orderBy(desc(wishes.createdAt)),
  ]);

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_360px]">
      <div>
        <h1 className="stamp text-[26px]">Ma wishlist</h1>
        <p className="mb-5 mt-1 text-sm text-stone">On te prévient dès qu&apos;une carte correspondante est mise en vente.</p>
        <Flash erreur={sp.erreur} ok={sp.ok} />
        {rows.length === 0 ? (
          <p className="border-2 border-dashed border-line px-4 py-8 text-center text-sm">
            Ta wishlist est vide. Ajoute la carte qui te manque →
          </p>
        ) : (
          <ul className="space-y-2">
            {rows.map((w) => {
              const q = new URLSearchParams({
                ...(w.memberId ? { membre: String(w.memberId) } : {}),
                ...(w.albumId ? { album: String(w.albumId) } : {}),
                ...(w.version ? { version: w.version } : {}),
              });
              return (
                <li key={w.id} className="flex items-center gap-3 border border-line bg-card p-2 shadow-glow-sm">
                  <span className="grid h-16 w-11 shrink-0 place-items-center border border-line font-display text-xs" style={{ background: w.color, color: w.textColor }}>
                    {w.groupName.slice(0, 3)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold">
                      {w.memberName ?? "Tout le groupe"} · {w.groupName}
                    </p>
                    <p className="truncate text-[11px] text-stone">
                      {[w.albumTitle ?? "Toutes ères", w.version].filter(Boolean).join(" · ")}
                    </p>
                    <Link href={`/groupe/${w.groupSlug}?${q}`} className="text-xs font-semibold underline">
                      {w.matches > 0 ? `${w.matches} annonce${w.matches > 1 ? "s" : ""} dispo →` : "Aucune pour l'instant"}
                    </Link>
                  </div>
                  <form action={removeWish}>
                    <input type="hidden" name="id" value={w.id} />
                    <button aria-label="Retirer" className="border border-line px-2 py-1 text-xs hover:bg-alert hover:text-white">✕</button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <aside className="panel h-fit p-4">
        <h2 className="stamp text-[17px]">Ajouter une carte</h2>
        <form action={addWish} className="mt-3 space-y-3">
          <CatalogPicker groups={catalog.groups} members={catalog.members} albums={catalog.albums} required />
          <button className="btn w-full">♥ Ajouter à ma wishlist</button>
        </form>
      </aside>
    </div>
  );
}
