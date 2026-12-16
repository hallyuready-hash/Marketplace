import "server-only";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { listings, orders, users } from "./schema";
import { notify } from "./notify";
import { getShippingConfig, packlinkDraft, packlinkReady } from "./commerce";
import type { ParcelSize } from "./shipping-core";

/** Code de remise en main propre : 8 caractères faciles à lire (sans 0/O ni 1/I) */
export function handoverCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => A[b % A.length]).join("");
}

const MONEY = (c: number) => `${(c / 100).toFixed(2).replace(".", ",")} €`;

/**
 * Paiement confirmé (mode démo, ou webhook Stripe) :
 * annonce vendue, notifications, brouillon d'envoi Packlink si la plateforme fournit le bordereau.
 */
export async function onOrderPaid(orderId: number, chargeId: string | null) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!o || o.status !== "pending") return;
  const handover =
    o.shippingMethod === "main_propre" ? { handoverBuyerToken: handoverCode(), handoverSellerToken: handoverCode() } : {};
  await db.update(orders).set({ status: "paid", chargeId, paidAt: new Date(), ...handover }).where(eq(orders.id, o.id));
  const l = await db.query.listings.findFirst({ where: eq(listings.id, o.listingId) });
  await db.update(listings).set({ status: "sold" }).where(eq(listings.id, o.listingId));

  const how =
    o.shippingMethod === "main_propre"
      ? "Remise en main propre : fixe le rendez-vous, puis scannez vos QR codes pour être payé tout de suite."
      : o.shippingPayee === "platform"
        ? "Ton bordereau d'envoi est préparé, retrouve-le dans tes ventes."
        : `À expédier en ${o.shippingMethod === "relais" ? `point relais ${o.shippingCarrier ?? ""}` : "livraison à domicile"}, puis ajoute le numéro de suivi.`;
  await notify(o.sellerId, "vente", `Vendu ! ${l?.title ?? ""}`.trim(), `${MONEY(o.itemCents)} · ${how}`, "/commandes?vue=ventes");
  await notify(o.buyerId, "achat", "Commande confirmée", "Ton paiement est bloqué jusqu'à ta confirmation de réception.", `/commande/${o.id}`);

  // Bordereau Packlink (la plateforme paie l'envoi)
  if (o.shippingPayee === "platform" && o.shippingMethod !== "main_propre" && o.shippingService && (!o.demo || process.env.PACKLINK_DRAFT_IN_DEMO === "1")) {
    const cfg = await getShippingConfig();
    const seller = await db.query.users.findFirst({ where: eq(users.id, o.sellerId) });
    if (packlinkReady(cfg) && seller?.shipZip && o.shippingAddress) {
      const [serviceId, service] = o.shippingService.split("|");
      try {
        const ref = await packlinkDraft({
          id: o.id,
          serviceId,
          service: service ?? "",
          carrier: o.shippingCarrier ?? "",
          parcel: (l?.parcel ?? "M") as ParcelSize,
          title: l?.title ?? "Article",
          valueCents: o.itemCents,
          seller: { pseudo: seller.pseudo, email: seller.email, zip: seller.shipZip },
          to: o.shippingAddress,
          relay: o.relayPoint,
        });
        if (ref) await db.update(orders).set({ packlinkRef: ref }).where(eq(orders.id, o.id));
      } catch (e) {
        console.error("[packlink] brouillon", e);
      }
    }
  }
}

/** Montant versé au vendeur à la confirmation de réception */
export const sellerPayoutCents = (o: { itemCents: number; shippingCents: number; shippingPayee: string }) =>
  o.itemCents + (o.shippingPayee === "seller" ? o.shippingCents : 0);
