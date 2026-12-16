import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "./db";
import { listings, offers, users } from "./schema";

export const OFFER_HOURS = 48;
/** Offre minimale : 40 % du prix affiché */
export const MIN_OFFER_RATIO = 0.4;

export type OfferRow = typeof offers.$inferSelect;

export const finalCents = (o: Pick<OfferRow, "amountCents" | "counterCents">) => o.counterCents ?? o.amountCents;
export const expired = (o: Pick<OfferRow, "expiresAt" | "status">) =>
  ["pending", "countered", "accepted"].includes(o.status) && o.expiresAt.getTime() < Date.now();
export const minOfferCents = (price: number) => Math.ceil((price * MIN_OFFER_RATIO) / 10) * 10;
export const offerExpiry = () => new Date(Date.now() + OFFER_HOURS * 3600 * 1000);

/** Parse « 12,50 » ou « 12.5 » ou « 12 » → centimes */
export function parseEuros(v: string): number | null {
  const m = v.replace(/\s|€/g, "").replace(",", ".").match(/^\d{1,5}(\.\d{1,2})?$/);
  return m ? Math.round(parseFloat(m[0]) * 100) : null;
}

/** Offre en cours de l'acheteur sur une annonce (la plus récente, non expirée) */
export async function myOfferOn(listingId: number, buyerId: number) {
  const [o] = await db
    .select()
    .from(offers)
    .where(and(eq(offers.listingId, listingId), eq(offers.buyerId, buyerId), inArray(offers.status, ["pending", "countered", "accepted", "declined"])))
    .orderBy(desc(offers.createdAt))
    .limit(1);
  return o ?? null;
}

export async function offerList(userId: number, side: "recues" | "envoyees") {
  const other = side === "recues" ? offers.buyerId : offers.sellerId;
  return db
    .select({
      o: offers,
      title: listings.title,
      images: listings.images,
      priceCents: listings.priceCents,
      listingStatus: listings.status,
      pseudo: users.pseudo,
    })
    .from(offers)
    .innerJoin(listings, eq(listings.id, offers.listingId))
    .innerJoin(users, eq(users.id, other))
    .where(eq(side === "recues" ? offers.sellerId : offers.buyerId, userId))
    .orderBy(desc(offers.createdAt))
    .limit(100);
}

export async function pendingOffersCount(sellerId: number) {
  const rows = await db
    .select({ e: offers.expiresAt })
    .from(offers)
    .where(and(eq(offers.sellerId, sellerId), eq(offers.status, "pending")));
  return rows.filter((r) => r.e.getTime() > Date.now()).length;
}
