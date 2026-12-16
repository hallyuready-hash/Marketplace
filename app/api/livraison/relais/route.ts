import { NextResponse } from "next/server";
import { getShippingConfig, packlinkDropoffs, packlinkReady } from "@/lib/commerce";

export const dynamic = "force-dynamic";

/** Points relais (Packlink PRO). Sans Packlink, le navigateur utilise le widget Mondial Relay. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const service = sp.get("service") ?? "";
  const cp = (sp.get("cp") ?? "").trim();
  if (!/^\d{5}$/.test(cp)) return NextResponse.json({ points: [], error: "Code postal invalide" }, { status: 400 });
  const cfg = await getShippingConfig();
  if (!packlinkReady(cfg) || !service) return NextResponse.json({ points: [], widget: true });
  try {
    return NextResponse.json({ points: await packlinkDropoffs(service, cp) });
  } catch (e) {
    console.error("[packlink] relais", e);
    return NextResponse.json({ points: [], widget: true, error: "Liste des relais indisponible" });
  }
}
