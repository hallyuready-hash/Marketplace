import "server-only";
import { and, asc, desc, eq, gt, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "./db";
import { albums, groups, listings, members, requestOffers, requests, users, wishes } from "./schema";

export type CardListing = {
  id: number;
  title: string;
  priceCents: number | null;
  mode: string;
  condition: string;
  version: string | null;
  official: boolean;
  images: string[];
  status: string;
  universe: string;
  subcategory: string;
  createdAt: Date;
  city: string | null;
  groupId: number | null;
  groupName: string | null;
  groupSlug: string | null;
  groupColor: string | null;
  groupText: string | null;
  memberName: string | null;
  albumTitle: string | null;
  sellerPseudo: string;
};

const cardSelect = {
  id: listings.id,
  title: listings.title,
  priceCents: listings.priceCents,
  mode: listings.mode,
  condition: listings.condition,
  version: listings.version,
  official: listings.official,
  images: listings.images,
  status: listings.status,
  universe: listings.universe,
  subcategory: listings.subcategory,
  createdAt: listings.createdAt,
  city: listings.city,
  groupId: listings.groupId,
  groupName: groups.name,
  groupSlug: groups.slug,
  groupColor: groups.color,
  groupText: groups.textColor,
  memberName: members.name,
  albumTitle: albums.title,
  sellerPseudo: users.pseudo,
};

export type SearchParams = {
  q?: string;
  univers?: string;
  sous?: string;
  groupe?: string; // slug
  membre?: string; // id
  album?: string; // id
  version?: string;
  etat?: string;
  mode?: string;
  officiel?: string;
  tri?: string;
  prixMax?: string; // en euros
  ville?: string; // slug de ville
  ids?: number[];
  vendeur?: string; // id
  limit?: number;
};

export async function searchListings(p: SearchParams): Promise<CardListing[]> {
  const where: SQL[] = [eq(listings.status, "active")];
  if (p.univers) where.push(eq(listings.universe, p.univers));
  if (p.sous) where.push(eq(listings.subcategory, p.sous));
  if (p.groupe) where.push(eq(groups.slug, p.groupe));
  if (p.membre && +p.membre) where.push(eq(listings.memberId, +p.membre));
  if (p.album && +p.album) where.push(eq(listings.albumId, +p.album));
  if (p.version) where.push(eq(listings.version, p.version));
  if (p.etat) where.push(eq(listings.condition, p.etat));
  if (p.ville) where.push(eq(listings.city, p.ville));
  if (p.ids) where.push(p.ids.length ? inArray(listings.id, p.ids) : sql`false`);
  if (p.prixMax && +p.prixMax > 0) where.push(lte(listings.priceCents, Math.round(+p.prixMax * 100)));
  if (p.vendeur && +p.vendeur) where.push(eq(listings.sellerId, +p.vendeur));
  if (p.officiel === "1") where.push(eq(listings.official, true));
  if (p.officiel === "0") where.push(eq(listings.official, false));
  if (p.mode === "vente") where.push(inArray(listings.mode, ["vente", "both"]));
  if (p.mode === "echange") where.push(inArray(listings.mode, ["echange", "both"]));
  if (p.q && p.q.trim()) {
    const q = `%${p.q.trim()}%`;
    where.push(
      or(
        ilike(listings.title, q),
        ilike(groups.name, q),
        ilike(members.name, q),
        ilike(albums.title, q)
      )!
    );
  }
  const order =
    p.tri === "prix_asc"
      ? [sql`${listings.priceCents} asc nulls last`]
      : p.tri === "prix_desc"
        ? [sql`${listings.priceCents} desc nulls last`]
        : [desc(listings.createdAt)];

  return db
    .select(cardSelect)
    .from(listings)
    .innerJoin(users, eq(users.id, listings.sellerId))
    .leftJoin(groups, eq(groups.id, listings.groupId))
    .leftJoin(members, eq(members.id, listings.memberId))
    .leftJoin(albums, eq(albums.id, listings.albumId))
    .where(and(...where))
    .orderBy(...order)
    .limit(p.limit ?? 60);
}

export async function getListing(id: number) {
  const rows = await db
    .select({
      ...cardSelect,
      description: listings.description,
      sellerId: listings.sellerId,
      memberId: listings.memberId,
      albumId: listings.albumId,
      groupHangul: groups.hangul,
      sellerVerified: users.stripeOnboarded,
      sellerAvatar: users.avatar,
      sellerShopName: users.shopName,
      sellerSince: users.createdAt,
      sellerZip: users.shipZip,
      parcel: listings.parcel,
      protect: listings.protect,
      moderationNote: listings.moderationNote,
    })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.sellerId))
    .leftJoin(groups, eq(groups.id, listings.groupId))
    .leftJoin(members, eq(members.id, listings.memberId))
    .leftJoin(albums, eq(albums.id, listings.albumId))
    .where(eq(listings.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function getGroupsWithCounts() {
  const rows = await db
    .select({
      id: groups.id,
      slug: groups.slug,
      name: groups.name,
      hangul: groups.hangul,
      color: groups.color,
      textColor: groups.textColor,
      comebackUntil: groups.comebackUntil,
      comebackLabel: groups.comebackLabel,
      sort: groups.sort,
      count: sql<number>`count(${listings.id})`.mapWith(Number),
    })
    .from(groups)
    .leftJoin(
      listings,
      and(eq(listings.groupId, groups.id), eq(listings.status, "active"))
    )
    .groupBy(groups.id)
    .orderBy(asc(groups.sort), asc(groups.name));
  const now = Date.now();
  return rows
    .map((g) => ({
      ...g,
      onComeback: !!g.comebackUntil && new Date(g.comebackUntil).getTime() > now,
    }))
    .sort((a, b) => {
      if (a.onComeback !== b.onComeback) return a.onComeback ? -1 : 1;
      if (b.count !== a.count) return b.count - a.count;
      return a.sort - b.sort;
    });
}

export type GroupWithCount = Awaited<ReturnType<typeof getGroupsWithCounts>>[number];

export async function getComebackGroups() {
  return db
    .select()
    .from(groups)
    .where(gt(groups.comebackUntil, new Date()))
    .orderBy(asc(groups.sort));
}

/** Les cartes les plus présentes dans les wishlists */
export async function mostWanted(limit = 8) {
  return db
    .select({
      groupSlug: groups.slug,
      groupName: groups.name,
      color: groups.color,
      textColor: groups.textColor,
      memberId: members.id,
      memberName: members.name,
      albumId: albums.id,
      albumTitle: albums.title,
      wants: sql<number>`count(*)`.mapWith(Number),
    })
    .from(wishes)
    .innerJoin(groups, eq(groups.id, wishes.groupId))
    .leftJoin(members, eq(members.id, wishes.memberId))
    .leftJoin(albums, eq(albums.id, wishes.albumId))
    .groupBy(groups.id, members.id, albums.id)
    .orderBy(desc(sql`count(*)`))
    .limit(limit);
}

export async function getCatalog() {
  const [g, m, a] = await Promise.all([
    db.select().from(groups).orderBy(asc(groups.name)),
    db.select().from(members).orderBy(asc(members.sort)),
    db.select().from(albums).orderBy(desc(albums.year), asc(albums.sort)),
  ]);
  return { groups: g, members: m, albums: a };
}

export type Catalog = Awaited<ReturnType<typeof getCatalog>>;

/** Nombre d'annonces actives par univers et sous-catégorie */
export async function countsByCategory() {
  const rows = await db
    .select({
      universe: listings.universe,
      subcategory: listings.subcategory,
      n: sql<number>`count(*)`.mapWith(Number),
    })
    .from(listings)
    .where(eq(listings.status, "active"))
    .groupBy(listings.universe, listings.subcategory);
  const byUni: Record<string, number> = {};
  const bySub: Record<string, number> = {};
  let total = 0;
  for (const r of rows) {
    byUni[r.universe] = (byUni[r.universe] ?? 0) + r.n;
    bySub[`${r.universe}/${r.subcategory}`] = r.n;
    total += r.n;
  }
  return { byUni, bySub, total };
}

/** Recherches « Je cherche » ouvertes, avec le nombre d'offres reçues */
export async function listRequests(p: { univers?: string; groupe?: string; userId?: number; status?: string; limit?: number }) {
  const where: SQL[] = p.status === "all" ? [] : [eq(requests.status, p.status ?? "open")];
  if (p.univers) where.push(eq(requests.universe, p.univers));
  if (p.groupe) where.push(eq(groups.slug, p.groupe));
  if (p.userId) where.push(eq(requests.userId, p.userId));
  return db
    .select({
      id: requests.id,
      title: requests.title,
      subcategory: requests.subcategory,
      mode: requests.mode,
      budgetCents: requests.budgetCents,
      status: requests.status,
      createdAt: requests.createdAt,
      pseudo: users.pseudo,
      groupName: groups.name,
      color: groups.color,
      textColor: groups.textColor,
      hangul: groups.hangul,
      offers: sql<number>`(select count(*) from ${requestOffers} o where o.request_id = ${requests.id})`.mapWith(Number),
    })
    .from(requests)
    .innerJoin(users, eq(users.id, requests.userId))
    .leftJoin(groups, eq(groups.id, requests.groupId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(requests.createdAt))
    .limit(p.limit ?? 60);
}

/** Chiffres réels de la plateforme (pas de chiffres inventés) */
export async function platformStats(city?: string) {
  const [[l], [u], [g], [c], [a]] = await Promise.all([
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(listings).where(eq(listings.status, "active")),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(users),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(groups),
    city
      ? db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(listings).where(and(eq(listings.status, "active"), eq(listings.city, city)))
      : Promise.resolve([{ n: 0 }]),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(albums),
  ]);
  return { listings: l.n, members: u.n, groups: g.n, local: c.n, albums: a.n };
}
