/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { Metadata } from "next";
import { eq, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, orders, users } from "@/lib/schema";
import { requireUser } from "@/lib/auth";
import { euros } from "@/lib/format";
import { confirmHandover } from "@/app/actions";
import Flash from "@/components/Flash";
import Shield from "@/components/Shield";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Remise en main propre", robots: { index: false } };
type P = Promise<{ code: string }>;
type SP = Promise<Record<string, string | undefined>>;

/** Page ouverte en scannant le QR code de l'autre partie */
export default async function HandoverPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const code = (await params).code.toUpperCase();
  const sp = await searchParams;
  const user = await requireUser(`/remise/${code}`);
  const o = await db.query.orders.findFirst({ where: or(eq(orders.handoverBuyerToken, code), eq(orders.handoverSellerToken, code)) });
  const l = o ? await db.query.listings.findFirst({ where: eq(listings.id, o.listingId) }) : null;
  const other = o ? await db.query.users.findFirst({ where: eq(users.id, user.id === o.buyerId ? o.sellerId : o.buyerId) }) : null;
  const iAmBuyer = o?.buyerId === user.id;
  const valid =
    !!o && ((o.handoverBuyerToken === code && o.sellerId === user.id) || (o.handoverSellerToken === code && o.buyerId === user.id));

  return (
    <div className="mx-auto max-w-md py-6">
      <Flash erreur={sp.erreur} />
      <p className="flex items-center gap-2 text-[13px] font-bold text-stone">
        <Shield size={16} className="text-seal" /> Remise en main propre
      </p>
      {!o || !valid ? (
        <>
          <h1 className="mt-1 text-[26px] font-extrabold tracking-[-0.04em]">Code non valable</h1>
          <p className="mt-2 text-[15px] text-stone">
            {!o
              ? "Ce code ne correspond à aucune commande."
              : "Ce code doit être scanné par l'autre personne de la transaction : l'acheteur scanne le code du vendeur, ou le vendeur scanne celui de l'acheteur."}
          </p>
          <Link href="/commandes" className="btn mt-5">Mes commandes</Link>
        </>
      ) : o.releasedAt ? (
        <>
          <h1 className="mt-1 text-[26px] font-extrabold tracking-[-0.04em]">Remise déjà validée</h1>
          <Link href={`/commande/${o.id}`} className="btn mt-5">Voir la commande</Link>
        </>
      ) : (
        <>
          <h1 className="mt-1 text-[26px] font-extrabold leading-tight tracking-[-0.04em]">
            {iAmBuyer ? "Tu as l'article en main ?" : "Tu as remis l'article ?"}
          </h1>
          <div className="mt-4 flex gap-3 rounded-[12px] border border-line p-3">
            <span className="h-24 w-[72px] shrink-0 overflow-hidden rounded-[8px] bg-muted">
              {l?.images[0] && <img src={l.images[0]} alt="" className="h-full w-full object-cover" />}
            </span>
            <span>
              <span className="block font-bold">{l?.title}</span>
              <span className="block text-[13px] text-stone">
                {iAmBuyer ? `Vendu par @${other?.pseudo}` : `Acheté par @${other?.pseudo}`} · {euros(o.itemCents)}
              </span>
            </span>
          </div>
          <p className="mt-4 text-[14px] text-stone">
            {iAmBuyer
              ? "Vérifie bien l'article avant de confirmer : le vendeur sera payé immédiatement et la commande sera clôturée."
              : "En confirmant, tu déclares avoir remis l'article à l'acheteur, qui t'a présenté son code. Ton paiement est crédité tout de suite sur ton wallet."}
          </p>
          <form action={confirmHandover} className="mt-5">
            <input type="hidden" name="code" value={code} />
            <button className="btn w-full bg-seal py-4 text-[17px] hover:bg-seal/90">Confirmer la remise</button>
          </form>
          <Link href={`/commande/${o.id}`} className="mt-3 block text-center text-[14px] text-stone underline">
            Un problème ? Ne confirme pas et ouvre un litige
          </Link>
        </>
      )}
    </div>
  );
}
