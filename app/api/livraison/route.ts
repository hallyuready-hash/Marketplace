import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, users } from "@/lib/schema";
import { quotesFor } from "@/lib/commerce";
import type { ParcelSize } from "@/lib/shipping-core";

export const dynamic = "force-dynamic";

/** Devis de livraison d'une annonce vers un code postal */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const id = Number(sp.get("annonce"));
  const cp = (sp.get("cp") ?? "").trim();
  if (!id) return NextResponse.json({ error: "annonce" }, { status: 400 });
  const [row] = await db
    .select({ parcel: listings.parcel, city: listings.city, zip: users.shipZip })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.sellerId))
    .where(eq(listings.id, id));
  if (!row) return NextResponse.json({ error: "introuvable" }, { status: 404 });
  const res = await quotesFor({ parcel: row.parcel as ParcelSize, sellerZip: row.zip, buyerZip: cp, handOver: !!row.city });
  return NextResponse.json(res);
}
