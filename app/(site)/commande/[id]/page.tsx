/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { disputeMessages, disputes, listings, orders, users } from "@/lib/schema";
import { requireUser } from "@/lib/auth";
import { euros } from "@/lib/format";
import { METHOD_LABEL, type ShipMethod } from "@/lib/shipping-core";
import Shield from "@/components/Shield";
import Flash from "@/components/Flash";
import DisputeThread from "@/components/DisputeThread";
import HandoverQr from "@/components/HandoverQr";
import { openDisputeAction } from "@/app/actions";
import { DISPUTE_REASONS } from "@/lib/safety";
import { autoReleaseAt, getEscrowConfig } from "@/lib/escrow";
import { asc } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ma commande", robots: { index: false } };

type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;

const STATUS = ["paid", "shipped", "delivered"];

export default async function OrderPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const user = await requireUser(`/commande/${id}`);
  const [row] = await db
    .select({ o: orders, title: listings.title, images: listings.images, seller: users.pseudo })
    .from(orders)
    .innerJoin(listings, eq(listings.id, orders.listingId))
    .innerJoin(users, eq(users.id, orders.sellerId))
    .where(and(eq(orders.id, id || 0), or(eq(orders.buyerId, user.id), eq(orders.sellerId, user.id))));
  if (!row) notFound();
  const { o } = row;
  const isBuyer = o.buyerId === user.id;
  const dispute = await db.query.disputes.findFirst({ where: eq(disputes.orderId, o.id) });
  const thread = dispute
    ? await db
        .select({ id: disputeMessages.id, role: disputeMessages.role, body: disputeMessages.body, images: disputeMessages.images, createdAt: disputeMessages.createdAt, pseudo: users.pseudo })
        .from(disputeMessages)
        .innerJoin(users, eq(users.id, disputeMessages.authorId))
        .where(eq(disputeMessages.disputeId, dispute.id))
        .orderBy(asc(disputeMessages.createdAt))
    : [];
  const releaseAt = autoReleaseAt(o, await getEscrowConfig());
  const inEscrow = ["paid", "shipped"].includes(o.status) && !o.releasedAt;
  const method = (o.shippingMethod ?? "domicile") as ShipMethod;
  const stepIdx = STATUS.indexOf(o.status);
  const steps = [
    ["Payée", "Ton argent est bloqué par Hallyu Ready Protect."],
    [method === "main_propre" ? "Rendez-vous" : "Expédiée", method === "main_propre" ? "Fixez le rendez-vous, puis scannez vos QR codes." : "Le vendeur dépose le colis et ajoute le suivi."],
    ["Reçue", "Tu confirmes la réception : le vendeur est payé."],
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <Flash ok={sp.ok === "paye" ? "paye" : undefined} erreur={sp.erreur} />
      {o.status === "pending" && (
        <div className="mb-5 rounded-[10px] bg-muted px-4 py-3 text-[14px] font-semibold">Paiement en cours de confirmation…</div>
      )}
      {o.status === "refunded" && (
        <div className="mb-5 rounded-[10px] bg-muted px-4 py-3 text-[14px] font-semibold">Commande remboursée ({euros(o.refundedCents)}).</div>
      )}
      {o.refundedCents > 0 && o.status !== "refunded" && (
        <div className="mb-5 rounded-[10px] bg-muted px-4 py-3 text-[14px] font-semibold">Remboursement partiel : {euros(o.refundedCents)}.</div>
      )}
      {o.status === "cancelled" && (
        <div className="mb-5 rounded-[10px] bg-muted px-4 py-3 text-[14px] font-semibold">Commande annulée, aucun montant n&apos;a été débité.</div>
      )}

      <p className="text-[13px] font-semibold text-stone">Commande n° {o.id}</p>
      <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.04em]">
        {o.status === "paid" && isBuyer ? "Merci, c'est commandé !" : "Suivi de la commande"}
      </h1>

      {/* Étapes */}
      {!["cancelled", "pending", "refunded"].includes(o.status) && (
        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {steps.map(([t, d], i) => (
            <li key={t} className={`rounded-[12px] border p-4 ${i <= stepIdx ? "border-ink" : "border-line text-stone"}`}>
              <p className="flex items-center gap-2 font-extrabold">
                <span className={`grid h-6 w-6 place-items-center rounded-full text-[12px] ${i <= stepIdx ? "bg-ink text-white" : "bg-muted"}`}>
                  {i < stepIdx || o.status === "delivered" ? "✓" : i + 1}
                </span>
                {t}
              </p>
              <p className="mt-1 text-[13px] text-stone">{d}</p>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-6 grid gap-5 md:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <Link href={`/annonce/${o.listingId}`} className="flex gap-3 rounded-[12px] border border-line p-4 hover:bg-muted">
            <span className="h-20 w-[60px] shrink-0 overflow-hidden rounded-[6px] bg-muted">
              {row.images[0] && <img src={row.images[0]} alt="" className="h-full w-full object-cover" />}
            </span>
            <span>
              <span className="block font-bold">{row.title}</span>
              <span className="block text-[13px] text-stone">Vendu par @{row.seller}</span>
            </span>
          </Link>

          <section className="rounded-[12px] border border-line p-4 text-[14px]">
            <h2 className="mb-2 font-extrabold">Livraison · {METHOD_LABEL[method]}</h2>
            {method === "relais" && o.relayPoint && (
              <p>
                {o.shippingCarrier} · <strong>{o.relayPoint.name}</strong>
                <br />
                {o.relayPoint.address}, {o.relayPoint.zip} {o.relayPoint.city}
                {o.relayPoint.id && <span className="block text-[12px] text-stone">Point relais n° {o.relayPoint.id}</span>}
              </p>
            )}
            {method === "domicile" && o.shippingAddress && (
              <p>
                {o.shippingCarrier}
                <br />
                {o.shippingAddress.firstName} {o.shippingAddress.lastName}, {o.shippingAddress.line1}
                {o.shippingAddress.line2 ? `, ${o.shippingAddress.line2}` : ""}, {o.shippingAddress.zip} {o.shippingAddress.city}
              </p>
            )}
            {method === "main_propre" && <p>Rendez-vous à convenir par message. Le paiement est débloqué uniquement quand l&apos;un de vous scanne le QR code de l&apos;autre.</p>}
            {o.tracking && <p className="mt-2">Suivi : <strong>{o.tracking}</strong></p>}
          </section>

          {inEscrow && (
            <p className="flex items-start gap-2 rounded-[12px] bg-muted p-4 text-[14px]">
              <Shield size={18} className="mt-0.5 shrink-0 text-seal" />
              <span>
                <strong>Argent bloqué par Hallyu Ready Protect.</strong>{" "}
                {dispute?.status === "open"
                  ? "Le paiement au vendeur est suspendu pendant l'examen du litige."
                  : releaseAt
                    ? `Sans réclamation, il sera versé au vendeur le ${releaseAt.toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" })}.`
                    : method === "main_propre"
                      ? "Il sera versé au vendeur au scan du QR code, au moment de la remise."
                      : "Il sera versé au vendeur après la confirmation de réception."}
              </span>
            </p>
          )}

          {method === "main_propre" && inEscrow && dispute?.status !== "open" && (isBuyer ? o.handoverBuyerToken : o.handoverSellerToken) && (
            <HandoverQr code={(isBuyer ? o.handoverBuyerToken : o.handoverSellerToken)!} role={isBuyer ? "acheteur" : "vendeur"} orderId={o.id} />
          )}

          {dispute && (
            <DisputeThread dispute={dispute} messages={thread} retour={`/commande/${o.id}`} canPost={true} />
          )}

          {isBuyer && inEscrow && !dispute && (
            <details className="rounded-[12px] border border-line">
              <summary className="cursor-pointer px-4 py-3 font-bold">Un problème avec ta commande ?</summary>
              <form action={openDisputeAction} className="space-y-3 border-t border-line p-4">
                <input type="hidden" name="orderId" value={o.id} />
                <label className="block">
                  <span className="text-[13px] font-semibold">Motif</span>
                  <select name="reason" required className="field mt-1" defaultValue="">
                    <option value="" disabled>Choisir…</option>
                    {Object.entries(DISPUTE_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[13px] font-semibold">Explique ce qui ne va pas</span>
                  <textarea name="message" required minLength={10} rows={4} className="field mt-1" placeholder="Ce que tu as reçu, ce qui manque, l'état du colis…" />
                </label>
                <label className="block">
                  <span className="text-[13px] font-semibold">Photos (colis, article, étiquette)</span>
                  <input type="file" name="photos" accept="image/*" multiple className="mt-1 block text-[13px]" />
                </label>
                <p className="text-[12px] text-stone">Le paiement au vendeur est suspendu immédiatement. Notre équipe tranche sous 48 h ouvrées.</p>
                <button className="btn bg-seal hover:bg-seal/90">Ouvrir un litige</button>
              </form>
            </details>
          )}

          <div className="flex flex-wrap gap-2">
            <Link href={isBuyer ? "/commandes" : "/commandes?vue=ventes"} className="btn">
              {isBuyer ? "Mes achats" : "Mes ventes"}
            </Link>
            <Link href="/" className="btn-ghost">Continuer mes recherches</Link>
          </div>
        </div>

        <aside className="h-fit rounded-[12px] border border-line p-4 text-[14px]">
          <dl className="space-y-2">
            <div className="flex justify-between"><dt>Article</dt><dd>{euros(o.itemCents)}</dd></div>
            <div className="flex justify-between">
              <dt className="flex items-center gap-1.5"><Shield size={15} className="text-seal" /> Protect</dt>
              <dd>{o.feeCents ? euros(o.feeCents) : "Offert"}</dd>
            </div>
            <div className="flex justify-between"><dt>Livraison</dt><dd>{o.shippingCents ? euros(o.shippingCents) : "Gratuit"}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-[16px] font-extrabold">
              <dt>{isBuyer ? "Payé" : "Total acheteur"}</dt>
              <dd>{euros(o.itemCents + o.feeCents + o.shippingCents)}</dd>
            </div>
          </dl>
          {o.demo && <p className="mt-3 text-[12px] text-stone">Commande de démonstration, aucun paiement réel.</p>}
        </aside>
      </div>
    </div>
  );
}
