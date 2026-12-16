import { NextResponse } from "next/server";
import { autoReleaseDue } from "@/lib/escrow";

export const dynamic = "force-dynamic";

/** Cron Vercel quotidien : libère les fonds dont le délai de réclamation est écoulé */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  }
  const result = await autoReleaseDue();
  return NextResponse.json(result);
}
