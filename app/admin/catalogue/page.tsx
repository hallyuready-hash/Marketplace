import { asc, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { albums, groups, members } from "@/lib/schema";
import { adminAddAlbum, adminAddGroup, adminSetComeback } from "@/app/actions";
import { AdminTitle, Card } from "@/components/AdminUI";
import Flash from "@/components/Flash";

export const metadata = { title: "Catalogue et comebacks" };
type SP = Promise<Record<string, string | undefined>>;

export default async function AdminCatalogue({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const gs = await db
    .select({
      g: groups,
      members: sql<number>`(select count(*) from ${members} m where m.group_id = ${groups.id})`.mapWith(Number),
      albums: sql<number>`(select count(*) from ${albums} a where a.group_id = ${groups.id})`.mapWith(Number),
    })
    .from(groups)
    .orderBy(asc(groups.name));

  return (
    <div className="space-y-8">
      <AdminTitle title="Catalogue et comebacks" sub="Les groupes, membres et albums proposés dans les formulaires et les filtres" />
      <Flash erreur={sp.erreur} ok={sp.ok} />

      <Card>
        <h2 className="text-[17px] font-bold">Comebacks</h2>
        <p className="mb-4 text-[13px] text-stone">Le groupe passe en tête, avec un anneau rouge, et occupe la bannière d&apos;accueil si aucun titre personnalisé n&apos;est défini.</p>
        <ul className="divide-y divide-line">
          {gs.map(({ g, members: m, albums: a }) => {
            const on = g.comebackUntil && new Date(g.comebackUntil) > new Date();
            return (
              <li key={g.id} className="py-2.5">
                <form action={adminSetComeback} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="groupId" value={g.id} />
                  <span className="grid h-9 w-9 place-items-center rounded-full font-hangul text-[11px]" style={{ background: g.color, color: g.textColor }}>
                    {(g.hangul ?? g.name).slice(0, 2)}
                  </span>
                  <span className="w-40 truncate font-semibold">{g.name}<span className="block text-[11px] font-normal text-stone">{m} membres · {a} albums</span></span>
                  <input name="label" defaultValue={g.comebackLabel ?? ""} placeholder="Nom de l'album" className="field w-48 py-2 text-[14px]" />
                  <select name="days" defaultValue={on ? "14" : "0"} className="field w-32 py-2 text-[14px]" aria-label="Durée">
                    <option value="0">Pas de comeback</option>
                    <option value="7">7 jours</option>
                    <option value="14">14 jours</option>
                    <option value="30">30 jours</option>
                  </select>
                  <button className="btn-ink px-4 py-2 text-[13px]">OK</button>
                  {on && <span className="rounded-[4px] bg-seal px-1.5 py-0.5 text-[12px] font-bold text-white">En cours</span>}
                </form>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="text-[17px] font-bold">Ajouter un album</h2>
          <form action={adminAddAlbum} className="mt-3 space-y-2">
            <select name="groupId" required className="field" aria-label="Groupe">
              <option value="">Groupe…</option>
              {gs.map(({ g }) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
            <input name="title" required placeholder="Titre de l'album ou de l'ère" className="field" />
            <input name="year" inputMode="numeric" placeholder="Année" className="field" />
            <button className="btn w-full">Ajouter</button>
          </form>
        </Card>
        <Card>
          <h2 className="text-[17px] font-bold">Ajouter un groupe</h2>
          <form action={adminAddGroup} className="mt-3 space-y-2">
            <input name="name" required placeholder="Nom (ex. BOYNEXTDOOR)" className="field" />
            <input name="hangul" placeholder="Nom en hangeul" className="field" />
            <div className="flex gap-2">
              <input name="color" placeholder="Couleur de fond #RRGGBB" className="field" />
              <input name="textColor" placeholder="Couleur du texte #RRGGBB" className="field" />
            </div>
            <textarea name="members" rows={2} placeholder="Membres, séparés par des virgules" className="field" />
            <button className="btn w-full">Ajouter</button>
          </form>
        </Card>
      </div>
    </div>
  );
}
