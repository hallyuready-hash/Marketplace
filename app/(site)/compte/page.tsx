import Link from "next/link";
import type { Metadata } from "next";
import { and, avg, count, desc, eq, gte, inArray, or, sql, sum } from "drizzle-orm";
import { requireUser, isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { follows, listings, notifications, orders, reviews, trades } from "@/lib/schema";
import { stripeEnabled } from "@/lib/stripe";
import { euros, timeAgo } from "@/lib/format";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mon espace" };
type SP = Promise<Record<string, string | undefined>>;

export default async function AccountHome({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/compte");
  const sp = await searchParams;
  const since = new Date(Date.now() - 56 * 86400000);

  const [[sold], [pending], [online], [soldListings], [tr], [rating], [fol], recentSales, notifs] = await Promise.all([
    db.select({ n: count(), v: sum(sql`${orders.itemCents} + ${orders.shippingCents}`) }).from(orders).where(and(eq(orders.sellerId, user.id), eq(orders.status, "delivered"))),
    db.select({ n: count(), v: sum(sql`${orders.itemCents} + ${orders.shippingCents}`) }).from(orders).where(and(eq(orders.sellerId, user.id), inArray(orders.status, ["paid", "shipped"]))),
    db.select({ n: count() }).from(listings).where(and(eq(listings.sellerId, user.id), eq(listings.status, "active"))),
    db.select({ n: count() }).from(listings).where(and(eq(listings.sellerId, user.id), inArray(listings.status, ["sold", "traded"]))),
    db.select({ n: count() }).from(trades).where(and(eq(trades.status, "completed"), or(eq(trades.proposerId, user.id), eq(trades.receiverId, user.id)))),
    db.select({ n: count(), a: avg(reviews.rating) }).from(reviews).where(eq(reviews.targetId, user.id)),
    db.select({ n: count() }).from(follows).where(eq(follows.userId, user.id)),
    db
      .select({ createdAt: orders.createdAt, v: sql<number>`${orders.itemCents} + ${orders.shippingCents}`.mapWith(Number) })
      .from(orders)
      .where(and(eq(orders.sellerId, user.id), inArray(orders.status, ["paid", "shipped", "delivered"]), gte(orders.createdAt, since))),
    db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(5),
  ]);

  // Ventes des 8 dernières semaines
  const weeks = Array.from({ length: 8 }, (_, i) => ({ label: `S-${7 - i}`, v: 0 }));
  for (const s of recentSales) {
    const age = Math.max(0, Math.floor((Date.now() - new Date(s.createdAt).getTime()) / (7 * 86400000)));
    const w = 7 - Math.min(7, age);
    weeks[w].v += s.v;
  }
  weeks[7].label = "Cette sem.";
  const max = Math.max(...weeks.map((w) => w.v), 1);

  const paymentsReady = !stripeEnabled() || user.stripeOnboarded;
  const steps = [
    { done: paymentsReady, label: "Activer mes paiements (vérification d'identité)", href: "/compte/paiements" },
    { done: online.n + soldListings.n > 0, label: "Publier ma première annonce", href: "/vendre" },
    { done: !!(user.avatar && user.bio), label: "Personnaliser ma boutique (photo, bannière, présentation)", href: "/compte/boutique" },
    { done: fol.n > 0, label: "Suivre mes groupes pour recevoir les alertes", href: "/photocards" },
  ];
  const todo = steps.filter((s) => !s.done).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-stone">Bonjour @{user.pseudo}</p>
          <h1 className="text-[28px] font-extrabold tracking-[-0.04em]">Vue d&apos;ensemble</h1>
        </div>
        <div className="flex gap-2">
          {isAdmin(user) && <Link href="/admin" className="btn-ghost px-4 py-2 text-[14px]">Admin</Link>}
          <Link href="/vendre" className="btn bg-seal px-4 py-2 text-[14px] hover:bg-seal">+ Vendre</Link>
        </div>
      </div>
      <Flash erreur={sp.erreur} ok={sp.ok} />

      {!paymentsReady && (
        <Link href="/compte/paiements" className="flex items-center justify-between gap-3 rounded-[12px] border border-seal/30 bg-seal/5 px-4 py-3">
          <span>
            <span className="block font-bold text-seal">Active tes paiements pour pouvoir vendre</span>
            <span className="text-[13px]">Vérification d&apos;identité par Stripe, 5 minutes. Obligatoire pour recevoir ton argent.</span>
          </span>
          <span className="shrink-0 font-bold text-seal">→</span>
        </Link>
      )}

      {/* Chiffres */}
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-[12px] border border-line bg-line lg:grid-cols-4">
        <Stat label="Encaissé" value={euros(Number(sold.v ?? 0))} hint={`${sold.n} vente${sold.n > 1 ? "s" : ""} terminée${sold.n > 1 ? "s" : ""}`} />
        <Stat label="En attente" value={euros(Number(pending.v ?? 0))} hint="Versé à la réception" />
        <Stat label="Annonces en ligne" value={online.n} hint={`${soldListings.n} vendue(s) ou échangée(s)`} href="/compte/annonces" />
        <Stat label="Note vendeur" value={rating.n ? `★ ${Number(rating.a).toFixed(1)}` : "—"} hint={`${rating.n} avis · ${tr.n} échange(s)`} />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Graphique des ventes */}
        <section className="rounded-[12px] border border-line p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[17px] font-bold">Mes ventes · 8 dernières semaines</h2>
            <Link href="/commandes?vue=ventes" className="text-[13px] font-semibold text-stone hover:text-ink">Détail →</Link>
          </div>
          <div className="mt-5 flex h-40 items-end gap-2">
            {weeks.map((w) => (
              <div key={w.label} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-stone">{w.v ? euros(w.v).replace(",00", "") : ""}</span>
                <div className={`w-full rounded-t-[4px] ${w.v ? "bg-ink" : "bg-muted"}`} style={{ height: `${Math.max(4, (w.v / max) * 120)}px` }} />
                <span className="text-[10px] text-stone">{w.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Bien démarrer */}
        <section className="rounded-[12px] border border-line p-5">
          <h2 className="text-[17px] font-bold">{todo ? `Bien démarrer · ${steps.length - todo}/${steps.length}` : "Ton compte est prêt ✓"}</h2>
          <ul className="mt-3 space-y-1">
            {steps.map((s) => (
              <li key={s.label}>
                <Link href={s.href} className="flex items-center gap-3 rounded-[8px] px-2 py-2 hover:bg-muted">
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${s.done ? "bg-jade text-white" : "border-2 border-line"}`}>{s.done ? "✓" : ""}</span>
                  <span className={`text-[14px] ${s.done ? "text-stone line-through" : "font-semibold"}`}>{s.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-[17px] font-bold">Activité récente</h2>
          <Link href="/notifications" className="text-[13px] font-semibold text-stone hover:text-ink">Toutes les alertes →</Link>
        </div>
        {notifs.length === 0 ? (
          <p className="text-[14px] text-stone">Rien pour l&apos;instant.</p>
        ) : (
          <ul className="divide-y divide-line rounded-[12px] border border-line">
            {notifs.map((n) => (
              <li key={n.id}>
                <Link href={n.href ?? "/notifications"} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted">
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold">{n.title}</span>
                    {n.body && <span className="block truncate text-[13px] text-stone">{n.body}</span>}
                  </span>
                  <span className="shrink-0 text-[12px] text-stone">{timeAgo(n.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, hint, href }: { label: string; value: string | number; hint: string; href?: string }) {
  const body = (
    <>
      <p className="text-[13px] text-stone">{label}</p>
      <p className="mt-1 text-[26px] font-extrabold leading-none tracking-[-0.04em]">{value}</p>
      <p className="mt-1 text-[12px] text-stone">{hint}</p>
    </>
  );
  return href ? (
    <Link href={href} className="bg-white px-5 py-5 hover:bg-muted">{body}</Link>
  ) : (
    <div className="bg-white px-5 py-5">{body}</div>
  );
}
