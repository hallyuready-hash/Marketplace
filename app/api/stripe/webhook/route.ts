import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, orders } from "@/lib/schema";
import { stripe } from "@/lib/stripe";
import { notify } from "@/lib/notify";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const sig = req.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !secret) return NextResponse.json({ error: "config" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), sig, secret);
  } catch {
    return NextResponse.json({ error: "signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = Number(session.metadata?.orderId);
    const o = orderId ? await db.query.orders.findFirst({ where: eq(orders.id, orderId) }) : null;
    if (o && o.status === "pending" && session.payment_status === "paid") {
      let chargeId: string | null = null;
      if (typeof session.payment_intent === "string") {
        const pi = await stripe().paymentIntents.retrieve(session.payment_intent);
        chargeId = typeof pi.latest_charge === "string" ? pi.latest_charge : pi.latest_charge?.id ?? null;
      }
      await db.update(orders).set({ status: "paid", chargeId }).where(eq(orders.id, o.id));
      await db.update(listings).set({ status: "sold" }).where(eq(listings.id, o.listingId));
      await notify(o.sellerId, "vente", "Vendu ! Expédie le colis", "Ajoute le numéro de suivi dans tes ventes.", "/commandes?vue=ventes");
    }
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = Number(session.metadata?.orderId);
    const o = orderId ? await db.query.orders.findFirst({ where: eq(orders.id, orderId) }) : null;
    if (o && o.status === "pending") {
      await db.update(orders).set({ status: "cancelled" }).where(eq(orders.id, o.id));
      await db.update(listings).set({ status: "active" }).where(eq(listings.id, o.listingId));
    }
  }

  return NextResponse.json({ received: true });
}
