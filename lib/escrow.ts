import "server-only";
import { and, eq, inArray, isNull, lte } from "drizzle-orm";
import { db } from "./db";
import { disputes, listings, orders, refunds, users } from "./schema";
import { notify } from "./notify";
import { stripe, stripeEnabled } from "./stripe";
import { sellerPayoutCents } from "./orders";
import { getJson } from "./commerce";

/* ───────────── Réglages ───────────── */

export type EscrowConfig = {
  /** Libération automatique X jours après l'expédition, sans litige ni confirmation */
  autoReleaseDays: number;
  /** Délai pour une remise en main propre déclarée par le vendeur */
  handoverDays: number;
};
export const DEFAULT_ESCROW: EscrowConfig = { autoReleaseDays: 7, handoverDays: 2 };
export const getEscrowConfig = () => getJson<EscrowConfig>("escrow", DEFAULT_ESCROW);

export type ModerationConfig = {
  /** off : publication directe · new : les N premières annonces d'un vendeur · all : toutes */
  mode: "off" | "new" | "all";
  newSellerCount: number;
  /** Mots qui envoient l'annonce en vérification, quel que soit le mode */
  keywords: string[];
  /** Paiement ou contact hors plateforme dans le texte → vérification */
  offPlatform: boolean;
};
export const DEFAULT_MODERATION: ModerationConfig = {
  mode: "new",
  newSellerCount: 2,
  keywords: ["replica", "réplique", "fake", "contrefaçon", "bootleg", "1:1", "copie"],
  offPlatform: true,
};
export const getModerationConfig = () => getJson<ModerationConfig>("moderation", DEFAULT_MODERATION);

/* ───────────── Séquestre ───────────── */

const MONEY = (c: number) => `${(c / 100).toFixed(2).replace(".", ",")} €`;

/** Montant encore dû au vendeur (après remboursements partiels) */
export function payoutDue(o: typeof orders.$inferSelect) {
  return Math.max(0, sellerPayoutCents(o) - o.refundedCents);
}

/** Date de libération automatique, ou null si rien n'est programmé */
export function autoReleaseAt(o: typeof orders.$inferSelect, cfg: EscrowConfig) {
  if (o.status !== "shipped" || o.releasedAt || !o.shippedAt) return null;
  const days = o.shippingMethod === "main_propre" ? cfg.handoverDays : cfg.autoReleaseDays;
  return new Date(o.shippedAt.getTime() + days * 86400000);
}

export async function openDispute(orderId: number) {
  return db.query.disputes.findFirst({ where: and(eq(disputes.orderId, orderId), eq(disputes.status, "open")) });
}

/**
 * Libère l'argent bloqué au vendeur (virement Stripe Connect) et clôt la commande.
 * by : acheteur (confirmation), manuel (admin), auto (délai écoulé)
 */
export async function releaseFunds(orderId: number, by: "acheteur" | "manuel" | "auto") {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!o) throw new Error("Commande introuvable");
  if (o.releasedAt) return o;
  if (!["paid", "shipped"].includes(o.status)) throw new Error("Cette commande n'est pas en séquestre.");
  if (by === "auto" && (await openDispute(o.id))) throw new Error("Litige en cours");

  const amount = payoutDue(o);
  let transferId: string | null = o.transferId;
  if (!o.demo && stripeEnabled() && amount > 0) {
    const seller = await db.query.users.findFirst({ where: eq(users.id, o.sellerId) });
    if (!seller?.stripeAccountId) throw new Error("Le vendeur n'a pas de compte de paiement.");
    const t = await stripe().transfers.create({
      amount,
      currency: "eur",
      destination: seller.stripeAccountId,
      transfer_group: `order_${o.id}`,
      ...(o.chargeId ? { source_transaction: o.chargeId } : {}),
      metadata: { orderId: String(o.id), releasedBy: by },
    });
    transferId = t.id;
  }
  const [done] = await db
    .update(orders)
    .set({ status: "delivered", transferId, releasedAt: new Date(), releasedBy: by })
    .where(and(eq(orders.id, o.id), isNull(orders.releasedAt)))
    .returning();
  await db
    .update(disputes)
    .set({ status: "resolved_release", resolvedAt: new Date() })
    .where(and(eq(disputes.orderId, o.id), eq(disputes.status, "open")));
  const why = by === "acheteur" ? "L'acheteur a confirmé la réception" : by === "auto" ? "Délai de réclamation écoulé" : "Libéré par Hallyu Ready";
  await notify(o.sellerId, "paiement", `${MONEY(amount)} versés sur ton compte`, why, "/commandes?vue=ventes");
  if (by !== "acheteur")
    await notify(o.buyerId, "achat", "Commande clôturée", `${why}. Le vendeur a été payé.`, `/commande/${o.id}`);
  return done ?? o;
}

/** Libération automatique des commandes dont le délai est écoulé (cron quotidien) */
export async function autoReleaseDue() {
  const cfg = await getEscrowConfig();
  const candidates = await db
    .select()
    .from(orders)
    .where(and(eq(orders.status, "shipped"), isNull(orders.releasedAt), lte(orders.shippedAt, new Date(Date.now() - Math.min(cfg.autoReleaseDays, cfg.handoverDays) * 86400000))));
  const open = candidates.length
    ? await db.select({ orderId: disputes.orderId }).from(disputes).where(and(inArray(disputes.orderId, candidates.map((c) => c.id)), eq(disputes.status, "open")))
    : [];
  const blocked = new Set(open.map((d) => d.orderId));
  const result = { released: 0, skipped: 0, errors: [] as string[] };
  for (const o of candidates) {
    const at = autoReleaseAt(o, cfg);
    if (!at || at.getTime() > Date.now() || blocked.has(o.id)) {
      result.skipped++;
      continue;
    }
    try {
      await releaseFunds(o.id, "auto");
      result.released++;
    } catch (e) {
      result.errors.push(`#${o.id} : ${(e as Error).message}`);
    }
  }
  return result;
}

/* ───────────── Remboursements ───────────── */

export function refundable(o: typeof orders.$inferSelect) {
  return Math.max(0, o.itemCents + o.feeCents + o.shippingCents - o.refundedCents);
}

/**
 * Remboursement total ou partiel de l'acheteur.
 * Avant libération, l'argent vient du paiement bloqué. Après libération, il est pris sur le solde
 * de la plateforme, sauf si recoverFromSeller (annulation du virement au vendeur).
 */
export async function refundOrder(opts: {
  orderId: number;
  amountCents: number;
  reason: string;
  adminId: number | null;
  relist?: boolean;
  recoverFromSeller?: boolean;
}) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, opts.orderId) });
  if (!o) throw new Error("Commande introuvable");
  if (!["paid", "shipped", "delivered"].includes(o.status)) throw new Error("Cette commande ne peut pas être remboursée.");
  const max = refundable(o);
  const amount = Math.min(Math.round(opts.amountCents), max);
  if (amount <= 0) throw new Error("Rien à rembourser.");

  let stripeRefundId: string | null = null;
  if (!o.demo && stripeEnabled()) {
    if (!o.chargeId && !o.stripeSessionId) throw new Error("Paiement Stripe introuvable pour cette commande.");
    let charge = o.chargeId;
    if (!charge && o.stripeSessionId) {
      const s = await stripe().checkout.sessions.retrieve(o.stripeSessionId, { expand: ["payment_intent"] });
      const pi = s.payment_intent as { latest_charge?: string } | null;
      charge = pi?.latest_charge ?? null;
    }
    const r = await stripe().refunds.create({ charge: charge!, amount, metadata: { orderId: String(o.id), reason: opts.reason.slice(0, 200) } });
    stripeRefundId = r.id;
    if (o.releasedAt && opts.recoverFromSeller && o.transferId) {
      await stripe().transfers.createReversal(o.transferId, { amount: Math.min(amount, sellerPayoutCents(o)) });
    }
  }

  const total = o.refundedCents + amount;
  const full = total >= o.itemCents + o.feeCents + o.shippingCents;
  await db.insert(refunds).values({ orderId: o.id, amountCents: amount, reason: opts.reason.slice(0, 500), stripeRefundId, adminId: opts.adminId });
  await db
    .update(orders)
    .set({ refundedCents: total, ...(full ? { status: "refunded", releasedAt: o.releasedAt ?? new Date(), releasedBy: o.releasedBy ?? "remboursement" } : {}) })
    .where(eq(orders.id, o.id));
  if (full && opts.relist) await db.update(listings).set({ status: "active" }).where(eq(listings.id, o.listingId));
  await db
    .update(disputes)
    .set({ status: "resolved_refund", refundCents: amount, resolvedAt: new Date(), resolution: opts.reason.slice(0, 500) })
    .where(and(eq(disputes.orderId, o.id), eq(disputes.status, "open")));

  await notify(o.buyerId, "achat", `Remboursement de ${MONEY(amount)}`, full ? "Ta commande est intégralement remboursée." : "Remboursement partiel de ta commande.", `/commande/${o.id}`);
  await notify(
    o.sellerId,
    "vente",
    full ? "Vente annulée et remboursée" : `Remboursement partiel de ${MONEY(amount)}`,
    o.releasedAt && !opts.recoverFromSeller ? "Pris en charge par Hallyu Ready." : "Déduit de ton paiement.",
    `/commande/${o.id}`
  );
  return { amount, full };
}

/* ───────────── Modération ───────────── */

/** Faut-il vérifier cette annonce avant publication ? Renvoie le motif, ou null */
export async function needsModeration(sellerId: number, text: string, offPlatformHit: boolean, contentOnly = false): Promise<string | null> {
  const cfg = await getModerationConfig();
  const low = text.toLowerCase();
  const kw = cfg.keywords.find((k) => k.trim() && low.includes(k.toLowerCase().trim()));
  if (kw) return `Mot surveillé : « ${kw} »`;
  if (cfg.offPlatform && offPlatformHit) return "Paiement ou contact hors plateforme";
  if (contentOnly) return null;
  if (cfg.mode === "all") return "Vérification de toutes les annonces";
  if (cfg.mode === "new") {
    const prev = await db
      .select({ id: listings.id })
      .from(listings)
      .where(and(eq(listings.sellerId, sellerId), inArray(listings.status, ["active", "reserved", "sold", "traded"])))
      .limit(cfg.newSellerCount);
    if (prev.length < cfg.newSellerCount) return "Nouveau vendeur";
  }
  return null;
}
