import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { disputeMessages, disputes, listings, orders, users } from "@/lib/schema";
import { euros } from "@/lib/format";
import { adminCloseDispute, adminRefund, adminReleaseFunds } from "@/app/actions";
import { payoutDue, refundable } from "@/lib/escrow";
import { AdminTitle, Card } from "@/components/AdminUI";
import DisputeThread from "@/components/DisputeThread";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata = { title: "Litige" };
type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;
const eur = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export default async function DisputePage({ params, searchParams }: { params: P; searchParams: SP }) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const d = await db.query.disputes.findFirst({ where: eq(disputes.id, id || 0) });
  if (!d) notFound();
  const o = (await db.query.orders.findFirst({ where: eq(orders.id, d.orderId) }))!;
  const l = await db.query.listings.findFirst({ where: eq(listings.id, o.listingId) });
  const thread = await db
    .select({ id: disputeMessages.id, role: disputeMessages.role, body: disputeMessages.body, images: disputeMessages.images, createdAt: disputeMessages.createdAt, pseudo: users.pseudo })
    .from(disputeMessages)
    .innerJoin(users, eq(users.id, disputeMessages.authorId))
    .where(eq(disputeMessages.disputeId, d.id))
    .orderBy(asc(disputeMessages.createdAt));
  const retour = `/admin/litiges/${d.id}`;
  const open = d.status === "open";
  const max = refundable(o);

  return (
    <div className="space-y-5">
      <AdminTitle title={`Litige n° ${d.id}`} sub={`Commande n° ${o.id} · ${l?.title ?? ""}`}>
        <Link href={`/admin/commandes/${o.id}`} className="btn-ghost">Voir la commande</Link>
      </AdminTitle>
      <Flash ok={sp.ok} erreur={sp.erreur} />
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <DisputeThread dispute={d} messages={thread} retour={retour} canPost asAdmin />
        <div className="space-y-4">
          <Card>
            <p className="font-bold">Trancher</p>
            <p className="mt-1 text-[13px] text-stone">
              Payé par l&apos;acheteur : {euros(o.itemCents + o.feeCents + o.shippingCents)} · dû au vendeur : {euros(payoutDue(o))}
            </p>
            {!open && <p className="mt-2 text-[14px] font-semibold">Litige déjà résolu.</p>}
          </Card>
          {open && max > 0 && (
            <Card>
              <p className="font-bold">1. Rembourser l&apos;acheteur</p>
              <form action={adminRefund} className="mt-3 space-y-2">
                <input type="hidden" name="orderId" value={o.id} />
                <input type="hidden" name="retour" value={retour} />
                <div className="flex gap-2">
                  <input name="amount" inputMode="decimal" defaultValue={eur(max)} aria-label="Montant" className="field" />
                  <span className="self-center text-stone">€</span>
                </div>
                <input name="reason" required placeholder="Décision expliquée aux deux parties" className="field" />
                <label className="flex items-center gap-2 text-[13px]">
                  <input type="checkbox" name="relist" value="1" className="h-4 w-4 accent-ink" /> Remettre l&apos;annonce en ligne
                </label>
                <button className="btn w-full bg-seal hover:bg-seal/90">Rembourser</button>
                <p className="text-[12px] text-stone">Partiel : le reste sera versé au vendeur quand tu libères les fonds.</p>
              </form>
            </Card>
          )}
          {open && !o.releasedAt && (
            <Card>
              <p className="font-bold">2. Donner raison au vendeur</p>
              <form action={adminReleaseFunds} className="mt-3">
                <input type="hidden" name="orderId" value={o.id} />
                <input type="hidden" name="retour" value={retour} />
                <button className="btn w-full">Libérer {euros(payoutDue(o))} au vendeur</button>
              </form>
            </Card>
          )}
          {open && (
            <Card>
              <p className="font-bold">3. Clore sans mouvement d&apos;argent</p>
              <form action={adminCloseDispute} className="mt-3 space-y-2">
                <input type="hidden" name="disputeId" value={d.id} />
                <input name="resolution" placeholder="Ex. : accord trouvé entre les deux fans" className="field" />
                <button className="btn-ghost w-full">Clore le litige</button>
                <p className="text-[12px] text-stone">Les fonds restent bloqués et repartent dans le circuit normal (libération auto).</p>
              </form>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
