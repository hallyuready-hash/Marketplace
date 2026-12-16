import "server-only";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { listings, orders, users } from "./schema";
import { notify } from "./notify";
import { generateLabel } from "./labels";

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
      : "Ton étiquette d'envoi prépayée est dans tes ventes : imprime-la et dépose le colis sous 5 jours.";
  await notify(o.sellerId, "vente", `Vendu ! ${l?.title ?? ""}`.trim(), `${MONEY(o.itemCents)} · ${how}`, "/commandes?vue=ventes");
  await notify(o.buyerId, "achat", "Commande confirmée", "Ton paiement est bloqué jusqu'à ta confirmation de réception.", `/commande/${o.id}`);

  // Étiquette d'envoi : éditée maintenant que la commande est payée
  if (o.shippingMethod !== "main_propre" && (!o.demo || process.env.LABELS_IN_DEMO === "1")) {
    try {
      await generateLabel(o.id);
    } catch (e) {
      console.error("[etiquette]", e);
    }
  }
}

/**
 * Montant versé au vendeur à la réception : le prix de l'article uniquement.
 * Livraison et Hallyu Ready Protect restent à la plateforme (qui paie l'étiquette).
 */
export const sellerPayoutCents = (o: { itemCents: number }) => o.itemCents;
