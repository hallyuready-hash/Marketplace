import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders } from "@/lib/schema";
import { currentUser, isAdmin } from "@/lib/auth";
import { packlinkKey } from "@/lib/commerce";
import { siteUrl } from "@/lib/format";

/** Bordereau Packlink d'une vente (vendeur ou admin) */
export async function GET(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  const user = await currentUser();
  if (!user || !id) return NextResponse.redirect(`${siteUrl()}/connexion`);
  const o = await db.query.orders.findFirst({
    where: isAdmin(user) ? eq(orders.id, id) : and(eq(orders.id, id), eq(orders.sellerId, user.id)),
  });
  const back = `${siteUrl()}/commandes?vue=ventes`;
  if (!o?.packlinkRef || !packlinkKey()) return NextResponse.redirect(`${back}&erreur=${encodeURIComponent("Bordereau pas encore disponible.")}`);
  try {
    const r = await fetch(`${process.env.PACKLINK_API_URL || "https://api.packlink.com/v1/"}shipments/${encodeURIComponent(o.packlinkRef)}/labels`, {
      headers: { Authorization: packlinkKey() },
      cache: "no-store",
    });
    const labels = r.ok ? ((await r.json()) as string[]) : [];
    if (labels[0]) return NextResponse.redirect(labels[0]);
  } catch (e) {
    console.error("[packlink] étiquette", e);
  }
  return NextResponse.redirect(`${back}&erreur=${encodeURIComponent("Bordereau en cours de création chez le transporteur, réessaie dans quelques minutes.")}`);
}
