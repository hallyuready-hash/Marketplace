import Link from "next/link";
import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifications } from "@/lib/schema";
import { markNotificationsRead } from "@/app/actions";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Alertes" };

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(80);
  const unread = rows.some((r) => !r.read);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-end justify-between">
        <h1 className="stamp text-[26px]">Alertes</h1>
        {unread && (
          <form action={markNotificationsRead}>
            <button className="btn-ghost py-1.5 text-xs">Tout marquer comme lu</button>
          </form>
        )}
      </div>
      {rows.length === 0 && (
        <p className="border-2 border-dashed border-line px-4 py-8 text-center text-sm">
          Pas d&apos;alerte. Ajoute des cartes à ta <Link href="/wishlist" className="underline">wishlist</Link> ou suis tes groupes.
        </p>
      )}
      <ul className="space-y-2">
        {rows.map((n) => (
          <li key={n.id}>
            <Link
              href={n.href ?? "#"}
              className={`flex gap-3 border border-line px-4 py-3 ${n.read ? "bg-card/60" : "bg-muted shadow-glow-sm"}`}
            >
              {!n.read && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-alert" />}
              <span className="min-w-0">
                <span className="block font-extrabold">{n.title}</span>
                {n.body && <span className="block truncate text-sm">{n.body}</span>}
                <span className="text-[11px] text-stone">{timeAgo(n.createdAt)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
