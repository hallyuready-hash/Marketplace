import { NextResponse } from "next/server";
import { currentUser, isAdmin } from "@/lib/auth";
import { MR_TEST, mrCreateLabel, mrCredentials, mrSearchRelays } from "@/lib/mondialrelay";

export const dynamic = "force-dynamic";

/**
 * Diagnostic Mondial Relay : recherche de relais + création d'une étiquette de test.
 * Accès : admin connecté, ou ?key=CRON_SECRET. ?mode=test force les identifiants de test publics (BDTEST13).
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const keyOk = !!process.env.CRON_SECRET && sp.get("key") === process.env.CRON_SECRET;
  if (!keyOk && !isAdmin(await currentUser())) return NextResponse.json({ error: "non autorisé" }, { status: 403 });
  const creds = sp.get("mode") === "test" || !mrCredentials() ? MR_TEST : mrCredentials()!;
  const out: Record<string, unknown> = { enseigne: creds.enseigne, mode: creds === MR_TEST ? "identifiants de test publics" : "identifiants réels" };
  try {
    const relays = await mrSearchRelays(sp.get("cp") || "75011", { creds, limit: 3 });
    out.relais = relays;
    // Étiquette de test uniquement avec les identifiants de test (jamais facturée)
    if (sp.get("etiquette") === "1" && creds === MR_TEST && relays[0]) {
      const label = await mrCreateLabel({
        creds,
        orderRef: "HRTEST",
        from: { name: "Hallyu Ready Test", street: "10 rue de la Paix", zip: "75002", city: "Paris", phone: "0612345678" },
        to: { name: "Client Test", street: relays[0].address || "1 rue Test", zip: relays[0].zip, city: relays[0].city, phone: "0698765432" },
        relayId: relays[0].id,
        weightGrams: 250,
        valueCents: 1500,
      });
      out.etiquette = label;
    }
    out.ok = true;
  } catch (e) {
    out.ok = false;
    out.erreur = (e as Error).message;
  }
  return NextResponse.json(out);
}
