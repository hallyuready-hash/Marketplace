import "server-only";
import { and, eq, isNull, ne, or } from "drizzle-orm";
import { db } from "./db";
import { notifications, users, wishes, follows, requests, type Listing } from "./schema";

export async function notify(
  userId: number,
  type: string,
  title: string,
  body?: string,
  href?: string
) {
  await db.insert(notifications).values({ userId, type, title, body, href });
}

/** Notification au compte administrateur (ADMIN_EMAIL), s'il existe */
export async function notifyAdmin(type: string, title: string, body?: string, href?: string) {
  const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  if (!email) return;
  const admin = await db.query.users.findFirst({ where: (u, { sql }) => sql`lower(${u.email}) = ${email}` });
  if (admin) await notify(admin.id, type, title, body, href);
}

/**
 * Quand une annonce est publiée : prévient les fans dont la wishlist correspond,
 * puis les fans qui suivent le groupe (une seule notification par personne).
 */
export async function notifyNewListing(l: Listing, label: string) {
  if (!l.groupId) return;
  const href = `/annonce/${l.id}`;
  const matched = await db
    .selectDistinct({ userId: wishes.userId })
    .from(wishes)
    .where(
      and(
        eq(wishes.groupId, l.groupId),
        ne(wishes.userId, l.sellerId),
        l.memberId
          ? or(isNull(wishes.memberId), eq(wishes.memberId, l.memberId))
          : isNull(wishes.memberId),
        l.albumId
          ? or(isNull(wishes.albumId), eq(wishes.albumId, l.albumId))
          : isNull(wishes.albumId)
      )
    );
  const done = new Set<number>();
  for (const m of matched) {
    done.add(m.userId);
    await notify(
      m.userId,
      "wishlist",
      "Une carte de ta wishlist vient d'arriver",
      label,
      href
    );
  }
  // Recherches « Je cherche » ouvertes qui correspondent
  const reqs = await db
    .select({ id: requests.id, userId: requests.userId, budgetCents: requests.budgetCents })
    .from(requests)
    .where(
      and(
        eq(requests.status, "open"),
        eq(requests.groupId, l.groupId),
        ne(requests.userId, l.sellerId),
        l.memberId ? or(isNull(requests.memberId), eq(requests.memberId, l.memberId)) : isNull(requests.memberId),
        l.albumId ? or(isNull(requests.albumId), eq(requests.albumId, l.albumId)) : isNull(requests.albumId)
      )
    );
  for (const r of reqs) {
    if (done.has(r.userId)) continue;
    if (r.budgetCents && l.priceCents && l.priceCents > r.budgetCents) continue;
    done.add(r.userId);
    await notify(r.userId, "demande", "Une annonce correspond à ta recherche", label, href);
  }
  const followers = await db
    .select({ userId: follows.userId })
    .from(follows)
    .where(and(eq(follows.groupId, l.groupId), ne(follows.userId, l.sellerId)));
  for (const f of followers) {
    if (done.has(f.userId)) continue;
    await notify(f.userId, "follow", "Nouvelle annonce d'un groupe que tu suis", label, href);
  }
}
