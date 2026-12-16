import Link from "next/link";
import type { Metadata } from "next";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/schema";
import { requireUser } from "@/lib/auth";
import { euros, timeAgo } from "@/lib/format";
import { WALLET_LABEL, walletBalance, walletHistory } from "@/lib/wallet";
import { withdrawWallet } from "@/app/actions";
import { stripeEnabled } from "@/lib/stripe";
import Flash from "@/components/Flash";
import Shield from "@/components/Shield";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wallet" };
type SP = Promise<Record<string, string | undefined>>;

export default async function WalletPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/compte/wallet");
  const sp = await searchParams;
  const [balance, history, [pending]] = await Promise.all([
    walletBalance(user.id),
    walletHistory(user.id),
    db
      .select({ v: sql<number>`coalesce(sum(${orders.itemCents} + case when ${orders.shippingPayee} = 'seller' then ${orders.shippingCents} else 0 end - ${orders.refundedCents}), 0)`.mapWith(Number), n: sql<number>`count(*)`.mapWith(Number) })
      .from(orders)
      .where(and(eq(orders.sellerId, user.id), inArray(orders.status, ["paid", "shipped"]), isNull(orders.releasedAt))),
  ]);
  const canWithdraw = user.stripeOnboarded && stripeEnabled();

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-[28px] font-extrabold tracking-[-0.04em]">Wallet</h1>
      <Flash erreur={sp.erreur} ok={sp.ok} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-[14px] bg-ink p-5 text-white">
          <p className="text-[13px] text-white/60">Solde disponible</p>
          <p className="mt-1 text-[40px] font-extrabold leading-none tracking-[-0.04em]">{euros(balance)}</p>
          <p className="mt-2 text-[13px] text-white/70">Utilisable pour tes achats, ou à retirer sur ton compte bancaire.</p>
        </div>
        <div className="rounded-[14px] border border-line p-5">
          <p className="flex items-center gap-1.5 text-[13px] text-stone"><Shield size={14} className="text-seal" /> En attente (séquestre)</p>
          <p className="mt-1 text-[32px] font-extrabold leading-none tracking-[-0.04em]">{euros(pending.v)}</p>
          <p className="mt-2 text-[13px] text-stone">
            {pending.n} vente{pending.n > 1 ? "s" : ""} en cours : crédité{pending.n > 1 ? "es" : "e"} à la réception confirmée par l&apos;acheteur.
          </p>
        </div>
      </div>

      <section className="rounded-[12px] border border-line p-5">
        <h2 className="font-bold">Retirer vers mon compte bancaire</h2>
        {canWithdraw ? (
          <form action={withdrawWallet} className="mt-3 flex max-w-md gap-2">
            <div className="relative flex-1">
              <input name="amount" inputMode="decimal" required defaultValue={balance > 0 ? (balance / 100).toFixed(2).replace(".", ",") : ""} aria-label="Montant" className="field pr-8" />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-stone">€</span>
            </div>
            <button disabled={balance < 100} className="btn shrink-0">Retirer</button>
          </form>
        ) : (
          <div className="mt-2 rounded-[10px] bg-muted p-4 text-[14px]">
            <p className="font-semibold">Les retraits sont réservés aux comptes vérifiés.</p>
            <p className="mt-1 text-stone">
              {stripeEnabled()
                ? "Active tes paiements avec Stripe Connect (identité et IBAN) pour retirer ton argent. En attendant, ton solde reste utilisable pour tes achats."
                : "Les retraits ouvriront avec l'activation des paiements réels. Ton solde reste utilisable pour tes achats."}
            </p>
            {stripeEnabled() && <Link href="/compte/paiements" className="btn mt-3">Activer mes paiements</Link>}
          </div>
        )}
        <p className="mt-2 text-[12px] text-stone">Minimum 1 €. Virement par Stripe, reçu sous 2 à 5 jours ouvrés. Aucun frais.</p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Historique</h2>
        {history.length === 0 ? (
          <p className="rounded-[12px] bg-muted px-4 py-8 text-center text-[14px] text-stone">Aucun mouvement pour l&apos;instant.</p>
        ) : (
          <ul className="divide-y divide-line rounded-[12px] border border-line">
            {history.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[14px]">
                <span>
                  <span className="block font-semibold">
                    {WALLET_LABEL[e.kind] ?? e.kind}
                    {e.orderId ? (
                      <Link href={`/commande/${e.orderId}`} className="ml-1 font-normal text-stone underline">commande n° {e.orderId}</Link>
                    ) : null}
                  </span>
                  <span className="text-[12px] text-stone">{e.label ? `${e.label} · ` : ""}{timeAgo(e.createdAt)}</span>
                </span>
                <span className={`shrink-0 font-extrabold ${e.amountCents > 0 ? "text-jade" : ""}`}>
                  {e.amountCents > 0 ? "+" : "−"}{euros(Math.abs(e.amountCents))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
