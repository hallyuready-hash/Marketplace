import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, orders } from "@/lib/schema";
import { currentUser } from "@/lib/auth";
import { stripe, stripeEnabled } from "@/lib/stripe";
import { siteUrl } from "@/lib/format";

/** Retour « annuler » depuis Stripe Checkout : libère l'annonce */
export async function GET(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  const user = await currentUser();
  const o =
    id && user
      ? await db.query.orders.findFirst({ where: and(eq(orders.id, id), eq(orders.buyerId, user.id)) })
      : null;
  if (o && o.status === "pending") {
    if (stripeEnabled() && o.stripeSessionId) {
      try {
        await stripe().checkout.sessions.expire(o.stripeSessionId);
      } catch {
        /* déjà expirée ou payée : le webhook tranchera */
      }
    }
    const fresh = await db.query.orders.findFirst({ where: eq(orders.id, o.id) });
    if (fresh?.status === "pending") {
      await db.update(orders).set({ status: "cancelled" }).where(eq(orders.id, o.id));
      await db.update(listings).set({ status: "active" }).where(eq(listings.id, o.listingId));
    }
  }
  return NextResponse.redirect(`${siteUrl()}${o ? `/annonce/${o.listingId}` : "/"}`);
}
