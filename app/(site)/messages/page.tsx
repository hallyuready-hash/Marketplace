/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { inbox } from "@/lib/inbox";
import { timeAgo } from "@/lib/format";
import Avatar from "@/components/Avatar";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Messages" };

export default async function InboxPage() {
  const user = await requireUser("/messages");
  const rows = await inbox(user.id);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-[28px] font-extrabold tracking-[-0.04em]">Messages</h1>
      <p className="mb-5 text-[14px] text-stone">Tes discussions avec les acheteurs et les vendeurs, annonce par annonce.</p>
      {rows.length === 0 ? (
        <div className="rounded-[12px] bg-muted px-4 py-10 text-center">
          <p className="font-bold">Aucune conversation</p>
          <p className="mt-1 text-[13px] text-stone">Sur une annonce, clique sur « Écrire au vendeur » pour poser une question.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-[12px] border border-line">
          {rows.map((c) => (
            <li key={c.id}>
              <Link href={`/messages/${c.id}`} className={`flex items-center gap-3 px-4 py-3 hover:bg-muted ${c.unread ? "bg-seal/[0.03]" : ""}`}>
                <Avatar src={c.otherAvatar} name={c.otherPseudo} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="font-bold">@{c.otherPseudo}</span>
                    <span className="rounded bg-muted px-1.5 text-[11px] font-semibold text-stone">{c.iAmSeller ? "Acheteur" : "Vendeur"}</span>
                  </span>
                  <span className="block truncate text-[13px] text-stone">{c.listingTitle}</span>
                  <span className={`block truncate text-[14px] ${c.unread ? "font-bold" : "text-ink/80"}`}>{c.last ?? "Nouvelle conversation"}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-[12px] text-stone">{timeAgo(c.updatedAt)}</span>
                  {c.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-seal px-1 text-[11px] font-bold text-white">{c.unread}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
