import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { reviews, users } from "@/lib/schema";
import { searchListings } from "@/lib/queries";
import { timeAgo } from "@/lib/format";
import Grid from "@/components/Grid";

export const dynamic = "force-dynamic";
type P = Promise<{ pseudo: string }>;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  return { title: `@${decodeURIComponent((await params).pseudo)}` };
}

export default async function SellerPage({ params }: { params: P }) {
  const pseudo = decodeURIComponent((await params).pseudo);
  const u = await db.query.users.findFirst({ where: eq(users.pseudo, pseudo) });
  if (!u) notFound();
  const [items, revs] = await Promise.all([
    searchListings({ vendeur: String(u.id), limit: 100 }),
    db
      .select({ rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt, author: users.pseudo })
      .from(reviews)
      .innerJoin(users, eq(users.id, reviews.authorId))
      .where(eq(reviews.targetId, u.id))
      .orderBy(desc(reviews.createdAt))
      .limit(20),
  ]);
  const avg = revs.length ? revs.reduce((a, r) => a + r.rating, 0) / revs.length : null;

  return (
    <div className="space-y-8">
      <header className="panel p-5">
        <h1 className="stamp text-[26px]">@{u.pseudo}</h1>
        <p className="mt-1 text-sm">
          {avg ? `★ ${avg.toFixed(1)} · ${revs.length} avis` : "Pas encore d'avis"} · membre {timeAgo(u.createdAt)}
        </p>
        {u.bio && <p className="mt-3 text-[15px]">{u.bio}</p>}
      </header>
      <section>
        <h2 className="stamp mb-4 text-[19px]">Annonces</h2>
        <Grid items={items} empty="Aucune annonce en ligne." />
      </section>
      {revs.length > 0 && (
        <section>
          <h2 className="stamp mb-4 text-[19px]">Avis</h2>
          <ul className="space-y-2">
            {revs.map((r, i) => (
              <li key={i} className="border border-line bg-card px-4 py-3">
                <p className="text-sm">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)} · @{r.author} · {timeAgo(r.createdAt)}</p>
                {r.comment && <p className="mt-1 text-sm">{r.comment}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
