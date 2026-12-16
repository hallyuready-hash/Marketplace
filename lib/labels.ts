import "server-only";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { listings, orders, users } from "./schema";
import { notify, notifyAdmin } from "./notify";
import { mrCreateLabel, mrCredentials } from "./mondialrelay";
import { getShippingConfig, packlinkDraft, packlinkReady } from "./commerce";
import { parcelOf, type ParcelSize } from "./shipping-core";

export const senderComplete = (a?: { firstName?: string; lastName?: string; line1?: string; zip?: string; city?: string; phone?: string } | null) =>
  !!a && !!a.line1 && /^\d{5}$/.test(a.zip ?? "") && !!a.city && !!(a.firstName || a.lastName) && (a.phone ?? "").replace(/\D/g, "").length >= 9;

/**
 * Édite l'étiquette d'envoi d'une commande payée.
 * Point relais : Mondial Relay (API directe) en priorité, sinon Packlink.
 * Domicile : Packlink. Sinon : étiquette à fournir manuellement par l'admin.
 */
export async function generateLabel(orderId: number): Promise<{ ok: boolean; message: string }> {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!o) return { ok: false, message: "Commande introuvable" };
  if (!["paid", "shipped"].includes(o.status)) return { ok: false, message: "L'étiquette est éditée uniquement une fois la commande payée." };
  if (o.shippingMethod === "main_propre") return { ok: false, message: "Remise en main propre : pas d'étiquette." };
  if (o.labelStatus === "ready" && o.labelUrl) return { ok: true, message: "Étiquette déjà disponible." };

  const seller = await db.query.users.findFirst({ where: eq(users.id, o.sellerId) });
  const l = await db.query.listings.findFirst({ where: eq(listings.id, o.listingId) });
  const from = seller?.senderAddress;
  if (!seller || !senderComplete(from)) {
    await db.update(orders).set({ labelStatus: "pending", labelError: "Adresse d'expédition du vendeur à compléter" }).where(eq(orders.id, o.id));
    return { ok: false, message: "Complète ton adresse d'expédition pour éditer l'étiquette." };
  }
  const to = o.shippingAddress;
  const parcel = parcelOf((l?.parcel ?? "M") as ParcelSize);

  try {
    // 1. Mondial Relay direct (livraison en Point Relais)
    if (o.shippingMethod === "relais" && mrCredentials() && o.relayPoint?.id && to) {
      const r = await mrCreateLabel({
        orderRef: `HR${o.id}`,
        from: { name: `${from!.firstName} ${from!.lastName}`, street: from!.line1, street2: from!.line2, zip: from!.zip, city: from!.city, phone: from!.phone, email: seller.email },
        to: { name: `${to.firstName} ${to.lastName}`, street: o.relayPoint.address || to.line1 || o.relayPoint.name, zip: o.relayPoint.zip || to.zip, city: o.relayPoint.city || to.city, phone: to.phone, email: to.email },
        relayId: o.relayPoint.id,
        weightGrams: parcel.kg * 1000,
        valueCents: o.itemCents,
      });
      await db
        .update(orders)
        .set({ labelStatus: "ready", labelProvider: "mondialrelay", labelUrl: r.labelUrl, shipmentNumber: r.expeditionNum, labelError: null, shippingCarrier: "Mondial Relay" })
        .where(eq(orders.id, o.id));
      await notify(o.sellerId, "etiquette", "Ton étiquette Mondial Relay est prête", "Imprime-la, colle-la sur le colis et dépose-le dans un Point Relais.", "/commandes?vue=ventes");
      return { ok: true, message: "Étiquette Mondial Relay éditée." };
    }

    // 2. Packlink PRO (brouillon d'envoi, étiquette disponible après validation dans Packlink)
    const cfg = await getShippingConfig();
    if (packlinkReady(cfg) && to) {
      const [serviceId, service] = (o.shippingService ?? "").split("|");
      const ref = await packlinkDraft({
        id: o.id,
        serviceId: serviceId || "",
        service: service ?? "",
        carrier: o.shippingCarrier ?? "",
        parcel: (l?.parcel ?? "M") as ParcelSize,
        title: l?.title ?? "Article",
        valueCents: o.itemCents,
        seller: { pseudo: `${from!.firstName} ${from!.lastName}`, email: seller.email, zip: from!.zip },
        to,
        relay: o.relayPoint,
      });
      await db.update(orders).set({ labelStatus: "pending", labelProvider: "packlink", packlinkRef: ref, labelError: null }).where(eq(orders.id, o.id));
      await notifyAdmin("etiquette", `Envoi Packlink à valider · commande ${o.id}`, "Valide le paiement de l'envoi dans Packlink PRO pour éditer l'étiquette.", `/admin/commandes/${o.id}`);
      return { ok: true, message: "Envoi créé dans Packlink PRO : l'étiquette sera disponible après validation." };
    }

    // 3. Aucun transporteur branché : l'admin fournit l'étiquette
    await db.update(orders).set({ labelStatus: "pending", labelProvider: "manuel", labelError: "Aucun transporteur configuré" }).where(eq(orders.id, o.id));
    await notifyAdmin("etiquette", `Étiquette à fournir · commande ${o.id}`, "Aucun transporteur n'est branché : ajoute le lien de l'étiquette dans la commande.", `/admin/commandes/${o.id}`);
    return { ok: false, message: "L'étiquette est en préparation par Hallyu Ready." };
  } catch (e) {
    const msg = (e as Error).message.slice(0, 300);
    await db.update(orders).set({ labelStatus: "error", labelError: msg }).where(eq(orders.id, o.id));
    await notifyAdmin("etiquette", `Erreur d'étiquette · commande ${o.id}`, msg, `/admin/commandes/${o.id}`);
    return { ok: false, message: `Étiquette non éditée : ${msg}` };
  }
}

/** Édite les étiquettes en attente d'un vendeur (après qu'il a complété son adresse) */
export async function retrySellerLabels(sellerId: number) {
  const list = await db.query.orders.findMany({ where: (t, { and, eq, inArray, ne }) => and(eq(t.sellerId, sellerId), inArray(t.status, ["paid"]), ne(t.shippingMethod, "main_propre")) });
  for (const o of list) if (o.labelStatus !== "ready") await generateLabel(o.id);
}
