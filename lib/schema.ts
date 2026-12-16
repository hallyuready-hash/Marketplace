import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export type ShipAddress = { firstName: string; lastName: string; line1: string; line2?: string; zip: string; city: string; phone: string; email?: string };
export type RelayPoint = { id: string; name: string; address: string; zip: string; city: string; carrier?: string; hours?: string };

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  pseudo: text("pseudo").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  isAdult: boolean("is_adult").notNull().default(false),
  bio: text("bio"),
  // Boutique personnalisée
  shopName: text("shop_name"),
  avatar: text("avatar"),
  banner: text("banner"),
  accent: text("accent"),
  stripeAccountId: text("stripe_account_id"),
  stripeOnboarded: boolean("stripe_onboarded").notNull().default(false),
  // Code postal d'expédition (devis de livraison)
  shipZip: text("ship_zip"),
  // Informations de livraison enregistrées (préremplies au paiement)
  shipAddress: jsonb("ship_address").$type<ShipAddress | null>(),
  shipRelay: jsonb("ship_relay").$type<RelayPoint | null>(),
  // Adresse d'expédition du vendeur (expéditeur sur l'étiquette)
  senderAddress: jsonb("sender_address").$type<ShipAddress | null>(),
  // Consentements
  newsletter: boolean("newsletter").notNull().default(false),
  newsletterAt: timestamp("newsletter_at"),
  cgvAcceptedAt: timestamp("cgv_accepted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const groups = pgTable("groups", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  hangul: text("hangul"),
  color: text("color").notNull().default("#111114"),
  textColor: text("text_color").notNull().default("#FFFFFF"),
  comebackUntil: timestamp("comeback_until"),
  comebackLabel: text("comeback_label"),
  sort: integer("sort").notNull().default(100),
});

export const members = pgTable(
  "members",
  {
    id: serial("id").primaryKey(),
    groupId: integer("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("members_group_idx").on(t.groupId)]
);

export const albums = pgTable(
  "albums",
  {
    id: serial("id").primaryKey(),
    groupId: integer("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    year: integer("year"),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("albums_group_idx").on(t.groupId)]
);

export const listings = pgTable(
  "listings",
  {
    id: serial("id").primaryKey(),
    sellerId: integer("seller_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    universe: text("universe").notNull(),
    subcategory: text("subcategory").notNull(),
    groupId: integer("group_id").references(() => groups.id),
    memberId: integer("member_id").references(() => members.id),
    albumId: integer("album_id").references(() => albums.id),
    version: text("version"),
    condition: text("condition").notNull(),
    official: boolean("official").notNull().default(true),
    // vente | echange | both
    mode: text("mode").notNull().default("vente"),
    priceCents: integer("price_cents"),
    images: jsonb("images").$type<string[]>().notNull().default([]),
    // Ville du vendeur (slug de CITIES), pour la remise en main propre
    city: text("city"),
    // Format du colis : S (enveloppe, ≤ 250 g) | M (≤ 1 kg) | L (≤ 2 kg) | XL (≤ 5 kg)
    parcel: text("parcel").notNull().default("M"),
    // Hallyu Ready Protect : auto (règles de l'admin) | on (toujours) | off (offert)
    protect: text("protect").notNull().default("auto"),
    // Motif de refus de la modération
    moderationNote: text("moderation_note"),
    // pending (en modération) | rejected | active | reserved | sold | traded | removed
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("listings_status_idx").on(t.status),
    index("listings_group_idx").on(t.groupId, t.memberId, t.albumId),
    index("listings_universe_idx").on(t.universe, t.subcategory),
  ]
);

export const wishes = pgTable(
  "wishes",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: integer("group_id")
      .notNull()
      .references(() => groups.id),
    memberId: integer("member_id").references(() => members.id),
    albumId: integer("album_id").references(() => albums.id),
    version: text("version"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("wishes_match_idx").on(t.groupId, t.memberId, t.albumId)]
);

export const follows = pgTable(
  "follows",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: integer("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.groupId] })]
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    href: text("href"),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.read)]
);

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id")
    .notNull()
    .references(() => listings.id),
  buyerId: integer("buyer_id")
    .notNull()
    .references(() => users.id),
  sellerId: integer("seller_id")
    .notNull()
    .references(() => users.id),
  itemCents: integer("item_cents").notNull(),
  feeCents: integer("fee_cents").notNull(),
  shippingCents: integer("shipping_cents").notNull(),
  // pending | paid | shipped | delivered | cancelled
  status: text("status").notNull().default("pending"),
  stripeSessionId: text("stripe_session_id"),
  chargeId: text("charge_id"),
  transferId: text("transfer_id"),
  tracking: text("tracking"),
  // Livraison : relais | domicile | main_propre
  shippingMethod: text("shipping_method"),
  shippingCarrier: text("shipping_carrier"),
  shippingService: text("shipping_service"),
  // Qui reçoit les frais de port : seller (le vendeur expédie lui-même) | platform (bordereau Packlink)
  shippingPayee: text("shipping_payee").notNull().default("seller"),
  shippingAddress: jsonb("shipping_address").$type<ShipAddress | null>(),
  relayPoint: jsonb("relay_point").$type<RelayPoint | null>(),
  packlinkRef: text("packlink_ref"),
  // Étiquette d'envoi (éditée seulement une fois la commande payée)
  labelStatus: text("label_status"), // pending | ready | error | manual
  labelProvider: text("label_provider"), // mondialrelay | packlink | manuel
  labelUrl: text("label_url"),
  labelError: text("label_error"),
  shipmentNumber: text("shipment_number"),
  // Coût réel de l'envoi (tarif Packlink avant marge), pour calculer la marge livraison
  shippingCostCents: integer("shipping_cost_cents"),
  // Séquestre
  paidAt: timestamp("paid_at"),
  shippedAt: timestamp("shipped_at"),
  releasedAt: timestamp("released_at"),
  // manuel | auto | acheteur
  releasedBy: text("released_by"),
  refundedCents: integer("refunded_cents").notNull().default(0),
  // Part payée avec le wallet
  walletCents: integer("wallet_cents").notNull().default(0),
  // Remise en main propre : chaque partie a un code, scanné par l'autre
  handoverBuyerToken: text("handover_buyer_token"),
  handoverSellerToken: text("handover_seller_token"),
  demo: boolean("demo").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const trades = pgTable("trades", {
  id: serial("id").primaryKey(),
  proposerId: integer("proposer_id")
    .notNull()
    .references(() => users.id),
  receiverId: integer("receiver_id")
    .notNull()
    .references(() => users.id),
  targetListingId: integer("target_listing_id")
    .notNull()
    .references(() => listings.id),
  offeredListingIds: jsonb("offered_listing_ids").$type<number[]>().notNull(),
  message: text("message"),
  // proposed | accepted | refused | cancelled | completed
  status: text("status").notNull().default("proposed"),
  proposerTracking: text("proposer_tracking"),
  receiverTracking: text("receiver_tracking"),
  proposerReceived: boolean("proposer_received").notNull().default(false),
  receiverReceived: boolean("receiver_received").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const collection = pgTable(
  "collection",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: integer("group_id")
      .notNull()
      .references(() => groups.id),
    memberId: integer("member_id").references(() => members.id),
    albumId: integer("album_id").references(() => albums.id),
    version: text("version"),
    // manuel | achat | echange
    source: text("source").notNull().default("manuel"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("collection_user_idx").on(t.userId, t.groupId)]
);

export const reviews = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    authorId: integer("author_id")
      .notNull()
      .references(() => users.id),
    targetId: integer("target_id")
      .notNull()
      .references(() => users.id),
    orderId: integer("order_id").references(() => orders.id),
    tradeId: integer("trade_id").references(() => trades.id),
    rating: integer("rating").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("reviews_order_author_idx").on(t.orderId, t.authorId),
    uniqueIndex("reviews_trade_author_idx").on(t.tradeId, t.authorId),
  ]
);

export type User = typeof users.$inferSelect;
export type Group = typeof groups.$inferSelect;
export type Member = typeof members.$inferSelect;
export type Album = typeof albums.$inferSelect;
export type Listing = typeof listings.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Trade = typeof trades.$inferSelect;

/** Recherche inversée (« Je cherche » / WTB) : un fan publie ce qu'il cherche */
export const requests = pgTable(
  "requests",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    universe: text("universe").notNull(),
    subcategory: text("subcategory").notNull(),
    groupId: integer("group_id").references(() => groups.id),
    memberId: integer("member_id").references(() => members.id),
    albumId: integer("album_id").references(() => albums.id),
    version: text("version"),
    // achat | echange | both
    mode: text("mode").notNull().default("achat"),
    budgetCents: integer("budget_cents"),
    // open | fulfilled | closed
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("requests_status_idx").on(t.status),
    index("requests_match_idx").on(t.groupId, t.memberId, t.albumId),
  ]
);

/** Offre d'un vendeur sur une recherche : il propose une de ses annonces */
export const requestOffers = pgTable(
  "request_offers",
  {
    id: serial("id").primaryKey(),
    requestId: integer("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    sellerId: integer("seller_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    listingId: integer("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    message: text("message"),
    // pending | accepted | declined
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("request_offers_unique_idx").on(t.requestId, t.listingId)]
);

export type Request = typeof requests.$inferSelect;

/** Réglages du site modifiables depuis l'admin (photos du hero, vignettes, textes) */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** Images envoyées quand Vercel Blob n'est pas configuré (servies par /api/media/[id]) */
export const uploads = pgTable("uploads", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  mime: text("mime").notNull(),
  data: text("data").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Annonces mises en favori (cœur) */
export const favorites = pgTable(
  "favorites",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    listingId: integer("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.listingId] }), index("favorites_listing_idx").on(t.listingId)]
);

/** Conversation entre un acheteur et un vendeur, à propos d'une annonce */
export const conversations = pgTable(
  "conversations",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    buyerId: integer("buyer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sellerId: integer("seller_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("conversations_unique_idx").on(t.listingId, t.buyerId)]
);

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: integer("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("messages_conv_idx").on(t.conversationId, t.createdAt)]
);

/** Signalements d'annonces, traités dans l'admin */
export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id")
    .notNull()
    .references(() => listings.id, { onDelete: "cascade" }),
  reporterId: integer("reporter_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  details: text("details"),
  // open | dismissed | actioned
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Offres de prix : l'acheteur propose, le vendeur accepte, refuse ou fait une contre-offre */
export const offers = pgTable(
  "offers",
  {
    id: serial("id").primaryKey(),
    listingId: integer("listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    buyerId: integer("buyer_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sellerId: integer("seller_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    // Prix final si le vendeur fait une contre-offre
    counterCents: integer("counter_cents"),
    // pending (attend le vendeur) | countered (attend l'acheteur) | accepted | declined | cancelled | used
    status: text("status").notNull().default("pending"),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("offers_listing_idx").on(t.listingId, t.status), index("offers_buyer_idx").on(t.buyerId, t.status)]
);


/** Litiges sur une commande : ouverts par l'acheteur, tranchés par l'admin */
export const disputes = pgTable(
  "disputes",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    openedBy: integer("opened_by")
      .notNull()
      .references(() => users.id),
    // non_recu | non_conforme | abime | contrefacon | autre
    reason: text("reason").notNull(),
    // open | resolved_refund | resolved_release | closed
    status: text("status").notNull().default("open"),
    resolution: text("resolution"),
    refundCents: integer("refund_cents"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at"),
  },
  (t) => [uniqueIndex("disputes_order_idx").on(t.orderId), index("disputes_status_idx").on(t.status)]
);

export const disputeMessages = pgTable(
  "dispute_messages",
  {
    id: serial("id").primaryKey(),
    disputeId: integer("dispute_id")
      .notNull()
      .references(() => disputes.id, { onDelete: "cascade" }),
    authorId: integer("author_id")
      .notNull()
      .references(() => users.id),
    // acheteur | vendeur | hallyu
    role: text("role").notNull(),
    body: text("body").notNull(),
    images: jsonb("images").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("dispute_messages_idx").on(t.disputeId, t.createdAt)]
);

/** Remboursements (totaux ou partiels) */
export const refunds = pgTable(
  "refunds",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    reason: text("reason").notNull(),
    stripeRefundId: text("stripe_refund_id"),
    // Part recréditée sur le wallet de l'acheteur
    toWalletCents: integer("to_wallet_cents").notNull().default(0),
    adminId: integer("admin_id").references(() => users.id),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("refunds_order_idx").on(t.orderId)]
);


/**
 * Wallet : mouvements du solde d'un membre (somme = solde).
 * vente (+) · achat (−) · retrait (−) · remboursement (+) · annulation (+) · ajustement (±)
 */
export const walletEntries = pgTable(
  "wallet_entries",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    kind: text("kind").notNull(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    label: text("label"),
    stripeTransferId: text("stripe_transfer_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("wallet_user_idx").on(t.userId, t.createdAt), index("wallet_order_idx").on(t.orderId)]
);
