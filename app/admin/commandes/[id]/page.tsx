import Link from "next/link";
import { notFound } from "next/navigation";
import { alias } from "drizzle-orm/pg-core";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { disputeMessages, disputes, listings, orders, refunds, users } from "@/lib/schema";
import { euros } from "@/lib/format";
import { adminGenerateLabel, adminRefund, adminReleaseFunds, adminSetLabel } from "@/app/actions";
import { autoReleaseAt, getEscrowConfig, payoutDue, refundable } from "@/lib/escrow";
import { METHOD_LABEL, type ShipMethod } from "@/lib/shipping-core";
import { AdminTitle, Card, Status } from "@/components/AdminUI";
import DisputeThread from "@/components/DisputeThread";
import Flash from "@/components/Flash";
import Shield from "@/components/Shield";

export const dynamic = "force-dynamic";
export const metadata = { title: "Commande" };
type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;

const d = (x: Date | null) => (x ? x.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }) : "—");
const eur = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export default async function AdminOrder({ params, searchParams }: { params: P; searchParams: SP }) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const buyer = alias(users, "buyer");
  const seller = alias(users, "seller");
  const [row] = await db
    .select({ o: orders, title: listings.title, buyer: buyer.pseudo, buyerEmail: buyer.email, seller: seller.pseudo, sellerEmail: seller.email })
    .from(orders)
    .innerJoin(listings, eq(listings.id, orders.listingId))
    .innerJoin(buyer, eq(buyer.id, orders.buyerId))
    .innerJoin(seller, eq(seller.id, orders.sellerId))
    .where(eq(orders.id, id || 0));
  if (!row) notFound();
  const { o } = row;
  const [refundRows, dispute, cfg] = await Promise.all([
    db.select().from(refunds).where(eq(refunds.orderId, o.id)).orderBy(desc(refunds.createdAt)),
    db.query.disputes.findFirst({ where: eq(disputes.orderId, o.id) }),
    getEscrowConfig(),
  ]);
  const thread = dispute
    ? await db
        .select({ id: disputeMessages.id, role: disputeMessages.role, body: disputeMessages.body, images: disputeMessages.images, createdAt: disputeMessages.createdAt, pseudo: users.pseudo })
        .from(disputeMessages)
        .innerJoin(users, eq(users.id, disputeMessages.authorId))
        .where(eq(disputeMessages.disputeId, dispute.id))
        .orderBy(asc(disputeMessages.createdAt))
    : [];
  const held = ["paid", "shipped"].includes(o.status) && !o.releasedAt;
  const maxRefund = refundable(o);
  const releaseAt = autoReleaseAt(o, cfg);
  const retour = `/admin/commandes/${o.id}`;

  return (
    <div className="space-y-5">
      <AdminTitle title={`Commande n° ${o.id}`} sub={row.title}>
        <Status value={o.status} />
      </AdminTitle>
      <Flash ok={sp.ok} erreur={sp.erreur} />

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Card>
            <h2 className="mb-3 font-bold">Montants</h2>
            <dl className="grid gap-x-6 gap-y-2 text-[14px] sm:grid-cols-2">
              <Row k="Article" v={euros(o.itemCents)} />
              <Row k="Hallyu Ready Protect" v={o.feeCents ? euros(o.feeCents) : "Offert"} />
              <Row k="Livraison payée" v={euros(o.shippingCents)} />
              <Row k="Coût réel livraison" v={o.shippingCostCents != null ? euros(o.shippingCostCents) : o.shippingPayee === "seller" ? "Payée par le vendeur" : "—"} />
              <Row k="Gardé par Hallyu Ready" v={euros(o.feeCents + (o.shippingPayee === "platform" ? o.shippingCents : 0))} />
              <Row k="Total acheteur" v={euros(o.itemCents + o.feeCents + o.shippingCents)} strong />
              <Row k="Déjà remboursé" v={euros(o.refundedCents)} />
              <Row k="Dû au vendeur" v={euros(payoutDue(o))} strong />
              <Row k="Versement" v={o.releasedAt ? `${d(o.releasedAt)} (${o.releasedBy})` : "Non versé"} />
            </dl>
          </Card>

          <Card>
            <h2 className="mb-3 font-bold">Parcours</h2>
            <dl className="grid gap-x-6 gap-y-2 text-[14px] sm:grid-cols-2">
              <Row k="Acheteur" v={`@${row.buyer} · ${row.buyerEmail}`} />
              <Row k="Vendeur" v={`@${row.seller} · ${row.sellerEmail}`} />
              <Row k="Commande" v={d(o.createdAt)} />
              <Row k="Paiement" v={d(o.paidAt)} />
              <Row k="Expédition" v={`${d(o.shippedAt)}${o.tracking ? ` · ${o.tracking}` : ""}`} />
              <Row k="Livraison" v={`${o.shippingMethod ? METHOD_LABEL[o.shippingMethod as ShipMethod] : "—"}${o.shippingCarrier ? ` · ${o.shippingCarrier}` : ""}`} />
              {o.relayPoint && <Row k="Point relais" v={`${o.relayPoint.name}, ${o.relayPoint.zip} ${o.relayPoint.city} (n° ${o.relayPoint.id})`} />}
              {o.packlinkRef && <Row k="Packlink" v={o.packlinkRef} />}
              {o.demo && <Row k="Mode" v="Démo (aucun paiement réel)" />}
            </dl>
          </Card>

          {dispute && <DisputeThread dispute={dispute} messages={thread} retour={retour} canPost asAdmin />}
          {dispute && (
            <Link href={`/admin/litiges/${dispute.id}`} className="text-[14px] font-semibold underline">Ouvrir le litige</Link>
          )}
        </div>

        <div className="space-y-5">
          <Card>
            <p className="flex items-center gap-2 font-bold"><Shield size={18} className="text-seal" /> Séquestre</p>
            {held ? (
              <>
                <p className="mt-1 text-[14px] text-stone">
                  {euros(payoutDue(o))} bloqués.{" "}
                  {dispute?.status === "open"
                    ? "Litige ouvert : pas de libération automatique."
                    : releaseAt
                      ? `Libération automatique le ${releaseAt.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}.`
                      : "En attente d'expédition."}
                </p>
                <form action={adminReleaseFunds} className="mt-3">
                  <input type="hidden" name="orderId" value={o.id} />
                  <input type="hidden" name="retour" value={retour} />
                  <button className="btn w-full">Libérer {euros(payoutDue(o))} au vendeur</button>
                </form>
              </>
            ) : (
              <p className="mt-1 text-[14px] text-stone">{o.releasedAt ? `Versé le ${d(o.releasedAt)}.` : "Rien de bloqué."}</p>
            )}
          </Card>

          {o.shippingMethod && o.shippingMethod !== "main_propre" && ["paid", "shipped", "delivered"].includes(o.status) && (
            <Card>
              <p className="font-bold">Étiquette d&apos;envoi</p>
              <p className="mt-1 text-[14px]">
                {o.labelStatus === "ready" ? "Prête" : o.labelStatus === "error" ? "Erreur" : o.labelStatus === "pending" ? "En attente" : "Non éditée"}
                {o.labelProvider ? ` · ${o.labelProvider === "mondialrelay" ? "Mondial Relay" : o.labelProvider === "packlink" ? "Packlink" : "manuelle"}` : ""}
                {o.shipmentNumber ? ` · n° ${o.shipmentNumber}` : ""}
              </p>
              {o.labelError && <p className="mt-1 text-[13px] text-alert">{o.labelError}</p>}
              {o.labelUrl && (
                <a href={`/api/commande/etiquette?id=${o.id}`} target="_blank" rel="noreferrer" className="btn mt-3 w-full">Ouvrir l&apos;étiquette</a>
              )}
              {o.labelStatus !== "ready" && ["paid", "shipped"].includes(o.status) && (
                <>
                  <form action={adminGenerateLabel} className="mt-3">
                    <input type="hidden" name="orderId" value={o.id} />
                    <button className="btn w-full">Éditer l&apos;étiquette</button>
                  </form>
                  <form action={adminSetLabel} className="mt-3 space-y-2 border-t border-line pt-3">
                    <p className="text-[13px] font-semibold">Ou colle le lien d&apos;une étiquette achetée à la main</p>
                    <input type="hidden" name="orderId" value={o.id} />
                    <input name="labelUrl" required placeholder="https://… (PDF)" className="field" />
                    <input name="shipmentNumber" placeholder="N° d'expédition (facultatif)" className="field" />
                    <button className="btn-ghost w-full">Enregistrer l&apos;étiquette</button>
                  </form>
                </>
              )}
            </Card>
          )}

          {maxRefund > 0 && ["paid", "shipped", "delivered"].includes(o.status) && (
            <Card>
              <p className="font-bold">Rembourser l&apos;acheteur</p>
              <form action={adminRefund} className="mt-3 space-y-3">
                <input type="hidden" name="orderId" value={o.id} />
                <input type="hidden" name="retour" value={retour} />
                <label className="block">
                  <span className="text-[13px] font-semibold">Montant (max {euros(maxRefund)})</span>
                  <input name="amount" required inputMode="decimal" defaultValue={eur(maxRefund)} className="field mt-1" />
                </label>
                <label className="block">
                  <span className="text-[13px] font-semibold">Motif (envoyé aux deux parties)</span>
                  <input name="reason" required placeholder="Colis perdu, article non conforme…" className="field mt-1" />
                </label>
                <label className="flex items-center gap-2 text-[14px]">
                  <input type="checkbox" name="relist" value="1" className="h-4 w-4 accent-ink" /> Remettre l&apos;annonce en ligne (remboursement total)
                </label>
                {o.releasedAt && (
                  <label className="flex items-center gap-2 text-[14px]">
                    <input type="checkbox" name="recover" value="1" defaultChecked className="h-4 w-4 accent-ink" /> Reprendre la somme au vendeur (déjà payé)
                  </label>
                )}
                <button className="btn w-full bg-seal hover:bg-seal/90">Rembourser</button>
                <p className="text-[12px] text-stone">{o.demo ? "Commande démo : aucun mouvement Stripe." : "Remboursement immédiat sur le moyen de paiement de l'acheteur via Stripe."}</p>
              </form>
            </Card>
          )}

          {refundRows.length > 0 && (
            <Card>
              <p className="font-bold">Remboursements</p>
              <ul className="mt-2 divide-y divide-line text-[14px]">
                {refundRows.map((r) => (
                  <li key={r.id} className="py-2">
                    <span className="font-bold">{euros(r.amountCents)}</span> · {d(r.createdAt)}
                    <span className="block text-[13px] text-stone">{r.reason}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3 border-b border-line/60 pb-1.5">
      <dt className="text-stone">{k}</dt>
      <dd className={`text-right ${strong ? "font-extrabold" : ""}`}>{v}</dd>
    </div>
  );
}
