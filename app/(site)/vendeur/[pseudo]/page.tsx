/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, avg, count, desc, eq, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders, reviews, trades, users } from "@/lib/schema";
import { searchListings } from "@/lib/queries";
import { currentUser } from "@/lib/auth";
import { timeAgo } from "@/lib/format";
import Grid from "@/components/Grid";
import Avatar from "@/components/Avatar";
import CopyLink from "@/components/CopyLink";

export const dynamic = "force-dynamic";
type P = Promise<{ pseudo: string }>;
type SP = Promise<Record<string, string | undefined>>;

async function findSeller(raw: string) {
  const pseudo = decodeURIComponent(raw).replace(/^@/, "");
  return db.query.users.findFirst({ where: sql`lower(${users.pseudo}) = ${pseudo.toLowerCase()}` });
}

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const u = await findSeller((await params).pseudo);
  if (!u) return {};
  const name = u.shopName ?? `@${u.pseudo}`;
  return {
    title: `${name} : boutique K-pop`,
    description: u.bio ?? `Photocards, albums et merch K-pop vendus par @${u.pseudo}.`,
    openGraph: u.avatar?.startsWith("http") ? { images: [u.avatar] } : undefined,
  };
}

export default async function ShopPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const u = await findSeller((await params).pseudo);
  if (!u) notFound();
  const sp = await searchParams;
  const viewer = await currentUser();
  const mine = viewer?.id === u.id;
  const accent = u.accent ?? "#111111";

  const [items, revs, [rating], [sales], [swaps]] = await Promise.all([
    searchListings({ vendeur: String(u.id), limit: 200 }),
    db
      .select({ rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt, author: users.pseudo })
      .from(reviews)
      .innerJoin(users, eq(users.id, reviews.authorId))
      .where(eq(reviews.targetId, u.id))
      .orderBy(desc(reviews.createdAt))
      .limit(30),
    db.select({ n: count(), a: avg(reviews.rating) }).from(reviews).where(eq(reviews.targetId, u.id)),
    db.select({ n: count() }).from(orders).where(and(eq(orders.sellerId, u.id), eq(orders.status, "delivered"))),
    db.select({ n: count() }).from(trades).where(and(eq(trades.status, "completed"), or(eq(trades.proposerId, u.id), eq(trades.receiverId, u.id)))),
  ]);
  const groupsInShop = Array.from(new Map(items.filter((l) => l.groupSlug).map((l) => [l.groupSlug!, l.groupName!])).entries());
  const shown = sp.groupe ? items.filter((l) => l.groupSlug === sp.groupe) : items;
  const tab = sp.onglet === "avis" ? "avis" : "annonces";
  const base = `/@${u.pseudo}`;

  return (
    <div>
      {/* Bannière */}
      <div
        className="-mx-4 h-[150px] overflow-hidden sm:mx-0 sm:h-[230px] sm:rounded-[16px]"
        style={{ background: u.banner ? "#111" : `linear-gradient(120deg, ${accent} 0%, ${accent}cc 55%, ${accent}88 100%)` }}
      >
        {u.banner && <img src={u.banner} alt="" className="h-full w-full object-cover" />}
      </div>

      {/* Identité */}
      <div className="relative px-1 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <span className="-mt-12 shrink-0 rounded-full bg-white p-1 sm:-mt-16">
              <Avatar src={u.avatar} name={u.shopName ?? u.pseudo} size={104} />
            </span>
            <div className="min-w-0 pb-1">
              <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.04em] sm:text-[32px]">{u.shopName ?? `@${u.pseudo}`}</h1>
              <p className="text-[14px] text-stone">@{u.pseudo} · membre {timeAgo(u.createdAt)}</p>
            </div>
          </div>
          <div className="flex gap-2 pb-2">
            {mine ? (
              <Link href="/compte/boutique" className="rounded-[10px] px-4 py-2.5 text-[14px] font-bold text-white" style={{ background: accent }}>
                Personnaliser
              </Link>
            ) : null}
            <CopyLink path={base} color={accent} />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {u.stripeOnboarded && <span className="rounded-[4px] bg-jade/10 px-2 py-0.5 text-[12px] font-bold text-jade">Identité vérifiée</span>}
          {rating.n >= 3 && Number(rating.a) >= 4.5 && <span className="rounded-[4px] bg-muted px-2 py-0.5 text-[12px] font-bold">Vendeur apprécié</span>}
        </div>
        {u.bio && <p className="mt-3 max-w-2xl whitespace-pre-line text-[15px]">{u.bio}</p>}

        <dl className="mt-5 grid max-w-2xl grid-cols-4 divide-x divide-line rounded-[12px] border border-line text-center">
          {[
            [items.length, "en ligne"],
            [sales.n, "ventes"],
            [swaps.n, "échanges"],
            [rating.n ? `★ ${Number(rating.a).toFixed(1)}` : "—", `${rating.n} avis`],
          ].map(([v, k]) => (
            <div key={String(k)} className="px-2 py-3">
              <dd className="text-[20px] font-extrabold leading-none">{v}</dd>
              <dt className="mt-1 text-[12px] text-stone">{k}</dt>
            </div>
          ))}
        </dl>
      </div>

      {/* Onglets */}
      <nav className="mt-8 flex gap-6 border-b border-line">
        {[
          ["annonces", `Annonces (${items.length})`, base],
          ["avis", `Avis (${rating.n})`, `${base}?onglet=avis`],
        ].map(([k, label, href]) => (
          <Link key={k} href={href} className="-mb-px border-b-[3px] py-3 text-[15px] font-bold" style={{ borderColor: tab === k ? accent : "transparent", color: tab === k ? undefined : "#767676" }}>
            {label}
          </Link>
        ))}
      </nav>

      {tab === "annonces" ? (
        <section className="mt-5">
          {groupsInShop.length > 1 && (
            <div className="scroll-row -mx-4 mb-4 gap-2 px-4">
              <Link href={base} className="shrink-0 rounded-full border px-4 py-1.5 text-[14px] font-semibold" style={!sp.groupe ? { background: accent, borderColor: accent, color: "#fff" } : undefined}>
                Tout
              </Link>
              {groupsInShop.map(([slug, name]) => (
                <Link key={slug} href={`${base}?groupe=${slug}`} className="shrink-0 rounded-full border border-line px-4 py-1.5 text-[14px] font-semibold" style={sp.groupe === slug ? { background: accent, borderColor: accent, color: "#fff" } : undefined}>
                  {name}
                </Link>
              ))}
            </div>
          )}
          <Grid items={shown} empty="Aucune annonce en ligne pour le moment." />
        </section>
      ) : (
        <section className="mt-5 max-w-2xl">
          {revs.length === 0 ? (
            <p className="text-[14px] text-stone">Pas encore d&apos;avis.</p>
          ) : (
            <ul className="divide-y divide-line rounded-[12px] border border-line">
              {revs.map((r, i) => (
                <li key={i} className="px-4 py-3">
                  <p className="text-[14px]">
                    <span className="font-bold">{"★".repeat(r.rating)}<span className="text-line">{"★".repeat(5 - r.rating)}</span></span>
                    <span className="text-stone"> · @{r.author} · {timeAgo(r.createdAt)}</span>
                  </p>
                  {r.comment && <p className="mt-1 text-[14px]">{r.comment}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
