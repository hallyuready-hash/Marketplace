import Link from "next/link";
import { alias } from "drizzle-orm/pg-core";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { disputes, listings, orders, users, walletEntries } from "@/lib/schema";
import { euros } from "@/lib/format";
import { adminReleaseFunds, adminSaveEscrow } from "@/app/actions";
import { autoReleaseAt, getEscrowConfig, payoutDue } from "@/lib/escrow";
import { AdminTitle, Card, Kpi, Status, Table } from "@/components/AdminUI";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata = { title: "Séquestre" };
type SP = Promise<Record<string, string | undefined>>;

export default async function Escrow({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cfg = await getEscrowConfig();
  const buyer = alias(users, "buyer");
  const seller = alias(users, "seller");
  const rows = await db
    .select({ o: orders, title: listings.title, buyer: buyer.pseudo, seller: seller.pseudo, sellerReady: seller.stripeOnboarded })
    .from(orders)
    .innerJoin(listings, eq(listings.id, orders.listingId))
    .innerJoin(buyer, eq(buyer.id, orders.buyerId))
    .innerJoin(seller, eq(seller.id, orders.sellerId))
    .where(and(inArray(orders.status, ["paid", "shipped"]), isNull(orders.releasedAt)))
    .orderBy(asc(orders.createdAt));
  const open = rows.length
    ? await db.select({ orderId: disputes.orderId, id: disputes.id }).from(disputes).where(and(inArray(disputes.orderId, rows.map((r) => r.o.id)), eq(disputes.status, "open")))
    : [];
  const [walletTotal] = await db.select({ v: sql<number>`coalesce(sum(${walletEntries.amountCents}), 0)`.mapWith(Number) }).from(walletEntries);
  const disputeOf = new Map(open.map((d) => [d.orderId, d.id]));
  const total = rows.reduce((s, r) => s + r.o.itemCents + r.o.feeCents + r.o.shippingCents - r.o.refundedCents, 0);
  const sellers = rows.reduce((s, r) => s + payoutDue(r.o), 0);
  const frozen = rows.filter((r) => disputeOf.has(r.o.id)).reduce((s, r) => s + payoutDue(r.o), 0);
  const soon = rows.filter((r) => {
    const at = autoReleaseAt(r.o, cfg);
    return at && at.getTime() < Date.now() + 86400000 && !disputeOf.has(r.o.id);
  });

  return (
    <div className="space-y-6">
      <AdminTitle title="Séquestre" sub="L'argent des acheteurs reste bloqué jusqu'à la réception confirmée, au délai écoulé ou à ta décision" />
      <Flash ok={sp.ok} erreur={sp.erreur} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi label="Fonds bloqués" value={euros(total)} hint={`${rows.length} commande${rows.length > 1 ? "s" : ""}`} />
        <Kpi label="Dû aux vendeurs" value={euros(sellers)} hint="à verser à la réception" />
        <Kpi label="Gelé par un litige" value={euros(frozen)} hint={`${disputeOf.size} litige${disputeOf.size > 1 ? "s" : ""} ouvert${disputeOf.size > 1 ? "s" : ""}`} />
        <Kpi label="Libération sous 24 h" value={soon.length} hint="automatique, sans litige" />
        <Kpi label="Soldes des wallets" value={euros(walletTotal.v)} hint="dû aux membres, retirable ou utilisable" />
      </div>

      <Card>
        <form action={adminSaveEscrow} className="flex flex-wrap items-end gap-4">
          <label className="block">
            <span className="text-[13px] font-semibold">Libération auto après expédition (jours)</span>
            <input name="autoReleaseDays" type="number" min={1} max={60} defaultValue={cfg.autoReleaseDays} className="field mt-1 w-32" />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Après remise en main propre (jours)</span>
            <input name="handoverDays" type="number" min={1} max={60} defaultValue={cfg.handoverDays} className="field mt-1 w-32" />
          </label>
          <button className="btn">Enregistrer</button>
          <p className="basis-full text-[12px] text-stone">
            Vérification automatique chaque matin. Si l&apos;acheteur ouvre un litige, la libération est suspendue jusqu&apos;à ta décision.
          </p>
        </form>
      </Card>

      {rows.length === 0 ? (
        <Card><p className="text-[14px] text-stone">Aucun fonds bloqué pour l&apos;instant.</p></Card>
      ) : (
        <Table head={["Commande", "Vendeur ← acheteur", "Bloqué", "Dû vendeur", "Statut", "Libération", ""]}>
          {rows.map(({ o, title, buyer, seller, sellerReady }) => {
            const at = autoReleaseAt(o, cfg);
            const dispute = disputeOf.get(o.id);
            return (
              <tr key={o.id} className={dispute ? "bg-seal/5" : ""}>
                <td className="px-4 py-3">
                  <Link href={`/admin/commandes/${o.id}`} className="font-semibold hover:underline">n° {o.id}</Link>
                  <span className="block max-w-[220px] truncate text-[12px] text-stone">{title}</span>
                </td>
                <td className="px-4 py-3 text-[13px]">
                  @{seller}
                  {!sellerReady && !o.demo && <span className="block text-alert">paiements non activés</span>}
                  <span className="block text-stone">← @{buyer}</span>
                </td>
                <td className="px-4 py-3">{euros(o.itemCents + o.feeCents + o.shippingCents - o.refundedCents)}</td>
                <td className="px-4 py-3 font-bold">{euros(payoutDue(o))}</td>
                <td className="px-4 py-3"><Status value={o.status} /></td>
                <td className="px-4 py-3 text-[13px]">
                  {dispute ? (
                    <Link href={`/admin/litiges/${dispute}`} className="font-bold text-seal underline">Litige en cours</Link>
                  ) : at ? (
                    at.toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" })
                  ) : (
                    <span className="text-stone">après expédition</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <form action={adminReleaseFunds}>
                    <input type="hidden" name="orderId" value={o.id} />
                    <input type="hidden" name="retour" value="/admin/sequestre" />
                    <button className="rounded-[8px] border border-line px-2.5 py-1.5 text-[13px] font-semibold hover:border-ink">Libérer</button>
                  </form>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}
