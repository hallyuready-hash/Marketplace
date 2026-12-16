import Link from "next/link";
import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { favorites, listings } from "@/lib/schema";
import { searchListings, type CardListing } from "@/lib/queries";
import Grid from "@/components/Grid";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mes favoris" };

export default async function FavoritesPage() {
  const user = await requireUser("/favoris");
  const favs = await db
    .select({ id: favorites.listingId, status: listings.status })
    .from(favorites)
    .innerJoin(listings, eq(listings.id, favorites.listingId))
    .where(eq(favorites.userId, user.id))
    .orderBy(desc(favorites.createdAt));
  const activeIds = favs.filter((f) => f.status === "active").map((f) => f.id);
  const all: CardListing[] = activeIds.length ? await searchListings({ ids: activeIds, limit: 500 }) : [];
  const items = activeIds.map((id) => all.find((l) => l.id === id)).filter((x): x is CardListing => !!x);
  const gone = favs.length - items.length;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.04em]">Mes favoris</h1>
          <p className="text-[14px] text-stone">Tu es prévenu·e dès qu&apos;un favori baisse de prix.</p>
        </div>
        <Link href="/wishlist" className="btn-ghost px-4 py-2 text-[14px]">Ma wishlist de cartes</Link>
      </div>
      <Grid items={items} empty="Clique sur le cœur d'une annonce pour la retrouver ici." />
      {gone > 0 && <p className="mt-6 text-[13px] text-stone">{gone} favori{gone > 1 ? "s ne sont" : " n'est"} plus disponible{gone > 1 ? "s" : ""} (vendu ou retiré).</p>}
    </div>
  );
}
