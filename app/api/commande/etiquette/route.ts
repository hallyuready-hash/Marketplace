import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/schema";
import { currentUser, isAdmin } from "@/lib/auth";
import { packlinkKey } from "@/lib/commerce";
import { siteUrl } from "@/lib/format";

export const dynamic = "force-dynamic";

/** Étiquette d'une vente (vendeur ou admin), seulement si la commande est payée */
export async function GET(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  const user = await currentUser();
  if (!user || !id) return NextResponse.redirect(`${siteUrl()}/connexion`);
  const o = await db.query.orders.findFirst({
    where: isAdmin(user) ? eq(orders.id, id) : and(eq(orders.id, id), eq(orders.sellerId, user.id)),
  });
  const back = (msg: string) => NextResponse.redirect(`${siteUrl()}/commandes?vue=ventes&erreur=${encodeURIComponent(msg)}`);
  if (!o) return back("Commande introuvable.");
  if (!["paid", "shipped"].includes(o.status)) return back("L'étiquette est disponible uniquement pour une commande payée.");
  if (o.labelUrl) return NextResponse.redirect(o.labelUrl);
  if (o.packlinkRef && packlinkKey()) {
    try {
      const r = await fetch(`${process.env.PACKLINK_API_URL || "https://api.packlink.com/v1/"}shipments/${encodeURIComponent(o.packlinkRef)}/labels`, {
        headers: { Authorization: packlinkKey() },
        cache: "no-store",
      });
      const labels = r.ok ? ((await r.json()) as string[]) : [];
      if (labels[0]) {
        await db.update(orders).set({ labelUrl: labels[0], labelStatus: "ready" }).where(eq(orders.id, o.id));
        return NextResponse.redirect(labels[0]);
      }
    } catch (e) {
      console.error("[packlink] étiquette", e);
    }
  }
  return back("Étiquette en cours d'édition, réessaie dans quelques minutes.");
}
