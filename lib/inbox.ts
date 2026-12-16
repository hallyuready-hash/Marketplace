import "server-only";
import { and, desc, eq, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "./db";
import { conversations, listings, messages, users } from "./schema";

/** Conversations de l'utilisateur, avec dernier message et non lus */
export async function inbox(userId: number) {
  const other = alias(users, "other");
  return db
    .select({
      id: conversations.id,
      updatedAt: conversations.updatedAt,
      listingId: listings.id,
      listingTitle: listings.title,
      listingImage: sql<string | null>`${listings.images}->>0`,
      otherPseudo: other.pseudo,
      otherAvatar: other.avatar,
      iAmSeller: sql<boolean>`${conversations.sellerId} = ${userId}`,
      last: sql<string | null>`(select m.body from ${messages} m where m.conversation_id = ${conversations.id} order by m.created_at desc limit 1)`,
      unread: sql<number>`(select count(*) from ${messages} m where m.conversation_id = ${conversations.id} and m.sender_id <> ${userId} and m.read = false)`.mapWith(Number),
    })
    .from(conversations)
    .innerJoin(listings, eq(listings.id, conversations.listingId))
    .innerJoin(other, sql`${other.id} = case when ${conversations.buyerId} = ${userId} then ${conversations.sellerId} else ${conversations.buyerId} end`)
    .where(or(eq(conversations.buyerId, userId), eq(conversations.sellerId, userId)))
    .orderBy(desc(conversations.updatedAt));
}

export async function unreadMessages(userId: number) {
  const [r] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(messages)
    .innerJoin(conversations, eq(conversations.id, messages.conversationId))
    .where(
      and(
        or(eq(conversations.buyerId, userId), eq(conversations.sellerId, userId)),
        ne(messages.senderId, userId),
        eq(messages.read, false)
      )
    );
  return r?.n ?? 0;
}
