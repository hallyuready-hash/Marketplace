"use server";

import bcrypt from "bcryptjs";
import { and, eq, inArray, ne, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { storeImage } from "@/lib/media";
import { handleError, isReserved, normalizeHandle } from "@/lib/handles";
import { sql as rawSql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  albums,
  collection,
  follows,
  groups,
  listings,
  members,
  notifications,
  orders,
  requestOffers,
  requests,
  settings,
  favorites,
  offers,
  disputes,
  disputeMessages,
  conversations,
  messages,
  reports,
  reviews,
  trades,
  users,
  wishes,
} from "@/lib/schema";
import { createSession, destroySession, isAdmin, requireUser } from "@/lib/auth";
import { CONDITIONS, FAN_SUBCATEGORIES, cityBySlug, universeBySlug, VERSIONS } from "@/lib/constants";
import { siteUrl } from "@/lib/format";
import { notify, notifyAdmin, notifyNewListing } from "@/lib/notify";
import { stripe, stripeEnabled } from "@/lib/stripe";
import { DISPUTE_REASONS, REPORT_REASONS, offPlatformRisk } from "@/lib/safety";
import { IMAGE_SLOTS, TEXT_SLOTS } from "@/lib/settings";
import { expired, finalCents, minOfferCents, offerExpiry, parseEuros } from "@/lib/offers";
import { getProtectConfig, getShippingConfig, quoteOne, writeJson } from "@/lib/commerce";
import { protectCents, type ProtectConfig } from "@/lib/protect-core";
import { PARCELS, defaultParcel, type ParcelSize, type ShipMethod, type ShippingConfig } from "@/lib/shipping-core";
import { onOrderPaid } from "@/lib/orders";
import { walletBalance, walletMove, withdraw } from "@/lib/wallet";
import { generateLabel, retrySellerLabels, senderComplete } from "@/lib/labels";
import {
  DEFAULT_MODERATION,
  needsModeration,
  openDispute,
  refundOrder,
  releaseFunds,
  type EscrowConfig,
  type ModerationConfig,
} from "@/lib/escrow";
import type { RelayPoint, ShipAddress } from "@/lib/schema";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => {
  const v = parseInt(s(fd, k), 10);
  return Number.isFinite(v) && v > 0 ? v : null;
};
const back = (path: string, msg: string): never =>
  redirect(`${path}${path.includes("?") ? "&" : "?"}erreur=${encodeURIComponent(msg)}`);

/* ───────────────────────── Comptes ───────────────────────── */

export async function signup(fd: FormData) {
  const email = s(fd, "email").toLowerCase();
  const pseudo = normalizeHandle(s(fd, "pseudo"));
  const password = s(fd, "password");
  const suite = s(fd, "suite") || "/";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) back("/inscription", "Adresse e-mail invalide.");
  const handleErr = handleError(pseudo);
  if (handleErr) back("/inscription", handleErr);
  if (password.length < 8) back("/inscription", "Mot de passe : 8 caractères minimum.");
  if (fd.get("adulte") !== "on")
    back("/inscription", "Il faut avoir 18 ans ou plus pour acheter, vendre ou échanger.");
  if (fd.get("cgv") !== "on") back("/inscription", "Tu dois accepter les conditions générales de vente et d'utilisation pour t'inscrire.");

  const taken = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (taken.length) back("/inscription", "Un compte existe déjà avec cet e-mail.");
  const pseudoTaken = await db.select({ id: users.id }).from(users).where(rawSql`lower(${users.pseudo}) = ${pseudo.toLowerCase()}`).limit(1);
  if (pseudoTaken.length) back("/inscription", "Ce pseudo est déjà pris.");

  const passwordHash = await bcrypt.hash(password, 10);
  const [u] = await db
    .insert(users)
    .values({
      email,
      pseudo,
      passwordHash,
      isAdult: true,
      cgvAcceptedAt: new Date(),
      newsletter: fd.get("newsletter") === "on",
      newsletterAt: fd.get("newsletter") === "on" ? new Date() : null,
    })
    .returning({ id: users.id });
  await createSession(u.id);
  redirect(suite.startsWith("/") ? suite : "/");
}

export async function login(fd: FormData) {
  const email = s(fd, "email").toLowerCase();
  const password = s(fd, "password");
  const suite = s(fd, "suite") || "/";
  const u = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!u || !(await bcrypt.compare(password, u.passwordHash)))
    back(`/connexion?suite=${encodeURIComponent(suite)}`, "E-mail ou mot de passe incorrect.");
  await createSession(u!.id);
  redirect(suite.startsWith("/") ? suite : "/");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function updateProfile(fd: FormData) {
  const u = await requireUser("/compte");
  await db.update(users).set({ bio: s(fd, "bio").slice(0, 280) || null }).where(eq(users.id, u.id));
  revalidatePath("/compte");
  redirect("/compte/profil?ok=profil");
}

/* ───────────────────────── Annonces ───────────────────────── */

async function uploadImages(fd: FormData, userId: number): Promise<string[]> {
  const out: string[] = [];
  const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  for (const f of files.slice(0, 4)) {
    try {
      out.push(await storeImage(f, "annonces", userId));
    } catch {
      /* image refusée (format ou taille) : on continue avec les autres */
    }
  }
  const urls = s(fd, "photo_urls")
    .split(/\s+/)
    .filter((x) => /^https:\/\/\S+$/.test(x));
  return [...out, ...urls].slice(0, 4);
}

export async function createListing(fd: FormData) {
  const u = await requireUser("/vendre");
  const universe = s(fd, "universe");
  const subcategory = s(fd, "subcategory");
  const uni = universeBySlug(universe);
  if (!uni || !uni.subcategories.includes(subcategory)) back("/vendre", "Choisis un univers et une catégorie.");

  const isFan = universe === "kpop" && FAN_SUBCATEGORIES.includes(subcategory);
  let groupId = n(fd, "groupId");
  let memberId = n(fd, "memberId");
  let albumId = n(fd, "albumId");
  const version = s(fd, "version");
  if (isFan && !groupId) back("/vendre", "Indique le groupe.");
  if (!isFan) {
    groupId = groupId ?? null;
  }
  if (memberId && groupId) {
    const m = await db.query.members.findFirst({ where: and(eq(members.id, memberId), eq(members.groupId, groupId)) });
    if (!m) memberId = null;
  }
  if (albumId && groupId) {
    const a = await db.query.albums.findFirst({ where: and(eq(albums.id, albumId), eq(albums.groupId, groupId)) });
    if (!a) albumId = null;
  }

  const condition = s(fd, "condition");
  if (!CONDITIONS.includes(condition)) back("/vendre", "Indique l'état de l'article.");
  if (universe === "beaute" && condition !== "Neuf / scellé")
    back("/vendre", "K-beauty : seuls les produits neufs et scellés sont acceptés.");

  const mode = ["vente", "echange", "both"].includes(s(fd, "mode")) ? s(fd, "mode") : "vente";
  const priceRaw = s(fd, "price").replace(",", ".");
  const price = Math.round(parseFloat(priceRaw) * 100);
  let priceCents: number | null = null;
  if (mode !== "echange") {
    if (!Number.isFinite(price) || price < 100) back("/vendre", "Prix minimum : 1 €.");
    if (price > 500000) back("/vendre", "Prix maximum : 5 000 €.");
    priceCents = price;
  }

  let title = s(fd, "title").slice(0, 90);
  if (!title) {
    const [g, m, a] = await Promise.all([
      groupId ? db.query.groups.findFirst({ where: eq(groups.id, groupId) }) : null,
      memberId ? db.query.members.findFirst({ where: eq(members.id, memberId) }) : null,
      albumId ? db.query.albums.findFirst({ where: eq(albums.id, albumId) }) : null,
    ]);
    title = [subcategory === "Photocards" ? "PC" : subcategory, m?.name ?? g?.name, a?.title]
      .filter(Boolean)
      .join(" · ");
  }

  const shipZip = s(fd, "shipZip");
  if (/^\d{5}$/.test(shipZip) && shipZip !== u.shipZip) await db.update(users).set({ shipZip }).where(eq(users.id, u.id));

  const images = await uploadImages(fd, u.id);
  const description = s(fd, "description").slice(0, 2000);
  const modReason = await needsModeration(u.id, `${title} ${description}`, offPlatformRisk(description));
  const [l] = await db
    .insert(listings)
    .values({
      sellerId: u.id,
      status: modReason ? "pending" : "active",
      moderationNote: modReason,
      title,
      description: s(fd, "description").slice(0, 2000) || null,
      universe,
      subcategory,
      groupId,
      memberId: groupId ? memberId : null,
      albumId: groupId ? albumId : null,
      version: VERSIONS.includes(version) ? version : null,
      condition,
      official: universe === "creations" ? false : fd.get("official") !== "off",
      mode,
      priceCents,
      images,
      city: cityBySlug(s(fd, "city")) ? s(fd, "city") : null,
      parcel: PARCELS.some((p) => p.v === s(fd, "parcel")) ? s(fd, "parcel") : defaultParcel(subcategory),
    })
    .returning();
  if (modReason) {
    await notifyAdmin("moderation", "Annonce à vérifier", `${title} · ${modReason}`, "/admin/moderation");
    revalidatePath("/admin/moderation");
    redirect(`/annonce/${l.id}?ok=verification`);
  }
  await notifyNewListing(l, title);
  // Annonce créée en réponse à une recherche « Je cherche » : on la propose directement
  const demande = n(fd, "demande");
  if (demande) {
    await makeOffer(u.id, u.pseudo, demande, l.id, null);
    revalidatePath("/");
    redirect(`/je-cherche/${demande}?ok=offre`);
  }
  revalidatePath("/");
  redirect(`/annonce/${l.id}?nouvelle=1`);
}

export async function removeListing(fd: FormData) {
  const u = await requireUser();
  const id = n(fd, "id");
  if (!id) return;
  await db
    .update(listings)
    .set({ status: "removed" })
    .where(and(eq(listings.id, id), eq(listings.sellerId, u.id), eq(listings.status, "active")));
  revalidatePath("/compte");
  redirect("/compte/annonces?ok=retiree");
}

/* ───────────────────────── Wishlist, suivis, binder ───────────────────────── */

export async function addWish(fd: FormData) {
  const u = await requireUser("/wishlist");
  const groupId = n(fd, "groupId");
  const back_ = s(fd, "retour") || "/wishlist";
  if (!groupId) back(back_, "Choisis au moins un groupe.");
  const memberId = n(fd, "memberId");
  const albumId = n(fd, "albumId");
  const version = s(fd, "version");
  await db.insert(wishes).values({
    userId: u.id,
    groupId: groupId!,
    memberId,
    albumId,
    version: VERSIONS.includes(version) ? version : null,
  });
  revalidatePath("/wishlist");
  redirect(`${back_}${back_.includes("?") ? "&" : "?"}ok=wish`);
}

export async function removeWish(fd: FormData) {
  const u = await requireUser();
  const id = n(fd, "id");
  if (id) await db.delete(wishes).where(and(eq(wishes.id, id), eq(wishes.userId, u.id)));
  revalidatePath("/wishlist");
}

export async function toggleFollow(fd: FormData) {
  const groupId = n(fd, "groupId");
  const slug = s(fd, "slug");
  const u = await requireUser(`/groupe/${slug}`);
  if (!groupId) return;
  const existing = await db
    .select()
    .from(follows)
    .where(and(eq(follows.userId, u.id), eq(follows.groupId, groupId)));
  if (existing.length) {
    await db.delete(follows).where(and(eq(follows.userId, u.id), eq(follows.groupId, groupId)));
  } else {
    await db.insert(follows).values({ userId: u.id, groupId });
  }
  revalidatePath(`/groupe/${slug}`);
}

export async function addToCollection(fd: FormData) {
  const u = await requireUser("/binder");
  const groupId = n(fd, "groupId");
  if (!groupId) back("/binder", "Choisis un groupe.");
  const version = s(fd, "version");
  await db.insert(collection).values({
    userId: u.id,
    groupId: groupId!,
    memberId: n(fd, "memberId"),
    albumId: n(fd, "albumId"),
    version: VERSIONS.includes(version) ? version : null,
    source: "manuel",
  });
  revalidatePath("/binder");
  redirect(`/binder?groupe=${groupId}&ok=1`);
}

export async function removeFromCollection(fd: FormData) {
  const u = await requireUser();
  const id = n(fd, "id");
  if (id) await db.delete(collection).where(and(eq(collection.id, id), eq(collection.userId, u.id)));
  revalidatePath("/binder");
}

async function addListingToCollection(userId: number, listingId: number, source: "achat" | "echange") {
  const l = await db.query.listings.findFirst({ where: eq(listings.id, listingId) });
  if (!l?.groupId) return;
  await db.insert(collection).values({
    userId,
    groupId: l.groupId,
    memberId: l.memberId,
    albumId: l.albumId,
    version: l.version,
    source,
  });
}

export async function markNotificationsRead() {
  const u = await requireUser();
  await db.update(notifications).set({ read: true }).where(eq(notifications.userId, u.id));
  revalidatePath("/notifications");
}

/* ───────────────────────── Achat (séquestre) ───────────────────────── */

export async function buy(fd: FormData) {
  // Ancien bouton « Acheter » : on passe désormais par le tunnel d'achat
  const id = n(fd, "listingId");
  const offre = n(fd, "offerId");
  redirect(`/acheter/${id}${offre ? `?offre=${offre}` : ""}`);
}

const MONEY = (c: number) => `${(c / 100).toFixed(2).replace(".", ",")} €`;

/** Tunnel d'achat : crée la commande avec livraison et Hallyu Ready Protect, puis paiement */
export async function checkout(fd: FormData) {
  const id = n(fd, "listingId") ?? 0;
  const path = `/acheter/${id}${n(fd, "offerId") ? `?offre=${n(fd, "offerId")}` : ""}`;
  const u = await requireUser(path);
  const l = await db.query.listings.findFirst({ where: eq(listings.id, id) });
  if (!l || l.status !== "active") back(`/annonce/${id}`, "Cette annonce n'est plus disponible.");
  if (l!.mode === "echange" || !l!.priceCents) back(`/annonce/${id}`, "Cette annonce est en échange uniquement.");
  if (l!.sellerId === u.id) back(`/annonce/${id}`, "Tu ne peux pas acheter ta propre annonce.");
  if (!u.isAdult) back(path, "Achat réservé aux 18 ans et plus.");
  if (s(fd, "cgv") !== "1") back(path, "Accepte les conditions générales de vente pour continuer.");

  const seller = await db.query.users.findFirst({ where: eq(users.id, l!.sellerId) });
  const live = stripeEnabled();
  if (live && !seller?.stripeOnboarded) back(path, "Le vendeur n'a pas encore activé ses paiements. Réessaie un peu plus tard.");

  // Prix de l'article (offre acceptée éventuelle)
  const offerId = n(fd, "offerId");
  let itemCents = l!.priceCents!;
  if (offerId) {
    const o = await db.query.offers.findFirst({ where: eq(offers.id, offerId) });
    if (!o || o.buyerId !== u.id || o.listingId !== id || o.status !== "accepted" || expired(o)) back(`/annonce/${id}`, "Cette offre n'est plus valable.");
    itemCents = finalCents(o!);
  }

  // Livraison : recalculée côté serveur, jamais reprise du navigateur
  const method = s(fd, "method") as ShipMethod;
  const cp = s(fd, "cp");
  if (!["relais", "domicile", "main_propre"].includes(method)) back(path, "Choisis un mode de livraison.");
  const quote = await quoteOne(method, { parcel: l!.parcel as ParcelSize, sellerZip: seller?.shipZip, buyerZip: cp, handOver: !!l!.city });
  if (!quote) back(path, "Ce mode de livraison n'est pas disponible pour cet article.");

  const firstName = s(fd, "firstName").slice(0, 60);
  const lastName = s(fd, "lastName").slice(0, 60);
  const phone = s(fd, "phone").replace(/[^\d+ ]/g, "").slice(0, 20);
  if (!firstName || !lastName) back(path, "Indique ton prénom et ton nom.");
  if (method !== "main_propre" && phone.replace(/\D/g, "").length < 9) back(path, "Indique un numéro de téléphone valide (le transporteur envoie un SMS à l'arrivée).");
  const address: ShipAddress = {
    firstName,
    lastName,
    phone,
    email: u.email,
    line1: s(fd, "line1").slice(0, 120),
    line2: s(fd, "line2").slice(0, 120) || undefined,
    zip: cp,
    city: s(fd, "city").slice(0, 80),
  };
  let relay: RelayPoint | null = null;
  if (method === "relais") {
    relay = {
      id: s(fd, "relayId").slice(0, 40),
      name: s(fd, "relayName").slice(0, 120),
      address: s(fd, "relayAddress").slice(0, 160),
      zip: s(fd, "relayZip").slice(0, 10),
      city: s(fd, "relayCity").slice(0, 80),
      carrier: quote!.carrier,
    };
    if (!relay.id || !relay.name) back(path, "Choisis ton point relais.");
  }
  if (method === "domicile" && (!address.line1 || !/^\d{5}$/.test(address.zip) || !address.city))
    back(path, "Indique ton adresse de livraison complète.");

  // Hallyu Ready Protect
  const protect = protectCents(await getProtectConfig(), l!, itemCents);
  const totalCents = itemCents + protect + quote!.cents;
  // Wallet : utilisé en premier si l'acheteur le demande, le reste par carte
  const walletUse = s(fd, "useWallet") === "1" ? Math.min(await walletBalance(u.id), totalCents) : 0;
  const cardCents = totalCents - walletUse;
  if (cardCents > 0 && cardCents < 50) back(path, "Le reste à payer par carte doit être d'au moins 0,50 €. Décoche le wallet ou complète-le.");

  // Réservation immédiate pour éviter un double achat
  const reserved = await db
    .update(listings)
    .set({ status: "reserved" })
    .where(and(eq(listings.id, id), eq(listings.status, "active")))
    .returning({ id: listings.id });
  if (!reserved.length) back(`/annonce/${id}`, "Quelqu'un vient de l'acheter juste avant toi.");
  if (offerId) await db.update(offers).set({ status: "used" }).where(eq(offers.id, offerId));

  const [o] = await db
    .insert(orders)
    .values({
      listingId: id,
      buyerId: u.id,
      sellerId: l!.sellerId,
      itemCents,
      feeCents: protect,
      shippingCents: quote!.cents,
      shippingMethod: method,
      shippingCarrier: quote!.carrier || null,
      shippingService: quote!.serviceId ? `${quote!.serviceId}|${quote!.service}` : quote!.service,
      shippingPayee: quote!.payee,
      shippingCostCents: quote!.costCents ?? null,
      shippingAddress: address,
      relayPoint: relay,
      walletCents: walletUse,
      status: "pending",
      demo: !live && cardCents > 0,
    })
    .returning();
  if (walletUse > 0) await walletMove({ userId: u.id, amountCents: -walletUse, kind: "achat", orderId: o.id });
  if (s(fd, "saveInfo") === "1")
    await db
      .update(users)
      .set({ shipAddress: method === "domicile" || !u.shipAddress ? address : { ...u.shipAddress, firstName, lastName, phone }, ...(relay ? { shipRelay: relay } : {}) })
      .where(eq(users.id, u.id));

  // Payé entièrement avec le wallet, ou mode démo
  if (cardCents === 0 || !live) {
    await onOrderPaid(o.id, null);
    redirect(`/commande/${o.id}?ok=paye`);
  }

  const base = siteUrl();
  const shipLabel = method === "main_propre" ? "Remise en main propre" : `Livraison ${quote!.carrier} · ${method === "relais" ? "point relais" : "domicile"}`;
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: u.email,
    locale: "fr",
    line_items: walletUse > 0
      ? [{ quantity: 1, price_data: { currency: "eur", unit_amount: cardCents, product_data: { name: l!.title, description: `Total ${MONEY(totalCents)} dont ${MONEY(walletUse)} payés avec ton wallet · Hallyu Ready Protect et livraison inclus` } } }]
      : [
      { quantity: 1, price_data: { currency: "eur", unit_amount: itemCents, product_data: { name: l!.title } } },
      ...(protect > 0
        ? [{ quantity: 1, price_data: { currency: "eur", unit_amount: protect, product_data: { name: "Hallyu Ready Protect", description: "Paiement bloqué jusqu'à la réception, remboursement si l'article n'arrive pas ou ne correspond pas." } } }]
        : []),
      ...(quote!.cents > 0 ? [{ quantity: 1, price_data: { currency: "eur", unit_amount: quote!.cents, product_data: { name: shipLabel } } }] : []),
      ],
    payment_intent_data: { transfer_group: `order_${o.id}`, metadata: { orderId: String(o.id) } },
    metadata: { orderId: String(o.id) },
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: `${base}/commande/${o.id}?ok=paye`,
    cancel_url: `${base}/api/commande/annuler?id=${o.id}`,
  });
  await db.update(orders).set({ stripeSessionId: session.id }).where(eq(orders.id, o.id));
  redirect(session.url!);
}
export async function markShipped(fd: FormData) {
  const u = await requireUser("/commandes");
  const id = n(fd, "orderId");
  const tracking = s(fd, "tracking").slice(0, 80);
  if (!id || !tracking) back("/commandes?vue=ventes", "Indique le numéro de suivi.");
  const [o] = await db
    .update(orders)
    .set({ status: "shipped", tracking, shippedAt: new Date() })
    .where(and(eq(orders.id, id!), eq(orders.sellerId, u.id), eq(orders.status, "paid"), rawSql`coalesce(${orders.shippingMethod}, '') <> 'main_propre'`))
    .returning();
  if (o) await notify(o.buyerId, "envoi", "Ton colis est en route", `Suivi : ${tracking}`, "/commandes");
  revalidatePath("/commandes");
}

export async function confirmDelivery(fd: FormData) {
  const u = await requireUser("/commandes");
  const id = n(fd, "orderId");
  if (!id) return;
  const o = await db.query.orders.findFirst({
    where: and(eq(orders.id, id), eq(orders.buyerId, u.id)),
  });
  if (!o || o.status !== "shipped") back("/commandes", "Cette commande ne peut pas être confirmée.");
  try {
    await releaseFunds(o!.id, "acheteur");
  } catch (e) {
    back("/commandes", (e as Error).message);
  }
  await addListingToCollection(u.id, o!.listingId, "achat");
  revalidatePath("/commandes");
  redirect("/commandes?ok=recu");
}

/* ───────────────────────── Échanges sécurisés ───────────────────────── */

export async function proposeTrade(fd: FormData) {
  const targetId = n(fd, "targetId");
  const u = await requireUser(`/echanges/proposer/${targetId}`);
  const path = `/echanges/proposer/${targetId}`;
  if (!targetId) return;
  const target = await db.query.listings.findFirst({ where: eq(listings.id, targetId) });
  if (!target || target.status !== "active" || target.mode === "vente")
    back(path, "Cette annonce n'accepte pas d'échange.");
  if (target!.sellerId === u.id) back(path, "C'est ta propre annonce.");
  const offered = fd
    .getAll("offered")
    .map((x) => parseInt(String(x), 10))
    .filter((x) => x > 0)
    .slice(0, 5);
  if (!offered.length) back(path, "Choisis au moins une de tes annonces à proposer.");
  const mine = await db
    .select({ id: listings.id })
    .from(listings)
    .where(and(inArray(listings.id, offered), eq(listings.sellerId, u.id), eq(listings.status, "active")));
  if (mine.length !== offered.length) back(path, "Une des annonces proposées n'est plus disponible.");

  const [t] = await db
    .insert(trades)
    .values({
      proposerId: u.id,
      receiverId: target!.sellerId,
      targetListingId: targetId,
      offeredListingIds: offered,
      message: s(fd, "message").slice(0, 500) || null,
    })
    .returning();
  await notify(target!.sellerId, "echange", `${u.pseudo} te propose un échange`, target!.title, `/echanges#t${t.id}`);
  redirect("/echanges?ok=propose");
}

export async function respondTrade(fd: FormData) {
  const u = await requireUser("/echanges");
  const id = n(fd, "tradeId");
  const accept = s(fd, "reponse") === "accepter";
  if (!id) return;
  const t = await db.query.trades.findFirst({
    where: and(eq(trades.id, id), eq(trades.receiverId, u.id), eq(trades.status, "proposed")),
  });
  if (!t) back("/echanges", "Proposition introuvable.");
  if (!accept) {
    await db.update(trades).set({ status: "refused" }).where(eq(trades.id, id));
    await notify(t!.proposerId, "echange", "Ta proposition d'échange a été refusée", undefined, "/echanges");
    revalidatePath("/echanges");
    return;
  }
  const ids = [t!.targetListingId, ...t!.offeredListingIds];
  const avail = await db
    .select({ id: listings.id })
    .from(listings)
    .where(and(inArray(listings.id, ids), eq(listings.status, "active")));
  if (avail.length !== ids.length) back("/echanges", "Une des cartes n'est plus disponible.");
  await db.update(listings).set({ status: "reserved" }).where(inArray(listings.id, ids));
  await db.update(trades).set({ status: "accepted" }).where(eq(trades.id, id));
  // Les autres propositions sur la même carte tombent
  const others = await db
    .update(trades)
    .set({ status: "refused" })
    .where(
      and(eq(trades.targetListingId, t!.targetListingId), eq(trades.status, "proposed"), ne(trades.id, id))
    )
    .returning();
  for (const o of others)
    await notify(o.proposerId, "echange", "La carte a été échangée avec quelqu'un d'autre", undefined, "/echanges");
  await notify(t!.proposerId, "echange", "Échange accepté ! Envoie ton colis", "Ajoute ton numéro de suivi.", `/echanges#t${id}`);
  revalidatePath("/echanges");
}

export async function cancelTrade(fd: FormData) {
  const u = await requireUser("/echanges");
  const id = n(fd, "tradeId");
  if (!id) return;
  await db
    .update(trades)
    .set({ status: "cancelled" })
    .where(and(eq(trades.id, id), eq(trades.proposerId, u.id), eq(trades.status, "proposed")));
  revalidatePath("/echanges");
}

export async function tradeTracking(fd: FormData) {
  const u = await requireUser("/echanges");
  const id = n(fd, "tradeId");
  const tracking = s(fd, "tracking").slice(0, 80);
  if (!id || !tracking) back("/echanges", "Indique le numéro de suivi.");
  const t = await db.query.trades.findFirst({ where: and(eq(trades.id, id!), eq(trades.status, "accepted")) });
  if (!t) return;
  if (t.proposerId === u.id) {
    await db.update(trades).set({ proposerTracking: tracking }).where(eq(trades.id, t.id));
    await notify(t.receiverId, "echange", "Ton partenaire d'échange a envoyé son colis", `Suivi : ${tracking}`, `/echanges#t${t.id}`);
  } else if (t.receiverId === u.id) {
    await db.update(trades).set({ receiverTracking: tracking }).where(eq(trades.id, t.id));
    await notify(t.proposerId, "echange", "Ton partenaire d'échange a envoyé son colis", `Suivi : ${tracking}`, `/echanges#t${t.id}`);
  }
  revalidatePath("/echanges");
}

export async function tradeReceived(fd: FormData) {
  const u = await requireUser("/echanges");
  const id = n(fd, "tradeId");
  if (!id) return;
  const t = await db.query.trades.findFirst({ where: and(eq(trades.id, id), eq(trades.status, "accepted")) });
  if (!t) return;
  const isProposer = t.proposerId === u.id;
  const isReceiver = t.receiverId === u.id;
  if (!isProposer && !isReceiver) return;
  const patch = isProposer ? { proposerReceived: true } : { receiverReceived: true };
  const [nt] = await db.update(trades).set(patch).where(eq(trades.id, id)).returning();
  if (nt.proposerReceived && nt.receiverReceived) {
    await db.update(trades).set({ status: "completed" }).where(eq(trades.id, id));
    await db
      .update(listings)
      .set({ status: "traded" })
      .where(inArray(listings.id, [nt.targetListingId, ...nt.offeredListingIds]));
    await addListingToCollection(nt.proposerId, nt.targetListingId, "echange");
    for (const lid of nt.offeredListingIds) await addListingToCollection(nt.receiverId, lid, "echange");
    for (const uid of [nt.proposerId, nt.receiverId])
      await notify(uid, "echange", "Échange terminé : les cartes sont dans ton binder", undefined, "/binder");
  }
  revalidatePath("/echanges");
}

/* ───────────────────────── Avis ───────────────────────── */

export async function leaveReview(fd: FormData) {
  const u = await requireUser();
  const rating = Math.min(5, Math.max(1, n(fd, "rating") ?? 5));
  const comment = s(fd, "comment").slice(0, 400) || null;
  const orderId = n(fd, "orderId");
  const tradeId = n(fd, "tradeId");
  let targetId: number | null = null;
  if (orderId) {
    const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
    if (o && o.status === "delivered" && (o.buyerId === u.id || o.sellerId === u.id))
      targetId = o.buyerId === u.id ? o.sellerId : o.buyerId;
  } else if (tradeId) {
    const t = await db.query.trades.findFirst({ where: eq(trades.id, tradeId) });
    if (t && t.status === "completed" && (t.proposerId === u.id || t.receiverId === u.id))
      targetId = t.proposerId === u.id ? t.receiverId : t.proposerId;
  }
  if (!targetId) return;
  await db
    .insert(reviews)
    .values({ authorId: u.id, targetId, orderId, tradeId, rating, comment })
    .onConflictDoNothing();
  revalidatePath("/commandes");
  revalidatePath("/echanges");
}

/* ───────────────────────── Paiements vendeur (Stripe Connect) ───────────────────────── */

export async function startStripeOnboarding() {
  const u = await requireUser("/compte");
  if (!stripeEnabled()) back("/compte/paiements", "Stripe n'est pas encore configuré (mode démo).");
  let accountId = u.stripeAccountId;
  if (!accountId) {
    const acct = await stripe().accounts.create({
      type: "express",
      country: "FR",
      email: u.email,
      capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
      business_type: "individual",
      metadata: { userId: String(u.id) },
    });
    accountId = acct.id;
    await db.update(users).set({ stripeAccountId: accountId }).where(eq(users.id, u.id));
  }
  const base = siteUrl();
  const link = await stripe().accountLinks.create({
    account: accountId,
    type: "account_onboarding",
    refresh_url: `${base}/compte/paiements?stripe=relance`,
    return_url: `${base}/compte/paiements?stripe=retour`,
  });
  redirect(link.url);
}

/* ───────────────────────── Admin ───────────────────────── */

async function requireAdmin() {
  const u = await requireUser("/admin");
  if (!isAdmin(u)) redirect("/");
  return u;
}

export async function adminSetComeback(fd: FormData) {
  await requireAdmin();
  const groupId = n(fd, "groupId");
  const days = n(fd, "days") ?? 0;
  if (!groupId) return;
  await db
    .update(groups)
    .set({
      comebackUntil: days ? new Date(Date.now() + days * 86400000) : null,
      comebackLabel: days ? s(fd, "label").slice(0, 60) || null : null,
    })
    .where(eq(groups.id, groupId));
  revalidatePath("/");
  revalidatePath("/admin/catalogue");
}

export async function adminAddAlbum(fd: FormData) {
  await requireAdmin();
  const groupId = n(fd, "groupId");
  const title = s(fd, "title");
  if (!groupId || !title) back("/admin/catalogue", "Groupe et titre obligatoires.");
  await db.insert(albums).values({ groupId: groupId!, title, year: n(fd, "year"), sort: 0 });
  revalidatePath("/admin");
  redirect("/admin/catalogue?ok=album");
}

export async function adminAddGroup(fd: FormData) {
  await requireAdmin();
  const name = s(fd, "name");
  if (!name) back("/admin/catalogue", "Nom obligatoire.");
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const color = /^#[0-9a-fA-F]{6}$/.test(s(fd, "color")) ? s(fd, "color") : "#111114";
  const textColor = /^#[0-9a-fA-F]{6}$/.test(s(fd, "textColor")) ? s(fd, "textColor") : "#FFFFFF";
  const [g] = await db
    .insert(groups)
    .values({ slug, name, hangul: s(fd, "hangul") || null, color, textColor })
    .onConflictDoNothing()
    .returning();
  if (!g) back("/admin/catalogue", "Ce groupe existe déjà.");
  const names = s(fd, "members")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (names.length)
    await db.insert(members).values(names.map((name, i) => ({ groupId: g!.id, name, sort: i })));
  revalidatePath("/admin");
  redirect("/admin/catalogue?ok=groupe");
}

/* ───────────────────────── Recherche inversée : « Je cherche » ───────────────────────── */

export async function createRequest(fd: FormData) {
  const u = await requireUser("/je-cherche/nouvelle");
  const path = "/je-cherche/nouvelle";
  const universe = s(fd, "universe");
  const subcategory = s(fd, "subcategory");
  const uni = universeBySlug(universe);
  if (!uni || !uni.subcategories.includes(subcategory)) back(path, "Choisis un univers et une catégorie.");
  const isFan = universe === "kpop" && FAN_SUBCATEGORIES.includes(subcategory);
  const groupId = n(fd, "groupId");
  if (isFan && !groupId) back(path, "Indique le groupe.");
  let memberId = n(fd, "memberId");
  let albumId = n(fd, "albumId");
  if (memberId && groupId && !(await db.query.members.findFirst({ where: and(eq(members.id, memberId), eq(members.groupId, groupId)) })))
    memberId = null;
  if (albumId && groupId && !(await db.query.albums.findFirst({ where: and(eq(albums.id, albumId), eq(albums.groupId, groupId)) })))
    albumId = null;
  const version = s(fd, "version");
  const mode = ["achat", "echange", "both"].includes(s(fd, "mode")) ? s(fd, "mode") : "achat";
  const budget = Math.round(parseFloat(s(fd, "budget").replace(",", ".")) * 100);
  const budgetCents = Number.isFinite(budget) && budget > 0 ? Math.min(budget, 500000) : null;

  let title = s(fd, "title").slice(0, 90);
  if (!title) {
    const [g, m, a] = await Promise.all([
      groupId ? db.query.groups.findFirst({ where: eq(groups.id, groupId) }) : null,
      memberId ? db.query.members.findFirst({ where: eq(members.id, memberId) }) : null,
      albumId ? db.query.albums.findFirst({ where: eq(albums.id, albumId) }) : null,
    ]);
    title = [subcategory === "Photocards" ? "PC" : subcategory, m?.name ?? g?.name, a?.title, VERSIONS.includes(version) ? version : null]
      .filter(Boolean)
      .join(" · ");
  }
  const [r] = await db
    .insert(requests)
    .values({
      userId: u.id,
      title,
      description: s(fd, "description").slice(0, 1000) || null,
      universe,
      subcategory,
      groupId: groupId ?? null,
      memberId: groupId ? memberId : null,
      albumId: groupId ? albumId : null,
      version: VERSIONS.includes(version) ? version : null,
      mode,
      budgetCents,
    })
    .returning();
  // Les vendeurs qui ont déjà l'article en ligne sont prévenus
  if (r.groupId) {
    const holders = await db
      .selectDistinct({ sellerId: listings.sellerId })
      .from(listings)
      .where(
        and(
          eq(listings.status, "active"),
          eq(listings.groupId, r.groupId),
          ne(listings.sellerId, u.id),
          ...(r.memberId ? [eq(listings.memberId, r.memberId)] : []),
          ...(r.albumId ? [eq(listings.albumId, r.albumId)] : [])
        )
      )
      .limit(50);
    for (const h of holders)
      await notify(h.sellerId, "demande", "Un fan cherche un article que tu vends", title, `/je-cherche/${r.id}`);
  }
  revalidatePath("/je-cherche");
  revalidatePath("/");
  redirect(`/je-cherche/${r.id}?ok=demande`);
}

export async function closeRequest(fd: FormData) {
  const u = await requireUser("/je-cherche");
  const id = n(fd, "requestId");
  if (!id) return;
  await db
    .update(requests)
    .set({ status: "closed" })
    .where(and(eq(requests.id, id), eq(requests.userId, u.id), eq(requests.status, "open")));
  revalidatePath(`/je-cherche/${id}`);
}

async function makeOffer(sellerId: number, pseudo: string, requestId: number, listingId: number, message: string | null) {
  const r = await db.query.requests.findFirst({ where: eq(requests.id, requestId) });
  if (!r || r.status !== "open" || r.userId === sellerId) return false;
  const l = await db.query.listings.findFirst({
    where: and(eq(listings.id, listingId), eq(listings.sellerId, sellerId), eq(listings.status, "active")),
  });
  if (!l) return false;
  const inserted = await db
    .insert(requestOffers)
    .values({ requestId, sellerId, listingId, message })
    .onConflictDoNothing()
    .returning();
  if (inserted.length)
    await notify(r.userId, "offre", `@${pseudo} a ce que tu cherches`, `${l.title}${l.priceCents ? ` · ${(l.priceCents / 100).toFixed(2).replace(".", ",")} €` : ""}`, `/je-cherche/${requestId}`);
  return true;
}

export async function offerOnRequest(fd: FormData) {
  const requestId = n(fd, "requestId");
  const u = await requireUser(`/je-cherche/${requestId}`);
  const listingId = n(fd, "listingId");
  if (!requestId || !listingId) back(`/je-cherche/${requestId}`, "Choisis une de tes annonces.");
  const ok = await makeOffer(u.id, u.pseudo, requestId!, listingId!, s(fd, "message").slice(0, 400) || null);
  if (!ok) back(`/je-cherche/${requestId}`, "Impossible de proposer cette annonce.");
  revalidatePath(`/je-cherche/${requestId}`);
  redirect(`/je-cherche/${requestId}?ok=offre`);
}

export async function respondOffer(fd: FormData) {
  const u = await requireUser("/je-cherche");
  const offerId = n(fd, "offerId");
  const accept = s(fd, "reponse") === "accepter";
  if (!offerId) return;
  const o = await db.query.requestOffers.findFirst({ where: eq(requestOffers.id, offerId) });
  if (!o || o.status !== "pending") return;
  const r = await db.query.requests.findFirst({ where: and(eq(requests.id, o.requestId), eq(requests.userId, u.id)) });
  if (!r) return;
  await db.update(requestOffers).set({ status: accept ? "accepted" : "declined" }).where(eq(requestOffers.id, offerId));
  if (accept) {
    await db.update(requests).set({ status: "fulfilled" }).where(eq(requests.id, r.id));
    await notify(o.sellerId, "offre", `@${u.pseudo} a retenu ton offre`, "L'achat ou l'échange se fait depuis ton annonce.", `/annonce/${o.listingId}`);
    redirect(`/annonce/${o.listingId}`);
  }
  revalidatePath(`/je-cherche/${r.id}`);
}

/* ───────────────────────── Admin : apparence (hero, vignettes, photo de fond) ───────────────────────── */

async function saveSetting(key: string, value: string | null) {
  if (value === null || value === "") {
    await db.delete(settings).where(eq(settings.key, key));
  } else {
    await db
      .insert(settings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
  }
}


export async function adminSaveImage(fd: FormData) {
  await requireAdmin();
  const key = s(fd, "key");
  const back_ = "/admin/apparence";
  if (!IMAGE_SLOTS.some((x) => x.key === key)) return;
  if (s(fd, "action") === "supprimer") {
    await saveSetting(key, null);
  } else {
    const file = fd.get("photo");
    const url = s(fd, "url");
    let value: string | null = null;
    if (file instanceof File && file.size > 0) {
      try {
        value = await storeImage(file, "site");
      } catch (e) {
        back(back_, (e as Error).message);
      }
    } else if (/^https:\/\/\S+$/.test(url)) {
      value = url;
    } else {
      back(back_, "Choisis une image ou colle un lien https.");
    }
    await saveSetting(key, value);
  }
  revalidatePath("/");
  redirect(`${back_}?ok=apparence#${key.replace(/\./g, "-")}`);
}

export async function adminSaveHeroTexts(fd: FormData) {
  await requireAdmin();
  for (const t of TEXT_SLOTS) await saveSetting(t.key, s(fd, t.key).slice(0, 160) || null);
  const overlay = Math.min(85, Math.max(0, parseInt(s(fd, "hero.overlay") || "40", 10)));
  await saveSetting("hero.overlay", String(overlay));
  revalidatePath("/");
  redirect("/admin/apparence?ok=apparence");
}

/* ───────────────────────── Admin : modération ───────────────────────── */

export async function adminSetListingStatus(fd: FormData) {
  await requireAdmin();
  const id = n(fd, "id");
  const status = s(fd, "status");
  if (!id || !["active", "removed"].includes(status)) return;
  const l = await db.query.listings.findFirst({ where: eq(listings.id, id) });
  if (!l || !["active", "removed"].includes(l.status)) return;
  await db.update(listings).set({ status }).where(eq(listings.id, id));
  if (status === "removed")
    await notify(l.sellerId, "moderation", "Une de tes annonces a été retirée par la modération", l.title, "/cgu#interdits");
  revalidatePath("/admin/annonces");
  revalidatePath("/");
}

export async function adminCloseRequest(fd: FormData) {
  await requireAdmin();
  const id = n(fd, "id");
  if (!id) return;
  await db.update(requests).set({ status: "closed" }).where(eq(requests.id, id));
  revalidatePath("/admin/recherches");
  revalidatePath("/je-cherche");
}

/* ───────────────────────── Espace vendeur ───────────────────────── */

export async function updateListingPrice(fd: FormData) {
  const u = await requireUser("/compte/annonces");
  const id = n(fd, "id");
  const price = Math.round(parseFloat(s(fd, "price").replace(",", ".")) * 100);
  if (!id || !Number.isFinite(price) || price < 100 || price > 500000) back("/compte/annonces", "Prix entre 1 € et 5 000 €.");
  const old = await db.query.listings.findFirst({ where: and(eq(listings.id, id!), eq(listings.sellerId, u.id)) });
  const [l] = await db
    .update(listings)
    .set({ priceCents: price })
    .where(and(eq(listings.id, id!), eq(listings.sellerId, u.id), eq(listings.status, "active"), ne(listings.mode, "echange")))
    .returning();
  // Baisse de prix : les fans intéressés sont prévenus
  if (l && old?.priceCents && price < old.priceCents) await notifyPriceDrop(l.id, l.sellerId, l.title, price);
  if (l && old?.priceCents && price < old.priceCents) await notifyNewListing(l, `${l.title} · prix en baisse`);
  revalidatePath("/compte/annonces");
  redirect("/compte/annonces?ok=prix");
}

export async function openStripeDashboard() {
  const u = await requireUser("/compte/paiements");
  if (!stripeEnabled() || !u.stripeAccountId) back("/compte/paiements", "Active d'abord tes paiements.");
  const link = await stripe().accounts.createLoginLink(u.stripeAccountId!);
  redirect(link.url);
}

/* ───────────────────────── Boutique personnalisée ───────────────────────── */

const ACCENTS = ["#111111", "#E3001B", "#1F7A5A", "#2D4FA3", "#6B4FA0", "#C2457A", "#B8862B", "#0E8A7E"];

export async function updateShop(fd: FormData) {
  const u = await requireUser("/compte/boutique");
  const path = "/compte/boutique";
  const pseudo = normalizeHandle(s(fd, "pseudo"));
  if (pseudo !== u.pseudo) {
    const err = handleError(pseudo);
    if (err) back(path, err);
    const taken = await db
      .select({ id: users.id })
      .from(users)
      .where(and(rawSql`lower(${users.pseudo}) = ${pseudo.toLowerCase()}`, ne(users.id, u.id)))
      .limit(1);
    if (taken.length) back(path, `@${pseudo} est déjà pris.`);
  }
  const shopName = s(fd, "shopName").slice(0, 40);
  if (shopName && isReserved(shopName))
    back(path, "Ce nom de boutique est réservé : il ne doit pas faire penser à la plateforme.");
  const accent = ACCENTS.includes(s(fd, "accent")) ? s(fd, "accent") : null;

  const patch: Partial<typeof users.$inferInsert> = {
    pseudo,
    shopName: shopName || null,
    bio: s(fd, "bio").slice(0, 280) || null,
    accent,
  };
  for (const key of ["avatar", "banner"] as const) {
    if (fd.get(`${key}_remove`) === "on") {
      patch[key] = null;
      continue;
    }
    const f = fd.get(key);
    if (f instanceof File && f.size > 0) {
      try {
        patch[key] = await storeImage(f, key === "avatar" ? "avatars" : "bannieres", u.id);
      } catch (e) {
        back(path, (e as Error).message);
      }
    }
  }
  await db.update(users).set(patch).where(eq(users.id, u.id));
  revalidatePath(`/vendeur/${pseudo}`);
  revalidatePath(path);
  redirect(`${path}?ok=boutique`);
}

/* ───────────────────────── Favoris ───────────────────────── */

export async function toggleFavorite(fd: FormData) {
  const listingId = n(fd, "listingId");
  const back_ = s(fd, "retour") || `/annonce/${listingId}`;
  const u = await requireUser(back_);
  if (!listingId) return;
  const existing = await db
    .select()
    .from(favorites)
    .where(and(eq(favorites.userId, u.id), eq(favorites.listingId, listingId)));
  if (existing.length) {
    await db.delete(favorites).where(and(eq(favorites.userId, u.id), eq(favorites.listingId, listingId)));
  } else {
    const l = await db.query.listings.findFirst({ where: eq(listings.id, listingId) });
    if (!l || l.sellerId === u.id) return;
    await db.insert(favorites).values({ userId: u.id, listingId }).onConflictDoNothing();
  }
  revalidatePath(back_);
  revalidatePath("/favoris");
}

async function notifyPriceDrop(listingId: number, sellerId: number, title: string, priceCents: number) {
  const favs = await db.select({ userId: favorites.userId }).from(favorites).where(eq(favorites.listingId, listingId));
  for (const f of favs) {
    if (f.userId === sellerId) continue;
    await notify(f.userId, "favori", "Baisse de prix sur un de tes favoris", `${title} · ${(priceCents / 100).toFixed(2).replace(".", ",")} €`, `/annonce/${listingId}`);
  }
}

/* ───────────────────────── Messagerie ───────────────────────── */

export async function startConversation(fd: FormData) {
  const listingId = n(fd, "listingId");
  const u = await requireUser(`/annonce/${listingId}`);
  if (!listingId) return;
  const l = await db.query.listings.findFirst({ where: eq(listings.id, listingId) });
  if (!l || l.sellerId === u.id) back(`/annonce/${listingId}`, "Impossible de contacter ce vendeur.");
  const [c] = await db
    .insert(conversations)
    .values({ listingId, buyerId: u.id, sellerId: l!.sellerId })
    .onConflictDoUpdate({ target: [conversations.listingId, conversations.buyerId], set: { updatedAt: new Date() } })
    .returning();
  const body = s(fd, "body").slice(0, 2000);
  if (body) await postMessage(c.id, u.id, u.pseudo, l!.sellerId, body);
  redirect(`/messages/${c.id}`);
}

async function postMessage(conversationId: number, senderId: number, senderPseudo: string, recipientId: number, body: string) {
  await db.insert(messages).values({ conversationId, senderId, body });
  await db.update(conversations).set({ updatedAt: new Date() }).where(eq(conversations.id, conversationId));
  await notify(recipientId, "message", `Nouveau message de @${senderPseudo}`, body.slice(0, 80), `/messages/${conversationId}`);
}

export async function sendMessage(fd: FormData) {
  const id = n(fd, "conversationId");
  const u = await requireUser(`/messages/${id}`);
  const body = s(fd, "body").slice(0, 2000);
  if (!id || !body) return;
  const c = await db.query.conversations.findFirst({ where: eq(conversations.id, id) });
  if (!c || (c.buyerId !== u.id && c.sellerId !== u.id)) return;
  await postMessage(c.id, u.id, u.pseudo, c.buyerId === u.id ? c.sellerId : c.buyerId, body);
  revalidatePath(`/messages/${id}`);
  redirect(`/messages/${id}#fin`);
}

/* ───────────────────────── Signalements ───────────────────────── */

export async function reportListing(fd: FormData) {
  const listingId = n(fd, "listingId");
  const u = await requireUser(`/annonce/${listingId}`);
  const reason = s(fd, "reason");
  if (!listingId || !REPORT_REASONS.includes(reason)) back(`/annonce/${listingId}`, "Choisis un motif.");
  await db.insert(reports).values({ listingId: listingId!, reporterId: u.id, reason, details: s(fd, "details").slice(0, 500) || null });
  redirect(`/annonce/${listingId}?ok=signale`);
}

export async function adminResolveReport(fd: FormData) {
  await requireAdmin();
  const id = n(fd, "id");
  const decision = s(fd, "decision");
  if (!id) return;
  const r = await db.query.reports.findFirst({ where: eq(reports.id, id) });
  if (!r) return;
  if (decision === "retirer") {
    const l = await db.query.listings.findFirst({ where: eq(listings.id, r.listingId) });
    if (l && l.status === "active") {
      await db.update(listings).set({ status: "removed" }).where(eq(listings.id, l.id));
      await notify(l.sellerId, "moderation", "Une de tes annonces a été retirée par la modération", `${l.title} · motif : ${r.reason}`, "/cgu#interdits");
    }
    await db.update(reports).set({ status: "actioned" }).where(eq(reports.listingId, r.listingId));
  } else {
    await db.update(reports).set({ status: "dismissed" }).where(eq(reports.id, id));
  }
  revalidatePath("/admin/signalements");
}

/* ───────────────────────── Modifier une annonce ───────────────────────── */

export async function updateListing(fd: FormData) {
  const id = n(fd, "id");
  const path = `/compte/annonces/${id}`;
  const u = await requireUser(path);
  if (!id) return;
  const l = await db.query.listings.findFirst({ where: and(eq(listings.id, id), eq(listings.sellerId, u.id)) });
  if (!l || l.status !== "active") back("/compte/annonces", "Seules les annonces en ligne sont modifiables.");
  const condition = s(fd, "condition");
  if (!CONDITIONS.includes(condition)) back(path, "Indique l'état.");
  if (l!.universe === "beaute" && condition !== "Neuf / scellé") back(path, "K-beauty : neuf et scellé uniquement.");
  const mode = ["vente", "echange", "both"].includes(s(fd, "mode")) ? s(fd, "mode") : l!.mode;
  let priceCents: number | null = null;
  if (mode !== "echange") {
    const price = Math.round(parseFloat(s(fd, "price").replace(",", ".")) * 100);
    if (!Number.isFinite(price) || price < 100 || price > 500000) back(path, "Prix entre 1 € et 5 000 €.");
    priceCents = price;
  }
  const keep = fd.getAll("keep").map(String).filter((x) => l!.images.includes(x));
  const added = await uploadImages(fd, u.id);
  const title = s(fd, "title").slice(0, 90) || l!.title;
  const desc = s(fd, "description").slice(0, 2000);
  const recheck = await needsModeration(u.id, `${title} ${desc}`, offPlatformRisk(desc), true);
  await db
    .update(listings)
    .set({
      title,
      description: s(fd, "description").slice(0, 2000) || null,
      condition,
      mode,
      priceCents,
      city: cityBySlug(s(fd, "city")) ? s(fd, "city") : null,
      ...(PARCELS.some((p) => p.v === s(fd, "parcel")) ? { parcel: s(fd, "parcel") } : {}),
      images: [...keep, ...added].slice(0, 4),
      official: l!.universe === "creations" ? false : fd.get("official") === "on",
      ...(recheck ? { status: "pending", moderationNote: recheck } : {}),
    })
    .where(eq(listings.id, l!.id));
  if (recheck) {
    await notifyAdmin("moderation", "Annonce modifiée à vérifier", `${title} · ${recheck}`, "/admin/moderation");
    redirect(`/annonce/${l!.id}?ok=verification`);
  }
  if (l!.priceCents && priceCents && priceCents < l!.priceCents) {
    await notifyPriceDrop(l!.id, u.id, title, priceCents);
    await notifyNewListing({ ...l!, priceCents }, `${title} · prix en baisse`);
  }
  revalidatePath(`/annonce/${l!.id}`);
  redirect(`/annonce/${l!.id}?ok=modifiee`);
}

/* ───────────── Offres de prix ───────────── */

export async function makePriceOffer(fd: FormData) {
  const id = n(fd, "listingId") ?? 0;
  const path = `/annonce/${id}`;
  const u = await requireUser(path);
  const l = await db.query.listings.findFirst({ where: eq(listings.id, id) });
  if (!l || l.status !== "active") back(path, "Cette annonce n'est plus disponible.");
  if (l!.mode === "echange" || !l!.priceCents) back(path, "Cette annonce est en échange uniquement.");
  if (l!.sellerId === u.id) back(path, "Tu ne peux pas faire d'offre sur ta propre annonce.");
  if (!u.isAdult) back(path, "Achat réservé aux 18 ans et plus.");
  const amount = parseEuros(s(fd, "montant"));
  const price = l!.priceCents!;
  if (!amount) back(path, "Indique un montant valide, par exemple 12,50.");
  if (amount! >= price) back(path, "Ton offre doit être inférieure au prix affiché. Sinon, achète directement !");
  if (amount! < minOfferCents(price)) back(path, `L'offre minimale est de ${(minOfferCents(price) / 100).toFixed(2).replace(".", ",")} €.`);

  // Une seule offre active par acheteur et par annonce, et 3 offres max par 24 h
  const recent = await db
    .select({ id: offers.id, createdAt: offers.createdAt })
    .from(offers)
    .where(and(eq(offers.listingId, id), eq(offers.buyerId, u.id)));
  if (recent.filter((r) => r.createdAt.getTime() > Date.now() - 86400000).length >= 3)
    back(path, "Tu as déjà fait 3 offres sur cette annonce aujourd'hui.");
  await db
    .update(offers)
    .set({ status: "cancelled" })
    .where(and(eq(offers.listingId, id), eq(offers.buyerId, u.id), inArray(offers.status, ["pending", "countered", "accepted"])));

  await db.insert(offers).values({ listingId: id, buyerId: u.id, sellerId: l!.sellerId, amountCents: amount!, expiresAt: offerExpiry() });
  await notify(l!.sellerId, "offre", `Nouvelle offre : ${(amount! / 100).toFixed(2).replace(".", ",")} €`, `@${u.pseudo} sur « ${l!.title} »`, "/compte/offres");
  redirect(`${path}?ok=offre_envoyee`);
}

export async function answerOffer(fd: FormData) {
  const id = n(fd, "offerId") ?? 0;
  const decision = s(fd, "decision");
  const retour = s(fd, "retour") || "/compte/offres";
  const u = await requireUser(retour);
  const o = await db.query.offers.findFirst({ where: eq(offers.id, id) });
  if (!o) back(retour, "Offre introuvable.");
  const l = await db.query.listings.findFirst({ where: eq(listings.id, o!.listingId) });
  if (!l || l.status !== "active") back(retour, "L'annonce n'est plus disponible.");
  if (expired(o!)) back(retour, "Cette offre a expiré.");
  const fmt = (c: number) => `${(c / 100).toFixed(2).replace(".", ",")} €`;
  const sep = retour.includes("?") ? "&" : "?";

  // Côté vendeur : offre en attente
  if (o!.status === "pending" && o!.sellerId === u.id) {
    if (decision === "accept") {
      await db.update(offers).set({ status: "accepted", expiresAt: offerExpiry() }).where(eq(offers.id, id));
      await notify(o!.buyerId, "offre", `Offre acceptée : ${fmt(o!.amountCents)}`, `Achète « ${l!.title} » à ce prix dans les 48 h.`, `/annonce/${l!.id}`);
    } else if (decision === "counter") {
      const c = parseEuros(s(fd, "contre"));
      if (!c || c <= o!.amountCents || c >= (l!.priceCents ?? 0))
        back(retour, `La contre-offre doit être entre ${fmt(o!.amountCents)} et ${fmt(l!.priceCents ?? 0)}.`);
      await db.update(offers).set({ status: "countered", counterCents: c!, expiresAt: offerExpiry() }).where(eq(offers.id, id));
      await notify(o!.buyerId, "offre", `Contre-offre : ${fmt(c!)}`, `Le vendeur te propose « ${l!.title} » à ce prix.`, `/annonce/${l!.id}`);
    } else {
      await db.update(offers).set({ status: "declined" }).where(eq(offers.id, id));
      await notify(o!.buyerId, "offre", "Offre refusée", `Ton offre sur « ${l!.title} » n'a pas été retenue. Tu peux en refaire une.`, `/annonce/${l!.id}`);
    }
    revalidatePath(`/annonce/${l!.id}`);
    redirect(`${retour}${sep}ok=offre_${decision === "accept" ? "acceptee" : decision === "counter" ? "contre" : "refusee"}`);
  }

  // Côté acheteur : contre-offre du vendeur
  if (o!.status === "countered" && o!.buyerId === u.id) {
    if (decision === "accept") {
      await db.update(offers).set({ status: "accepted", expiresAt: offerExpiry() }).where(eq(offers.id, id));
      await notify(o!.sellerId, "offre", `Contre-offre acceptée : ${fmt(o!.counterCents!)}`, `@${u.pseudo} va acheter « ${l!.title} ».`, "/compte/offres");
    } else {
      await db.update(offers).set({ status: "declined" }).where(eq(offers.id, id));
      await notify(o!.sellerId, "offre", "Contre-offre refusée", `@${u.pseudo} sur « ${l!.title} »`, "/compte/offres");
    }
    revalidatePath(`/annonce/${l!.id}`);
    redirect(`${retour}${sep}ok=offre_${decision === "accept" ? "ok" : "refusee"}`);
  }

  // Annulation par l'acheteur
  if (decision === "cancel" && o!.buyerId === u.id && ["pending", "countered", "accepted"].includes(o!.status)) {
    await db.update(offers).set({ status: "cancelled" }).where(eq(offers.id, id));
    redirect(`${retour}${sep}ok=offre_annulee`);
  }
  back(retour, "Action impossible sur cette offre.");
}

/* ───────────── Admin : Hallyu Ready Protect et livraison ───────────── */

const cents = (v: string) => {
  if (!v.trim()) return null;
  const c = parseEuros(v);
  return c == null ? null : c;
};
const pct = (v: string) => {
  const x = parseFloat(v.replace(",", "."));
  return Number.isFinite(x) && x >= 0 && x <= 50 ? Math.round(x * 100) / 100 : null;
};

export async function adminSaveProtect(fd: FormData) {
  await requireAdmin();
  const cfg: ProtectConfig = {
    enabled: s(fd, "enabled") === "1",
    ratePct: pct(s(fd, "ratePct")) ?? 0,
    fixedCents: cents(s(fd, "fixed")) ?? 0,
    minCents: cents(s(fd, "min")),
    maxCents: cents(s(fd, "max")),
    freeUnderCents: cents(s(fd, "freeUnder")),
    universes: {},
  };
  for (const u of (await import("@/lib/constants")).UNIVERSES) {
    cfg.universes[u.slug] = {
      on: s(fd, `u.${u.slug}.on`) === "1",
      ratePct: s(fd, `u.${u.slug}.rate`) ? pct(s(fd, `u.${u.slug}.rate`)) : null,
      fixedCents: cents(s(fd, `u.${u.slug}.fixed`)),
    };
  }
  await writeJson("protect", cfg);
  revalidatePath("/", "layout");
  redirect("/admin/protect?ok=1");
}

export async function adminSetListingProtect(fd: FormData) {
  await requireAdmin();
  const id = n(fd, "id");
  const v = s(fd, "protect");
  if (!id || !["auto", "on", "off"].includes(v)) return;
  await db.update(listings).set({ protect: v }).where(eq(listings.id, id));
  revalidatePath("/admin/annonces");
  revalidatePath(`/annonce/${id}`);
}

export async function adminSaveShipping(fd: FormData) {
  await requireAdmin();
  const cur = await getShippingConfig();
  const grid = { relais: { ...cur.grid.relais }, domicile: { ...cur.grid.domicile } };
  const cost = { relais: { ...cur.cost.relais }, domicile: { ...cur.cost.domicile } };
  for (const m of ["relais", "domicile"] as const)
    for (const p of PARCELS) {
      const c = cents(s(fd, `grid.${m}.${p.v}`));
      if (c != null) grid[m][p.v] = c;
      const k = cents(s(fd, `cost.${m}.${p.v}`));
      if (k != null) cost[m][p.v] = k;
    }
  const cfg: ShippingConfig = {
    provider: s(fd, "provider") === "packlink" ? "packlink" : "grille",
    methods: { relais: s(fd, "m.relais") === "1", domicile: s(fd, "m.domicile") === "1", main_propre: s(fd, "m.main_propre") === "1" },
    grid,
    cost,
    relayCarrier: s(fd, "relayCarrier").slice(0, 40) || "Mondial Relay",
    homeCarrier: s(fd, "homeCarrier").slice(0, 40) || "Colissimo",
    marginPct: pct(s(fd, "marginPct")) ?? 0,
    marginCents: cents(s(fd, "marginCents")) ?? 0,
    roundUp: s(fd, "roundUp") === "1",
  };
  if (!cfg.methods.relais && !cfg.methods.domicile && !cfg.methods.main_propre) back("/admin/livraison", "Garde au moins un mode de livraison actif.");
  await writeJson("shipping", cfg);
  revalidatePath("/", "layout");
  redirect("/admin/livraison?ok=1");
}

/** Code postal d'expédition du vendeur (devis de livraison) */
export async function updateShipZip(fd: FormData) {
  const u = await requireUser("/compte/boutique");
  const zip = s(fd, "shipZip");
  const retour = s(fd, "retour") || "/compte/boutique";
  if (!/^\d{5}$/.test(zip)) back(retour, "Code postal à 5 chiffres.");
  await db.update(users).set({ shipZip: zip }).where(eq(users.id, u.id));
  redirect(`${retour}${retour.includes("?") ? "&" : "?"}ok=1`);
}

export async function adminBulkProtect(fd: FormData) {
  await requireAdmin();
  const v = s(fd, "protect");
  const ids = fd.getAll("ids").map((x) => parseInt(String(x), 10)).filter((x) => x > 0);
  if (!ids.length || !["auto", "on", "off"].includes(v)) return;
  await db.update(listings).set({ protect: v }).where(inArray(listings.id, ids));
  revalidatePath("/admin/annonces");
}

/* ───────────── Litiges ───────────── */


export async function openDisputeAction(fd: FormData) {
  const id = n(fd, "orderId") ?? 0;
  const path = `/commande/${id}`;
  const u = await requireUser(path);
  const o = await db.query.orders.findFirst({ where: and(eq(orders.id, id), eq(orders.buyerId, u.id)) });
  if (!o || !["paid", "shipped"].includes(o.status) || o.releasedAt) back(path, "Un litige ne peut plus être ouvert sur cette commande.");
  const reason = s(fd, "reason");
  const body = s(fd, "message").slice(0, 2000);
  if (!DISPUTE_REASONS[reason]) back(path, "Choisis le motif du problème.");
  if (body.length < 10) back(path, "Explique le problème en quelques mots.");
  if (await db.query.disputes.findFirst({ where: eq(disputes.orderId, id) })) back(path, "Un litige existe déjà pour cette commande.");
  const images = await uploadImages(fd, u.id);
  const [d] = await db.insert(disputes).values({ orderId: id, openedBy: u.id, reason }).returning();
  await db.insert(disputeMessages).values({ disputeId: d.id, authorId: u.id, role: "acheteur", body, images });
  await notify(o!.sellerId, "litige", "Un problème a été signalé sur ta vente", DISPUTE_REASONS[reason], `/commande/${id}`);
  await notifyAdmin("litige", `Litige ouvert · commande ${id}`, DISPUTE_REASONS[reason], `/admin/litiges/${d.id}`);
  redirect(`${path}?ok=litige`);
}

export async function postDisputeMessage(fd: FormData) {
  const id = n(fd, "disputeId") ?? 0;
  const retour = s(fd, "retour") || "/";
  const u = await requireUser(retour);
  const d = await db.query.disputes.findFirst({ where: eq(disputes.id, id) });
  if (!d || d.status !== "open") back(retour, "Ce litige est clos.");
  const o = await db.query.orders.findFirst({ where: eq(orders.id, d!.orderId) });
  const admin = isAdmin(u);
  const role = admin && s(fd, "asAdmin") === "1" ? "hallyu" : o!.buyerId === u.id ? "acheteur" : o!.sellerId === u.id ? "vendeur" : admin ? "hallyu" : null;
  if (!role) back(retour, "Accès refusé.");
  const body = s(fd, "body").slice(0, 2000);
  if (!body) back(retour, "Message vide.");
  const images = await uploadImages(fd, u.id);
  await db.insert(disputeMessages).values({ disputeId: id, authorId: u.id, role: role!, body, images });
  const label = role === "hallyu" ? "Hallyu Ready" : role === "acheteur" ? "L'acheteur" : "Le vendeur";
  for (const who of [o!.buyerId, o!.sellerId]) if (who !== u.id) await notify(who, "litige", `${label} a répondu au litige`, body.slice(0, 80), `/commande/${o!.id}`);
  if (role !== "hallyu") await notifyAdmin("litige", `Nouveau message · litige ${id}`, body.slice(0, 80), `/admin/litiges/${id}`);
  redirect(`${retour}${retour.includes("?") ? "&" : "?"}ok=message`);
}

/* ───────────── Admin : séquestre, remboursements, litiges ───────────── */

export async function adminReleaseFunds(fd: FormData) {
  await requireAdmin();
  const id = n(fd, "orderId") ?? 0;
  const retour = s(fd, "retour") || `/admin/commandes/${id}`;
  try {
    await releaseFunds(id, "manuel");
  } catch (e) {
    back(retour, (e as Error).message);
  }
  revalidatePath("/admin/sequestre");
  redirect(`${retour}${retour.includes("?") ? "&" : "?"}ok=libere`);
}

export async function adminRefund(fd: FormData) {
  const admin = await requireAdmin();
  const id = n(fd, "orderId") ?? 0;
  const retour = s(fd, "retour") || `/admin/commandes/${id}`;
  const amount = parseEuros(s(fd, "amount"));
  const reason = s(fd, "reason").slice(0, 500);
  if (!amount) back(retour, "Indique le montant à rembourser.");
  if (!reason) back(retour, "Indique le motif du remboursement.");
  try {
    await refundOrder({
      orderId: id,
      amountCents: amount!,
      reason,
      adminId: admin.id,
      relist: s(fd, "relist") === "1",
      recoverFromSeller: s(fd, "recover") === "1",
    });
  } catch (e) {
    back(retour, (e as Error).message);
  }
  revalidatePath("/admin/sequestre");
  redirect(`${retour}${retour.includes("?") ? "&" : "?"}ok=rembourse`);
}

export async function adminCloseDispute(fd: FormData) {
  await requireAdmin();
  const id = n(fd, "disputeId") ?? 0;
  const note = s(fd, "resolution").slice(0, 500) || "Litige clos sans remboursement";
  const d = await db.query.disputes.findFirst({ where: eq(disputes.id, id) });
  if (!d) return;
  await db.update(disputes).set({ status: "closed", resolution: note, resolvedAt: new Date() }).where(eq(disputes.id, id));
  const o = await db.query.orders.findFirst({ where: eq(orders.id, d.orderId) });
  if (o) for (const who of [o.buyerId, o.sellerId]) await notify(who, "litige", "Litige clos", note, `/commande/${o.id}`);
  redirect(`/admin/litiges/${id}?ok=1`);
}

export async function adminSaveEscrow(fd: FormData) {
  await requireAdmin();
  const days = (k: string, d: number) => Math.min(60, Math.max(1, parseInt(s(fd, k), 10) || d));
  const cfg: EscrowConfig = { autoReleaseDays: days("autoReleaseDays", 7), handoverDays: days("handoverDays", 2) };
  await writeJson("escrow", cfg);
  redirect("/admin/sequestre?ok=1");
}

/* ───────────── Admin : modération ───────────── */

export async function adminSaveModeration(fd: FormData) {
  await requireAdmin();
  const mode = s(fd, "mode");
  const cfg: ModerationConfig = {
    mode: mode === "all" || mode === "off" ? mode : "new",
    newSellerCount: Math.min(20, Math.max(1, parseInt(s(fd, "newSellerCount"), 10) || DEFAULT_MODERATION.newSellerCount)),
    keywords: s(fd, "keywords")
      .split(/[\n,]/)
      .map((k) => k.trim())
      .filter(Boolean)
      .slice(0, 100),
    offPlatform: s(fd, "offPlatform") === "1",
  };
  await writeJson("moderation", cfg);
  redirect("/admin/moderation?ok=1");
}

export async function adminModerateListing(fd: FormData) {
  await requireAdmin();
  const id = n(fd, "id") ?? 0;
  const decision = s(fd, "decision");
  const note = s(fd, "note").slice(0, 300);
  const l = await db.query.listings.findFirst({ where: eq(listings.id, id) });
  if (!l || l.status !== "pending") back("/admin/moderation", "Annonce déjà traitée.");
  if (decision === "approve") {
    await db.update(listings).set({ status: "active", moderationNote: null }).where(eq(listings.id, id));
    await notify(l!.sellerId, "annonce", "Ton annonce est en ligne", l!.title, `/annonce/${id}`);
    await notifyNewListing({ ...l!, status: "active" }, l!.title);
  } else {
    if (!note) back("/admin/moderation", "Indique le motif du refus pour le vendeur.");
    await db.update(listings).set({ status: "rejected", moderationNote: note }).where(eq(listings.id, id));
    await notify(l!.sellerId, "annonce", "Annonce refusée", `${l!.title} · ${note}`, "/compte/annonces");
  }
  revalidatePath("/admin/moderation");
  revalidatePath("/");
  redirect(`/admin/moderation?ok=${decision === "approve" ? "publiee" : "refusee"}`);
}

/* ───────────── Remise en main propre (QR code) ───────────── */

/** Saisie manuelle du code de l'autre partie */
export async function enterHandoverCode(fd: FormData) {
  const code = s(fd, "code").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const retour = s(fd, "retour") || "/commandes";
  if (code.length !== 8) back(retour, "Le code fait 8 caractères.");
  redirect(`/remise/${code}`);
}

/**
 * Confirme la remise : le code scanné appartient à l'autre partie.
 * Code de l'acheteur scanné par le vendeur, ou code du vendeur scanné par l'acheteur.
 */
export async function confirmHandover(fd: FormData) {
  const code = s(fd, "code").toUpperCase();
  const u = await requireUser(`/remise/${code}`);
  const o = await db.query.orders.findFirst({
    where: or(eq(orders.handoverBuyerToken, code), eq(orders.handoverSellerToken, code)),
  });
  if (!o || o.shippingMethod !== "main_propre") back(`/remise/${code}`, "Code inconnu.");
  const scannerOk = (o!.handoverBuyerToken === code && o!.sellerId === u.id) || (o!.handoverSellerToken === code && o!.buyerId === u.id);
  if (!scannerOk) back(`/remise/${code}`, "Ce code doit être scanné par l'autre personne de la transaction.");
  if (o!.releasedAt) redirect(`/commande/${o!.id}?ok=remise`);
  if (await openDispute(o!.id)) back(`/commande/${o!.id}`, "Un litige est en cours sur cette commande : la remise sera traitée par notre équipe.");
  await db
    .update(orders)
    .set({ tracking: "Remis en main propre", shippedAt: new Date() })
    .where(eq(orders.id, o!.id));
  try {
    await releaseFunds(o!.id, "remise");
  } catch (e) {
    back(`/commande/${o!.id}`, (e as Error).message);
  }
  await addListingToCollection(o!.buyerId, o!.listingId, "achat");
  const other = u.id === o!.buyerId ? o!.sellerId : o!.buyerId;
  await notify(other, "remise", "Remise validée", "La remise en main propre est confirmée.", `/commande/${o!.id}`);
  redirect(`/commande/${o!.id}?ok=remise`);
}


/* ───────────── Wallet ───────────── */

export async function withdrawWallet(fd: FormData) {
  const u = await requireUser("/compte/wallet");
  const amount = parseEuros(s(fd, "amount"));
  if (!amount) back("/compte/wallet", "Indique le montant à retirer.");
  try {
    await withdraw(u.id, amount!);
  } catch (e) {
    back("/compte/wallet", (e as Error).message);
  }
  revalidatePath("/compte/wallet");
  redirect("/compte/wallet?ok=retrait");
}


/* ───────────── Profil : livraison et newsletter ───────────── */

export async function updateDeliveryInfo(fd: FormData) {
  const u = await requireUser("/compte/profil");
  const zip = s(fd, "zip");
  if (zip && !/^\d{5}$/.test(zip)) back("/compte/profil", "Code postal à 5 chiffres.");
  const address: ShipAddress = {
    firstName: s(fd, "firstName").slice(0, 60),
    lastName: s(fd, "lastName").slice(0, 60),
    phone: s(fd, "phone").replace(/[^\d+ ]/g, "").slice(0, 20),
    line1: s(fd, "line1").slice(0, 120),
    line2: s(fd, "line2").slice(0, 120) || undefined,
    zip,
    city: s(fd, "city").slice(0, 80),
  };
  const relayId = s(fd, "relayId").slice(0, 40);
  const relay: RelayPoint | null = relayId
    ? { id: relayId, name: s(fd, "relayName").slice(0, 120), address: s(fd, "relayAddress").slice(0, 160), zip: s(fd, "relayZip").slice(0, 10), city: s(fd, "relayCity").slice(0, 80), carrier: "Mondial Relay" }
    : null;
  await db
    .update(users)
    .set({ shipAddress: address.firstName || address.line1 ? address : null, shipRelay: relay, ...(/^\d{5}$/.test(zip) && !u.shipZip ? { shipZip: zip } : {}) })
    .where(eq(users.id, u.id));
  redirect("/compte/profil?ok=livraison");
}

export async function updateNewsletter(fd: FormData) {
  const u = await requireUser("/compte/profil");
  const on = s(fd, "newsletter") === "1";
  await db.update(users).set({ newsletter: on, newsletterAt: on ? new Date() : null }).where(eq(users.id, u.id));
  redirect(`/compte/profil?ok=${on ? "newsletter_on" : "newsletter_off"}`);
}

/* ───────────── Étiquettes d'envoi ───────────── */

/** Adresse d'expédition du vendeur (expéditeur sur l'étiquette) ; relance les étiquettes en attente */
export async function updateSenderAddress(fd: FormData) {
  const u = await requireUser("/compte/boutique");
  const retour = s(fd, "retour") || "/compte/boutique";
  const a: ShipAddress = {
    firstName: s(fd, "firstName").slice(0, 60),
    lastName: s(fd, "lastName").slice(0, 60),
    phone: s(fd, "phone").replace(/[^\d+ ]/g, "").slice(0, 20),
    line1: s(fd, "line1").slice(0, 32),
    line2: s(fd, "line2").slice(0, 32) || undefined,
    zip: s(fd, "zip"),
    city: s(fd, "city").slice(0, 26),
  };
  if (!senderComplete(a)) back(retour, "Complète nom, adresse, code postal (5 chiffres), ville et téléphone mobile.");
  await db.update(users).set({ senderAddress: a, shipZip: a.zip }).where(eq(users.id, u.id));
  await retrySellerLabels(u.id);
  redirect(`${retour}${retour.includes("?") ? "&" : "?"}ok=expedition`);
}

/** Le vendeur relance l'édition de l'étiquette d'une de ses ventes payées */
export async function sellerGenerateLabel(fd: FormData) {
  const u = await requireUser("/commandes?vue=ventes");
  const id = n(fd, "orderId") ?? 0;
  const o = await db.query.orders.findFirst({ where: and(eq(orders.id, id), eq(orders.sellerId, u.id)) });
  if (!o) back("/commandes?vue=ventes", "Commande introuvable.");
  const r = await generateLabel(id);
  if (!r.ok) back("/commandes?vue=ventes", r.message);
  redirect("/commandes?vue=ventes&ok=etiquette");
}

export async function adminGenerateLabel(fd: FormData) {
  await requireAdmin();
  const id = n(fd, "orderId") ?? 0;
  const r = await generateLabel(id);
  if (!r.ok) back(`/admin/commandes/${id}`, r.message);
  redirect(`/admin/commandes/${id}?ok=etiquette`);
}

/** Étiquette achetée à la main (site Mondial Relay, Packlink…) : l'admin colle le lien */
export async function adminSetLabel(fd: FormData) {
  await requireAdmin();
  const id = n(fd, "orderId") ?? 0;
  const url = s(fd, "labelUrl");
  const num = s(fd, "shipmentNumber").slice(0, 40);
  if (!/^https:\/\//.test(url)) back(`/admin/commandes/${id}`, "Colle un lien https vers l'étiquette (PDF).");
  const o = await db.query.orders.findFirst({ where: eq(orders.id, id) });
  if (!o || !["paid", "shipped"].includes(o.status)) back(`/admin/commandes/${id}`, "L'étiquette ne peut être ajoutée qu'à une commande payée.");
  await db.update(orders).set({ labelStatus: "ready", labelProvider: "manuel", labelUrl: url, shipmentNumber: num || null, labelError: null }).where(eq(orders.id, id));
  await notify(o!.sellerId, "etiquette", "Ton étiquette d'envoi est prête", "Imprime-la, colle-la sur le colis et dépose-le.", "/commandes?vue=ventes");
  redirect(`/admin/commandes/${id}?ok=etiquette`);
}
