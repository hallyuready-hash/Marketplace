import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { listings, orders, users, walletEntries } from "./schema";
import { stripe, stripeEnabled } from "./stripe";
import { notify } from "./notify";

export const WALLET_LABEL: Record<string, string> = {
  vente: "Vente",
  achat: "Achat",
  retrait: "Retrait vers ta banque",
  remboursement: "Remboursement",
  annulation: "Paiement annulé",
  ajustement: "Ajustement",
};

export async function walletBalance(userId: number) {
  const [r] = await db
    .select({ v: sql<number>`coalesce(sum(${walletEntries.amountCents}), 0)`.mapWith(Number) })
    .from(walletEntries)
    .where(eq(walletEntries.userId, userId));
  return r?.v ?? 0;
}

export function walletHistory(userId: number, limit = 50) {
  return db.select().from(walletEntries).where(eq(walletEntries.userId, userId)).orderBy(desc(walletEntries.createdAt)).limit(limit);
}

export async function walletMove(e: { userId: number; amountCents: number; kind: keyof typeof WALLET_LABEL | string; orderId?: number | null; label?: string; stripeTransferId?: string | null }) {
  if (!e.amountCents) return;
  await db.insert(walletEntries).values({
    userId: e.userId,
    amountCents: Math.round(e.amountCents),
    kind: e.kind,
    orderId: e.orderId ?? null,
    label: e.label ?? null,
    stripeTransferId: e.stripeTransferId ?? null,
  });
}

/**
 * Retrait du wallet vers le compte bancaire du vendeur.
 * Uniquement si son compte Stripe Connect est validé : virement Stripe vers son compte connecté,
 * puis versement automatique sur sa banque par Stripe.
 */
export async function withdraw(userId: number, amountCents: number) {
  const u = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!u) throw new Error("Compte introuvable.");
  if (!u.stripeOnboarded || !u.stripeAccountId) throw new Error("Active d'abord tes paiements (Stripe Connect) pour retirer ton argent.");
  if (!stripeEnabled()) throw new Error("Les retraits seront disponibles dès l'activation des paiements réels.");
  const balance = await walletBalance(userId);
  const amount = Math.min(Math.round(amountCents), balance);
  if (amount < 100) throw new Error("Retrait minimum : 1 €.");
  // Écriture d'abord (évite un double retrait), virement ensuite
  const [entry] = await db.insert(walletEntries).values({ userId, amountCents: -amount, kind: "retrait" }).returning();
  try {
    const t = await stripe().transfers.create({
      amount,
      currency: "eur",
      destination: u.stripeAccountId,
      metadata: { userId: String(userId), walletEntryId: String(entry.id) },
    });
    await db.update(walletEntries).set({ stripeTransferId: t.id }).where(eq(walletEntries.id, entry.id));
  } catch (e) {
    await db.delete(walletEntries).where(eq(walletEntries.id, entry.id));
    throw new Error(`Virement refusé par Stripe : ${(e as Error).message}`);
  }
  await notify(userId, "paiement", `Retrait de ${(amount / 100).toFixed(2).replace(".", ",")} € en route`, "Il arrive sur ton compte bancaire sous 2 à 5 jours ouvrés.", "/compte/wallet");
  return amount;
}

/** Annule une commande en attente de paiement : annonce remise en ligne, wallet recrédité */
export async function cancelPendingOrder(orderId: number) {
  const [o] = await db
    .update(orders)
    .set({ status: "cancelled" })
    .where(and(eq(orders.id, orderId), eq(orders.status, "pending")))
    .returning();
  if (!o) return;
  await db.update(listings).set({ status: "active" }).where(eq(listings.id, o.listingId));
  if (o.walletCents > 0) await walletMove({ userId: o.buyerId, amountCents: o.walletCents, kind: "annulation", orderId: o.id });
}
