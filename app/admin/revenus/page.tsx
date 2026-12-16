import Link from "next/link";
import { and, desc, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, orders } from "@/lib/schema";
import { euros } from "@/lib/format";
import { UNIVERSES } from "@/lib/constants";
import { AdminTitle, Card, Kpi, Table } from "@/components/AdminUI";
import Shield from "@/components/Shield";

export const dynamic = "force-dynamic";
export const metadata = { title: "Revenus et marges" };
type SP = Promise<Record<string, string | undefined>>;

const PERIODS: [string, string, number | null][] = [
  ["30", "30 jours", 30],
  ["90", "90 jours", 90],
  ["365", "12 mois", 365],
  ["tout", "Depuis le début", null],
];

type O = typeof orders.$inferSelect & { universe: string };

/** Ce que la plateforme garde sur une commande */
function margin(o: O) {
  const refunded = o.status === "refunded";
  const protect = refunded ? 0 : o.feeCents;
  const ship =
    o.shippingPayee === "platform" && o.shippingCostCents != null
      ? refunded
        ? -o.shippingCostCents
        : o.shippingCents - o.shippingCostCents
      : 0;
  return { protect, ship, total: protect + ship };
}

export default async function Revenue({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const period = PERIODS.find((p) => p[0] === sp.p) ?? PERIODS[0];
  const since = period[2] ? new Date(Date.now() - period[2] * 86400000) : null;
  const rows: O[] = (
    await db
      .select({ o: orders, universe: listings.universe })
      .from(orders)
      .innerJoin(listings, eq(listings.id, orders.listingId))
      .where(
        and(
          inArray(orders.status, ["paid", "shipped", "delivered", "refunded"]),
          isNotNull(orders.paidAt),
          since ? gte(orders.paidAt, since) : undefined,
          eq(orders.demo, sp.demo === "1")
        )
      )
      .orderBy(desc(orders.paidAt))
      .limit(10000)
  ).map((r) => ({ ...r.o, universe: r.universe }));

  const sum = (f: (o: O) => number) => rows.reduce((s, o) => s + f(o), 0);
  const gmv = sum((o) => o.itemCents);
  const protect = sum((o) => margin(o).protect);
  const protectLost = sum((o) => (o.status === "refunded" ? o.feeCents : 0));
  const ship = sum((o) => margin(o).ship);
  const refunded = sum((o) => o.refundedCents);
  const net = protect + ship;
  const withProtect = rows.filter((o) => o.feeCents > 0).length;

  // Par mois
  const months = new Map<string, { n: number; gmv: number; protect: number; ship: number; refunded: number }>();
  for (const o of rows) {
    const k = o.paidAt!.toISOString().slice(0, 7);
    const m = months.get(k) ?? { n: 0, gmv: 0, protect: 0, ship: 0, refunded: 0 };
    const mg = margin(o);
    m.n++;
    m.gmv += o.itemCents;
    m.protect += mg.protect;
    m.ship += mg.ship;
    m.refunded += o.refundedCents;
    months.set(k, m);
  }
  // Par univers
  const byUni = UNIVERSES.map((u) => {
    const list = rows.filter((o) => o.universe === u.slug);
    return { u, n: list.length, gmv: list.reduce((s, o) => s + o.itemCents, 0), protect: list.reduce((s, o) => s + margin(o).protect, 0) };
  }).filter((x) => x.n > 0);

  return (
    <div className="space-y-6">
      <AdminTitle title="Revenus et marges" sub="Ce que gagne Hallyu Ready : Hallyu Ready Protect et marge sur la livraison (0 % de commission vendeur)">
        <nav className="flex flex-wrap gap-2 text-[14px]">
          {PERIODS.map(([k, label]) => (
            <Link key={k} href={`/admin/revenus?p=${k}${sp.demo === "1" ? "&demo=1" : ""}`} className={`rounded-full px-3 py-1.5 font-semibold ${period[0] === k ? "bg-ink text-white" : "bg-white"}`}>
              {label}
            </Link>
          ))}
          <Link href={`/admin/revenus?p=${period[0]}${sp.demo === "1" ? "" : "&demo=1"}`} className="rounded-full bg-white px-3 py-1.5 font-semibold text-stone">
            {sp.demo === "1" ? "Voir le réel" : "Voir la démo"}
          </Link>
        </nav>
      </AdminTitle>
      {sp.demo === "1" && <p className="rounded-[10px] bg-white px-4 py-2 text-[13px] font-semibold">Commandes de démonstration (sans paiement réel).</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Marge nette" value={euros(net)} hint="Protect + marge livraison" />
        <Kpi label="Hallyu Ready Protect" value={euros(protect)} hint={`${withProtect} commande${withProtect > 1 ? "s" : ""} · ${euros(protectLost)} rendus`} />
        <Kpi label="Marge livraison" value={euros(ship)} hint="Packlink : payé − coût réel" />
        <Kpi label="Volume vendu" value={euros(gmv)} hint={`${rows.length} commande${rows.length > 1 ? "s" : ""} · ${euros(refunded)} remboursés`} />
      </div>

      <Card>
        <p className="flex items-center gap-2 font-bold"><Shield size={18} className="text-seal" /> Taux de marge</p>
        <p className="mt-1 text-[14px] text-stone">
          {gmv > 0 ? `${((net / gmv) * 100).toFixed(1).replace(".", ",")} % du volume vendu` : "Pas encore de ventes sur la période."} · panier moyen{" "}
          {rows.length ? euros(Math.round(gmv / rows.length)) : "—"} · Protect moyen {withProtect ? euros(Math.round(protect / withProtect)) : "—"}
        </p>
        <p className="mt-2 text-[12px] text-stone">
          Les remboursements faits après le versement au vendeur, sans reprise de la somme, sont pris sur ton solde Stripe : vérifie-les dans Stripe.
        </p>
      </Card>

      {months.size > 0 && (
        <Table head={["Mois", "Commandes", "Volume", "Protect", "Livraison", "Remboursé", "Marge"]}>
          {[...months.entries()].map(([k, m]) => (
            <tr key={k}>
              <td className="px-4 py-3 font-semibold">{new Date(`${k}-01T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</td>
              <td className="px-4 py-3">{m.n}</td>
              <td className="px-4 py-3">{euros(m.gmv)}</td>
              <td className="px-4 py-3">{euros(m.protect)}</td>
              <td className="px-4 py-3">{euros(m.ship)}</td>
              <td className="px-4 py-3">{euros(m.refunded)}</td>
              <td className="px-4 py-3 font-extrabold">{euros(m.protect + m.ship)}</td>
            </tr>
          ))}
        </Table>
      )}

      {byUni.length > 0 && (
        <Table head={["Univers", "Commandes", "Volume", "Protect"]}>
          {byUni.map(({ u, n, gmv, protect }) => (
            <tr key={u.slug}>
              <td className="px-4 py-3 font-semibold">
                <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: u.line }} />
                {u.name}
              </td>
              <td className="px-4 py-3">{n}</td>
              <td className="px-4 py-3">{euros(gmv)}</td>
              <td className="px-4 py-3">{euros(protect)}</td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
