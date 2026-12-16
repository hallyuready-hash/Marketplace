import type { MetadataRoute } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { groups, listings, users } from "@/lib/schema";
import { CITIES, UNIVERSES } from "@/lib/constants";
import { POSTS } from "@/lib/blog";
import { siteUrl } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [gs, ls, shops] = await Promise.all([
    db.select({ slug: groups.slug }).from(groups),
    db
      .select({ id: listings.id, createdAt: listings.createdAt })
      .from(listings)
      .where(eq(listings.status, "active"))
      .orderBy(desc(listings.createdAt))
      .limit(5000),
    db
      .selectDistinct({ pseudo: users.pseudo })
      .from(users)
      .innerJoin(listings, eq(listings.sellerId, users.id))
      .where(eq(listings.status, "active")),
  ]);
  return [
    { url: base, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/photocards`, changeFrequency: "hourly", priority: 0.9 },
    ...UNIVERSES.map((u) => ({ url: `${base}/u/${u.slug}`, priority: 0.7 })),
    ...CITIES.map((c) => ({ url: `${base}/ville/${c.slug}`, priority: 0.8 })),
    { url: `${base}/je-cherche`, changeFrequency: "hourly" as const, priority: 0.7 },
    { url: `${base}/blog`, priority: 0.6 },
    ...POSTS.map((p) => ({ url: `${base}/blog/${p.slug}`, priority: 0.6 })),
    ...["faq", "mentions-legales", "cgv", "cgu", "confidentialite", "rgpd", "mediation"].map((s) => ({ url: `${base}/${s}`, priority: 0.3 })),
    ...gs.map((g) => ({ url: `${base}/groupe/${g.slug}`, priority: 0.8 })),
    ...shops.map((s) => ({ url: `${base}/vendeur/${s.pseudo}`, priority: 0.5 })),
    ...ls.map((l) => ({ url: `${base}/annonce/${l.id}`, lastModified: l.createdAt, priority: 0.6 })),
  ];
}
