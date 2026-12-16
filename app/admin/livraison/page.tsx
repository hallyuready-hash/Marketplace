import { adminSaveShipping } from "@/app/actions";
import { getShippingConfig, packlinkKey } from "@/lib/commerce";
import { PARCELS, METHOD_LABEL, type ShipMethod } from "@/lib/shipping-core";
import { AdminTitle, Card } from "@/components/AdminUI";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata = { title: "Livraison" };
type SP = Promise<Record<string, string | undefined>>;

const eur = (c: number) => (c / 100).toFixed(2).replace(".", ",");

export default async function AdminShipping({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cfg = await getShippingConfig();
  const hasKey = !!packlinkKey();
  const mr = process.env.NEXT_PUBLIC_MONDIAL_RELAY_BRAND;

  return (
    <div className="space-y-6">
      <AdminTitle title="Livraison" sub="Modes proposés à l'acheteur, tarifs et transporteurs" />
      <Flash ok={sp.ok ? "1" : undefined} erreur={sp.erreur} />

      <form action={adminSaveShipping} className="space-y-6">
        <Card>
          <h2 className="font-bold">Source des tarifs</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <Choice name="provider" value="grille" checked={cfg.provider === "grille"} title="Grille fixe" text="Tes tarifs ci-dessous. Le vendeur expédie lui-même et reçoit les frais de port avec sa vente." />
            <Choice
              name="provider"
              value="packlink"
              checked={cfg.provider === "packlink"}
              title="Packlink PRO (tarifs en direct)"
              text={
                hasKey
                  ? "Clé API détectée. Prix réels Mondial Relay, Colissimo… + ta marge. Un brouillon d'envoi est créé dans Packlink PRO à chaque vente."
                  : "Ajoute PACKLINK_API_KEY dans Vercel pour activer. En attendant, la grille fixe est utilisée."
              }
              warn={!hasKey}
            />
          </div>
        </Card>

        <Card>
          <h2 className="font-bold">Modes de livraison proposés</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {(Object.keys(METHOD_LABEL) as ShipMethod[]).map((m) => (
              <label key={m} className="flex items-center justify-between rounded-[10px] border border-line px-4 py-3 font-semibold">
                {METHOD_LABEL[m]}
                <input type="checkbox" name={`m.${m}`} value="1" defaultChecked={cfg.methods[m]} className="h-5 w-5 accent-ink" />
              </label>
            ))}
          </div>
          <p className="mt-2 text-[12px] text-stone">La remise en main propre n&apos;est proposée que si le vendeur a indiqué sa ville sur l&apos;annonce.</p>
        </Card>

        <Card>
          <h2 className="font-bold">Grille tarifaire (TTC, payée par l&apos;acheteur)</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[13px] font-semibold">Transporteur point relais</span>
              <input name="relayCarrier" defaultValue={cfg.relayCarrier} className="field mt-1" />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Transporteur domicile</span>
              <input name="homeCarrier" defaultValue={cfg.homeCarrier} className="field mt-1" />
            </label>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-[14px]">
              <thead className="text-left text-[12px] text-stone">
                <tr>
                  <th className="py-2 font-semibold">Format</th>
                  <th className="py-2 font-semibold">Point relais (€)</th>
                  <th className="py-2 font-semibold">Domicile (€)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {PARCELS.map((p) => (
                  <tr key={p.v}>
                    <td className="py-2 pr-3">
                      <span className="font-bold">{p.label}</span>
                      <span className="block text-[12px] text-stone">{p.hint}</span>
                    </td>
                    <td className="py-2 pr-3"><input name={`grid.relais.${p.v}`} defaultValue={eur(cfg.grid.relais[p.v])} inputMode="decimal" className="field w-28 py-2" /></td>
                    <td className="py-2"><input name={`grid.domicile.${p.v}`} defaultValue={eur(cfg.grid.domicile[p.v])} inputMode="decimal" className="field w-28 py-2" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <h2 className="font-bold">Marge sur les tarifs Packlink</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-[13px] font-semibold">Marge (%)</span>
              <input name="marginPct" defaultValue={String(cfg.marginPct).replace(".", ",")} inputMode="decimal" className="field mt-1" />
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Marge fixe (€)</span>
              <input name="marginCents" defaultValue={eur(cfg.marginCents)} inputMode="decimal" className="field mt-1" />
            </label>
            <label className="flex items-center gap-2 self-end pb-3 text-[14px] font-semibold">
              <input type="checkbox" name="roundUp" value="1" defaultChecked={cfg.roundUp} className="h-5 w-5 accent-ink" />
              Arrondir aux 10 centimes
            </label>
          </div>
        </Card>

        <Card>
          <h2 className="font-bold">Mondial Relay</h2>
          <p className="mt-1 text-[14px]">
            Le choix du point relais utilise le widget officiel Mondial Relay.{" "}
            {mr ? (
              <>Code enseigne configuré : <strong>{mr}</strong>.</>
            ) : (
              <>Code enseigne de test utilisé. Ajoute <code className="rounded bg-muted px-1">NEXT_PUBLIC_MONDIAL_RELAY_BRAND</code> dans Vercel avec ton code client Mondial Relay.</>
            )}
          </p>
        </Card>

        <button className="btn">Enregistrer</button>
      </form>
    </div>
  );
}

function Choice({ name, value, checked, title, text, warn }: { name: string; value: string; checked: boolean; title: string; text: string; warn?: boolean }) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-[12px] border border-line p-4 has-[:checked]:border-ink has-[:checked]:ring-1 has-[:checked]:ring-ink">
      <input type="radio" name={name} value={value} defaultChecked={checked} className="mt-1 accent-ink" />
      <span>
        <span className="block font-bold">{title}</span>
        <span className={`text-[13px] ${warn ? "text-alert" : "text-stone"}`}>{text}</span>
      </span>
    </label>
  );
}
