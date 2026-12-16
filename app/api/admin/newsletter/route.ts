import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { currentUser, isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Export CSV des membres qui ont accepté la newsletter (avec la date du consentement) */
export async function GET() {
  const u = await currentUser();
  if (!isAdmin(u)) return NextResponse.json({ error: "non autorisé" }, { status: 403 });
  const rows = await db
    .select({ email: users.email, pseudo: users.pseudo, at: users.newsletterAt })
    .from(users)
    .where(eq(users.newsletter, true))
    .orderBy(asc(users.newsletterAt));
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = ["email;pseudo;consentement", ...rows.map((r) => [esc(r.email), esc(r.pseudo), r.at ? r.at.toISOString() : ""].join(";"))].join("\n");
  return new NextResponse("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="newsletter-hallyu-ready-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
