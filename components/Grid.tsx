import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import ListingCard from "./ListingCard";
import type { CardListing } from "@/lib/queries";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { favorites } from "@/lib/schema";

/** Favoris de l'utilisateur connecté parmi une liste d'annonces */
export async function favoriteIds(ids: number[]) {
  const user = await currentUser();
  if (!user || !ids.length) return { user, set: new Set<number>() };
  const rows = await db
    .select({ id: favorites.listingId })
    .from(favorites)
    .where(and(eq(favorites.userId, user.id), inArray(favorites.listingId, ids)));
  return { user, set: new Set(rows.map((r) => r.id)) };
}

async function Grid({ items, empty = "Aucune annonce pour l'instant." }: { items: CardListing[]; empty?: string }) {
  if (!items.length)
    return (
      <div className="rounded-[12px] bg-muted px-4 py-10 text-center">
        <p className="font-bold">Rien ici pour l&apos;instant</p>
        <p className="mt-1 text-[13px] text-stone">{empty}</p>
        <Link href="/vendre" className="btn mt-4">Mettre une annonce</Link>
      </div>
    );
  const { user, set } = await favoriteIds(items.map((l) => l.id));
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {items.map((l) => (
        <ListingCard key={l.id} l={l} fav={set.has(l.id)} loggedIn={!!user} />
      ))}
    </div>
  );
}

Grid.Card = ListingCard;
export default Grid;
