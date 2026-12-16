import Link from "next/link";
import type { Metadata } from "next";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { albums, collection, follows, groups, members } from "@/lib/schema";
import { getCatalog } from "@/lib/queries";
import { addToCollection, removeFromCollection } from "@/app/actions";
import CatalogPicker from "@/components/CatalogPicker";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mon binder" };
type SP = Promise<Record<string, string | undefined>>;

export default async function BinderPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/binder");
  const sp = await searchParams;

  const [owned, followed, catalog] = await Promise.all([
    db.select().from(collection).where(eq(collection.userId, user.id)),
    db.select({ groupId: follows.groupId }).from(follows).where(eq(follows.userId, user.id)),
    getCatalog(),
  ]);
  const groupIds = Array.from(new Set([...owned.map((o) => o.groupId), ...followed.map((f) => f.groupId)]));
  const gs = groupIds.length
    ? await db.select().from(groups).where(inArray(groups.id, groupIds)).orderBy(asc(groups.name))
    : [];
  const current = gs.find((g) => String(g.id) === sp.groupe) ?? gs[0];

  let ms: (typeof members.$inferSelect)[] = [];
  let as: (typeof albums.$inferSelect)[] = [];
  if (current) {
    [ms, as] = await Promise.all([
      db.select().from(members).where(eq(members.groupId, current.id)).orderBy(asc(members.sort)),
      db.select().from(albums).where(eq(albums.groupId, current.id)).orderBy(desc(albums.year), asc(albums.sort)),
    ]);
  }
  const mine = current ? owned.filter((o) => o.groupId === current.id) : [];
  const has = (albumId: number, memberId: number) =>
    mine.find((o) => o.albumId === albumId && o.memberId === memberId);

  const totalSlots = as.length * ms.length;
  const filled = as.reduce((acc, a) => acc + ms.filter((m) => has(a.id, m.id)).length, 0);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="stamp text-[26px]">Mon binder</h1>
        <p className="mt-1 text-sm text-stone">
          Tes achats et échanges s&apos;ajoutent tout seuls. Chaque case vide est une carte à trouver.
        </p>
      </header>
      <Flash erreur={sp.erreur} ok={sp.ok} />

      {gs.length > 0 && (
        <nav className="scroll-row -mx-4 gap-2 px-4">
          {gs.map((g) => (
            <Link
              key={g.id}
              href={`/binder?groupe=${g.id}`}
              className={`shrink-0 border border-line px-3 py-1.5 text-sm font-bold ${current?.id === g.id ? "shadow-plate" : "opacity-70"}`}
              style={{ background: g.color, color: g.textColor }}
            >
              {g.name}
            </Link>
          ))}
        </nav>
      )}

      {current ? (
        <>
          <div className="panel flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-bold text-stone">Complétion {current.name}</p>
              <p className="stamp text-[22px]">
                {filled}/{totalSlots || "—"}
              </p>
            </div>
            <div className="h-4 w-1/2 border border-line bg-muted">
              <div className="h-full bg-seal" style={{ width: `${totalSlots ? Math.round((filled / totalSlots) * 100) : 0}%` }} />
            </div>
          </div>

          {as.map((a) => {
            const n = ms.filter((m) => has(a.id, m.id)).length;
            return (
              <section key={a.id} className="rounded-[10px] border border-line bg-card p-3 shadow-plate">
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 className="stamp text-[17px]">{a.title}</h2>
                  <span className="text-xs">{n}/{ms.length}</span>
                </div>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-9">
                  {ms.map((m) => {
                    const o = has(a.id, m.id);
                    return o ? (
                      <div key={m.id} className="relative">
                        <div className="holo flex aspect-pc flex-col justify-end rounded-md p-1.5" style={{ background: current.color, color: current.textColor }}>
                          <span className="stamp text-[13px] leading-none">{m.name}</span>
                          <span className="text-[10px] font-bold opacity-80">{o.source}</span>
                        </div>
                        <form action={removeFromCollection} className="absolute right-0.5 top-0.5">
                          <input type="hidden" name="id" value={o.id} />
                          <button aria-label="Retirer du binder" className="bg-surface/70 px-1 text-[10px] text-white">✕</button>
                        </form>
                      </div>
                    ) : (
                      <Link
                        key={m.id}
                        href={`/groupe/${current.slug}?membre=${m.id}&album=${a.id}&sous=Photocards&univers=kpop`}
                        className="flex aspect-pc flex-col items-center justify-center rounded-md border-2 border-dashed border-line text-center text-stone hover:border-seal hover:text-seal"
                      >
                        <span className="text-[11px] font-bold leading-tight">{m.name}</span>
                        <span className="mt-1 text-[10px] font-bold">Trouver</span>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
          {as.length === 0 && <p className="text-sm text-stone">Aucun album référencé pour ce groupe pour l&apos;instant.</p>}
        </>
      ) : (
        <p className="border-2 border-dashed border-line px-4 py-8 text-center text-sm">
          Ton binder est vide. Suis un groupe ou ajoute une carte que tu possèdes déjà.
        </p>
      )}

      <section className="panel max-w-xl p-4">
        <h2 className="stamp text-[17px]">J&apos;ai déjà cette carte</h2>
        <form action={addToCollection} className="mt-3 space-y-3">
          <CatalogPicker groups={catalog.groups} members={catalog.members} albums={catalog.albums} required defaults={{ groupId: current?.id }} />
          <button className="btn w-full">Glisser dans mon binder</button>
        </form>
      </section>
    </div>
  );
}
