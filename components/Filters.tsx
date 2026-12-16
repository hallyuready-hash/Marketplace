import { CONDITIONS, VERSIONS } from "@/lib/constants";

/** Barre de filtres en GET : fonctionne sans JavaScript */
export default function Filters({
  action,
  params,
  hidden = {},
}: {
  action: string;
  params: Record<string, string | undefined>;
  hidden?: Record<string, string | undefined>;
}) {
  return (
    <form action={action} className="panel mb-6 grid grid-cols-2 gap-2 p-3 sm:grid-cols-5">
      {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <select name="version" defaultValue={params.version ?? ""} className="field py-2 text-sm" aria-label="Version">
        <option value="">Toutes versions</option>
        {VERSIONS.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <select name="etat" defaultValue={params.etat ?? ""} className="field py-2 text-sm" aria-label="État">
        <option value="">Tous états</option>
        {CONDITIONS.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <select name="mode" defaultValue={params.mode ?? ""} className="field py-2 text-sm" aria-label="Vente ou échange">
        <option value="">Vente & échange</option>
        <option value="vente">À vendre</option>
        <option value="echange">À échanger</option>
      </select>
      <select name="officiel" defaultValue={params.officiel ?? ""} className="field py-2 text-sm" aria-label="Officiel">
        <option value="">Officiel ou non</option>
        <option value="1">Officiel</option>
        <option value="0">Non officiel</option>
      </select>
      <div className="col-span-2 flex gap-2 sm:col-span-1">
        <select name="tri" defaultValue={params.tri ?? ""} className="field py-2 text-sm" aria-label="Tri">
          <option value="">Récents</option>
          <option value="prix_asc">Prix ↑</option>
          <option value="prix_desc">Prix ↓</option>
        </select>
        <button className="btn-ink px-3 py-2">OK</button>
      </div>
    </form>
  );
}
