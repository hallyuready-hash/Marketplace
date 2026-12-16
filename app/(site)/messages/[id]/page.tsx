/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, asc, eq, ne } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { conversations, listings, messages, users } from "@/lib/schema";
import { euros, timeAgo } from "@/lib/format";
import { offPlatformRisk } from "@/lib/safety";
import { sendMessage } from "@/app/actions";
import Avatar from "@/components/Avatar";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Conversation" };
type P = Promise<{ id: string }>;

export default async function ThreadPage({ params }: { params: P }) {
  const id = Number((await params).id);
  const user = await requireUser(`/messages/${id}`);
  const c = id ? await db.query.conversations.findFirst({ where: eq(conversations.id, id) }) : null;
  if (!c || (c.buyerId !== user.id && c.sellerId !== user.id)) notFound();
  const otherId = c.buyerId === user.id ? c.sellerId : c.buyerId;
  const [other, l, msgs] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, otherId) }),
    db.query.listings.findFirst({ where: eq(listings.id, c.listingId) }),
    db.select().from(messages).where(eq(messages.conversationId, c.id)).orderBy(asc(messages.createdAt)),
  ]);
  // Marque comme lus les messages reçus
  await db
    .update(messages)
    .set({ read: true })
    .where(and(eq(messages.conversationId, c.id), ne(messages.senderId, user.id), eq(messages.read, false)));
  const risky = msgs.some((m) => offPlatformRisk(m.body));

  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      <Link href="/messages" className="text-[13px] font-semibold text-stone hover:text-ink">← Messages</Link>

      <header className="mt-3 flex items-center gap-3 border-b border-line pb-4">
        <Avatar src={other?.avatar} name={other?.pseudo ?? "?"} size={44} />
        <div className="min-w-0 flex-1">
          <Link href={`/@${other?.pseudo}`} className="font-bold hover:underline">@{other?.pseudo}</Link>
          <p className="text-[13px] text-stone">{c.sellerId === user.id ? "Acheteur intéressé" : "Vendeur"}</p>
        </div>
        {l && (
          <Link href={`/annonce/${l.id}`} className="flex max-w-[50%] items-center gap-2 rounded-[10px] border border-line p-2 hover:border-ink">
            {l.images[0] ? <img src={l.images[0]} alt="" className="h-10 w-8 rounded object-cover" /> : <span className="h-10 w-8 rounded bg-muted" />}
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold">{l.title}</span>
              <span className="text-[12px] text-stone">{l.priceCents ? euros(l.priceCents) : "Échange"}</span>
            </span>
          </Link>
        )}
      </header>

      <p className="mt-4 rounded-[10px] bg-muted px-4 py-3 text-[13px]">
        Pour être protégé, achète toujours avec le bouton « Acheter » de l&apos;annonce. Un paiement par virement, PayPal « entre amis » ou Lydia n&apos;est jamais remboursable.
      </p>
      {risky && (
        <p className="mt-3 rounded-[10px] border border-alert/30 bg-alert/10 px-4 py-3 text-[13px] font-bold text-alert">
          Attention : cette conversation mentionne un paiement ou un contact hors de la plateforme. C&apos;est le scénario d&apos;arnaque le plus courant. Ne paie pas en dehors de Hallyu Ready et signale l&apos;annonce si on insiste.
        </p>
      )}

      <ol className="mt-5 space-y-3">
        {msgs.length === 0 && <li className="text-center text-[14px] text-stone">Écris ton premier message ci-dessous.</li>}
        {msgs.map((m) => {
          const me = m.senderId === user.id;
          return (
            <li key={m.id} className={`flex ${me ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-[14px] px-4 py-2.5 text-[15px] ${me ? "rounded-br-[4px] bg-ink text-white" : "rounded-bl-[4px] bg-muted"}`}>
                <p className="whitespace-pre-line">{m.body}</p>
                <p className={`mt-1 text-[11px] ${me ? "text-white/60" : "text-stone"}`}>{timeAgo(m.createdAt)}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <form id="fin" action={sendMessage} className="sticky bottom-0 mt-6 flex gap-2 border-t border-line bg-white py-3">
        <input type="hidden" name="conversationId" value={c.id} />
        <textarea name="body" required rows={1} maxLength={2000} placeholder="Écris ton message…" className="field min-h-[48px] flex-1 resize-y" />
        <button className="btn shrink-0">Envoyer</button>
      </form>
    </div>
  );
}
