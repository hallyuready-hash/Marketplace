import { count, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings } from "@/lib/schema";
import { adminSaveProtect } from "@/app/actions";
import { getProtectConfig } from "@/lib/commerce";
import { describeRule, protectCents } from "@/lib/protect-core";
import { UNIVERSES } from "@/lib/constants";
import { AdminTitle, Card } from "@/components/AdminUI";
import Flash from "@/components/Flash";
import Shield from "@/components/Shield";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hallyu Ready Protect" };
type SP = Promise<Record<string, string | undefined>>;

const eur = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

export default async function AdminProtect({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cfg = await getProtectConfig();
  const [[forced]] = await Promise.all([
    db.select({ n: count() }).from(listings).where(ne(listings.protect, "auto")),
  ]);
  const examples = [300, 800, 1500, 3000, 6000];

  return (
    <div className="space-y-6">
      <AdminTitle title="Hallyu Ready Protect" sub="Frais de protection payés par l'acheteur. Le vendeur ne paie jamais de commission.">
        <span className="flex items-center gap-2 rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-bold text-white">
          <Shield size={16} className="text-seal" /> {describeRule(cfg)}
        </span>
      </AdminTitle>
      <Flash ok={sp.ok ? "1" : undefined} erreur={sp.erreur} />

      <form action={adminSaveProtect} className="space-y-6">
        <Card>
          <label className="flex items-center justify-between gap-4">
            <span>
              <span className="block font-bold">Activer les frais Hallyu Ready Protect</span>
              <span className="text-[13px] text-stone">Désactivé : la protection reste incluse, mais elle est offerte sur toutes les annonces.</span>
            </span>
            <input type="checkbox" name="enabled" value="1" defaultChecked={cfg.enabled} className="h-5 w-5 accent-ink" />
          </label>
        </Card>

        <Card>
          <h2 className="font-bold">Taux par défaut</h2>
          <p className="text-[13px] text-stone">Frais = prix de l&apos;article × taux + part fixe, puis plancher et plafond.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <Num label="Taux (%)" name="ratePct" value={String(cfg.ratePct).replace(".", ",")} />
            <Num label="Part fixe (€)" name="fixed" value={eur(cfg.fixedCents)} />
            <Num label="Minimum (€)" name="min" value={eur(cfg.minCents)} placeholder="aucun" />
            <Num label="Maximum (€)" name="max" value={eur(cfg.maxCents)} placeholder="aucun" />
            <Num label="Offert sous (€)" name="freeUnder" value={eur(cfg.freeUnderCents)} placeholder="jamais" />
          </div>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[480px] text-[13px]">
              <thead className="text-stone">
                <tr>
                  <th className="py-1 text-left font-semibold">Prix de l&apos;article</th>
                  {examples.map((e) => <th key={e} className="py-1 text-right font-semibold">{eur(e)} €</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-1">Protect (règle par défaut)</td>
                  {examples.map((e) => {
                    const v = protectCents(cfg, { universe: "__", protect: "auto" }, e);
                    return <td key={e} className="py-1 text-right font-bold">{v ? `${eur(v)} €` : "Offert"}</td>;
                  })}
                </tr>
              </tbody>
            </table>
            <p className="mt-1 text-[12px] text-stone">Aperçu avec les valeurs enregistrées. Enregistre pour mettre à jour.</p>
          </div>
        </Card>

        <Card>
          <h2 className="font-bold">Par univers</h2>
          <p className="text-[13px] text-stone">Décoche un univers pour offrir la protection sur toutes ses annonces. Laisse un taux vide pour garder le taux par défaut.</p>
          <div className="mt-4 divide-y divide-line">
            {UNIVERSES.map((u) => {
              const r = cfg.universes[u.slug] ?? { on: true, ratePct: null, fixedCents: null };
              return (
                <div key={u.slug} className="grid grid-cols-[1fr_auto] items-center gap-3 py-3 sm:grid-cols-[1fr_120px_120px_90px]">
                  <span className="flex items-center gap-2 font-semibold">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: u.line }} />
                    {u.name}
                    <span className="text-[12px] font-normal text-stone">· {describeRule(cfg, u.slug)}</span>
                  </span>
                  <input name={`u.${u.slug}.rate`} defaultValue={r.ratePct == null ? "" : String(r.ratePct).replace(".", ",")} placeholder={`${cfg.ratePct} %`} aria-label={`Taux ${u.name}`} className="field hidden py-2 sm:block" />
                  <input name={`u.${u.slug}.fixed`} defaultValue={eur(r.fixedCents)} placeholder={`${eur(cfg.fixedCents)} €`} aria-label={`Part fixe ${u.name}`} className="field hidden py-2 sm:block" />
                  <label className="flex items-center justify-end gap-2 text-[13px] font-semibold">
                    Actif
                    <input type="checkbox" name={`u.${u.slug}.on`} value="1" defaultChecked={r.on} className="h-5 w-5 accent-ink" />
                  </label>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <h2 className="font-bold">Par annonce</h2>
          <p className="text-[14px]">
            Dans <Link href="/admin/annonces" className="font-semibold underline">Annonces</Link>, chaque annonce a un réglage Protect : <strong>Auto</strong> (règles ci-dessus), <strong>Toujours</strong> (même si l&apos;univers est désactivé) ou <strong>Offert</strong>.
          </p>
          <p className="mt-1 text-[13px] text-stone">{forced.n} annonce{forced.n > 1 ? "s ont" : " a"} un réglage particulier.</p>
        </Card>

        <button className="btn">Enregistrer</button>
      </form>
    </div>
  );
}

function Num({ label, name, value, placeholder }: { label: string; name: string; value: string; placeholder?: string }) {
  return (
    <label className="block">
      <span className="text-[13px] font-semibold">{label}</span>
      <input name={name} defaultValue={value} placeholder={placeholder} inputMode="decimal" className="field mt-1" />
    </label>
  );
}
