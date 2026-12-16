import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/schema";
import { requireUser } from "@/lib/auth";
import { getListing } from "@/lib/queries";
import { getProtectConfig, getShippingConfig, packlinkReady } from "@/lib/commerce";
import { protectCents } from "@/lib/protect-core";
import { parcelOf } from "@/lib/shipping-core";
import { expired, finalCents } from "@/lib/offers";
import { cityBySlug } from "@/lib/constants";
import { stripeEnabled } from "@/lib/stripe";
import Checkout from "@/components/Checkout";
import { walletBalance } from "@/lib/wallet";
import Shield from "@/components/Shield";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Paiement sécurisé", robots: { index: false } };

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;

export default async function BuyPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const user = await requireUser(`/acheter/${id}${sp.offre ? `?offre=${sp.offre}` : ""}`);
  const l = id ? await getListing(id) : null;
  if (!l) notFound();
  if (l.status !== "active" || l.mode === "echange" || !l.priceCents || l.sellerId === user.id)
    redirect(`/annonce/${id}`);

  // Offre acceptée éventuelle
  let itemCents = l.priceCents;
  let offerId: number | undefined;
  if (sp.offre) {
    const o = await db.query.offers.findFirst({ where: (t, { eq }) => eq(t.id, Number(sp.offre)) });
    if (o && o.buyerId === user.id && o.listingId === id && o.status === "accepted" && !expired(o)) {
      itemCents = finalCents(o);
      offerId = o.id;
    }
  }

  const [protectCfg, shipCfg, [last], wallet] = await Promise.all([
    getProtectConfig(),
    getShippingConfig(),
    db.select({ a: orders.shippingAddress }).from(orders).where(eq(orders.buyerId, user.id)).orderBy(desc(orders.createdAt)).limit(1),
    walletBalance(user.id),
  ]);
  // Informations de livraison du profil en priorité, sinon la dernière commande
  const prev = user.shipAddress ?? last?.a;
  const parcel = parcelOf(l.parcel);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-5">
        <div>
          <p className="text-[13px] font-semibold text-stone">Achat de « {l.title} »</p>
          <h1 className="text-[30px] font-extrabold tracking-[-0.04em]">Paiement sécurisé</h1>
        </div>
        <p className="flex items-center gap-2 rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-bold text-white">
          <Shield size={16} className="text-seal" /> Hallyu Ready Protect
        </p>
      </div>
      <Checkout
        listing={{
          id: l.id,
          title: l.title,
          image: l.images[0],
          meta: [l.condition, l.version, l.official ? "Officiel" : null].filter(Boolean).join(" · "),
          parcelLabel: parcel.label,
          cityName: l.city ? cityBySlug(l.city)?.name : undefined,
          sellerPseudo: l.sellerPseudo,
        }}
        itemCents={itemCents}
        listCents={l.priceCents}
        protectCents={protectCents(protectCfg, l, itemCents)}
        offerId={offerId}
        prefill={{
          firstName: prev?.firstName ?? "",
          lastName: prev?.lastName ?? "",
          phone: prev?.phone ?? "",
          zip: prev?.zip ?? "",
          line1: prev?.line1 ?? "",
          line2: prev?.line2 ?? "",
          city: prev?.city ?? "",
        }}
        packlinkOn={packlinkReady(shipCfg)}
        mrBrand={process.env.NEXT_PUBLIC_MONDIAL_RELAY_BRAND || "BDTEST  "}
        demo={!stripeEnabled()}
        error={sp.erreur}
        walletCents={wallet}
        savedRelay={user.shipRelay}
      />
    </div>
  );
}
