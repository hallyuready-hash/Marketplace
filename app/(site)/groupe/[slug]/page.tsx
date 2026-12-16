import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { albums, follows, groups, members } from "@/lib/schema";
import { searchListings } from "@/lib/queries";
import { currentUser } from "@/lib/auth";
import { toggleFollow } from "@/app/actions";
import Grid from "@/components/Grid";
import Filters from "@/components/Filters";

export const dynamic = "force-dynamic";

type P = Promise<{ slug: string }>;
type SP = Promise<Record<string, string | undefined>>;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const { slug } = await params;
  const g = await db.query.groups.findFirst({ where: eq(groups.slug, slug) });
  if (!g) return {};
  return {
    title: `Photocards et merch ${g.name} d'occasion`,
    alternates: { canonical: `/groupe/${g.slug}` },
    description: `Achète, vends et échange les photocards, albums et lightsticks ${g.name}, membre par membre.`,
  };
}

export default async function GroupPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const { slug } = await params;
  const sp = await searchParams;
  const g = await db.query.groups.findFirst({ where: eq(groups.slug, slug) });
  if (!g) notFound();
  const [ms, as, user] = await Promise.all([
    db.select().from(members).where(eq(members.groupId, g.id)).orderBy(asc(members.sort)),
    db.select().from(albums).where(eq(albums.groupId, g.id)).orderBy(desc(albums.year), asc(albums.sort)),
    currentUser(),
  ]);
  const following = user
    ? (await db.select().from(follows).where(and(eq(follows.userId, user.id), eq(follows.groupId, g.id)))).length > 0
    : false;
  const items = await searchListings({ ...sp, groupe: slug, univers: sp.univers, sous: sp.sous });
  const onComeback = g.comebackUntil && new Date(g.comebackUntil) > new Date();

  const link = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged = { ...sp, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    const s = q.toString();
    return `/groupe/${slug}${s ? `?${s}` : ""}`;
  };

  return (
    <div>
      <section className="mb-6 flex items-center gap-4 border-b border-line pb-6">
        <span className={`shrink-0 rounded-full p-[3px] ${onComeback ? "bg-seal" : "bg-line"}`}>
          <span className="block rounded-full bg-white p-[3px]">
            <span className="grid h-20 w-20 place-items-center rounded-full font-hangul text-[22px]" style={{ background: g.color, color: g.textColor }}>
              {(g.hangul ?? g.name).slice(0, 2)}
            </span>
          </span>
        </span>
        <div className="min-w-0 flex-1">
          {onComeback && (
            <p className="text-[13px] font-bold text-seal">Comeback{g.comebackLabel ? ` · ${g.comebackLabel}` : ""}</p>
          )}
          <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.04em]">{g.name}</h1>
          <p className="text-[13px] text-stone">
            {g.hangul} · {ms.length} membres · {as.length} albums
          </p>
          <form action={toggleFollow} className="mt-3">
            <input type="hidden" name="groupId" value={g.id} />
            <input type="hidden" name="slug" value={g.slug} />
            <button className={following ? "btn-ghost px-4 py-2 text-[14px]" : "btn px-4 py-2 text-[14px]"}>
              {following ? "Suivi ✓" : "Suivre"}
            </button>
          </form>
        </div>
      </section>

      {/* Onglets membres */}
      <nav className="scroll-row -mx-4 mb-3 gap-2 px-4" aria-label="Membres">
        <Tab href={link({ membre: undefined })} active={!sp.membre}>Tous</Tab>
        {ms.map((m) => (
          <Tab key={m.id} href={link({ membre: String(m.id) })} active={sp.membre === String(m.id)}>
            {m.name}
          </Tab>
        ))}
      </nav>

      {/* Albums / ères */}
      {as.length > 0 && (
        <nav className="scroll-row -mx-4 mb-5 gap-2 px-4" aria-label="Albums">
          <Chip href={link({ album: undefined })} active={!sp.album}>Toutes les ères</Chip>
          {as.map((a) => (
            <Chip key={a.id} href={link({ album: String(a.id) })} active={sp.album === String(a.id)}>
              {a.title}
            </Chip>
          ))}
        </nav>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {["Photocards", "Albums", "Lightsticks", "Merch officiel"].map((s) => (
          <Chip key={s} href={link({ sous: sp.sous === s ? undefined : s, univers: "kpop" })} active={sp.sous === s}>
            {s}
          </Chip>
        ))}
      </div>

      <Filters
        action={`/groupe/${slug}`}
        params={sp}
        hidden={{ membre: sp.membre, album: sp.album, sous: sp.sous, univers: sp.univers }}
      />
      <Grid items={items} empty="Rien pour ce filtre. Ajoute-le à ta wishlist pour être prévenu·e." />

      <div className="mt-8 text-center">
        <Link href="/wishlist" className="btn-ghost">Ajouter une carte de {g.name} à ma wishlist</Link>
      </div>
    </div>
  );
}

function Tab({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold ${
        active ? "bg-ink text-hanji" : "border border-line bg-card text-ink/85"
      }`}
    >
      {children}
    </Link>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`shrink-0 rounded-full border px-3 py-1 text-[13px] font-semibold ${
        active ? "border-ink text-ink" : "border-line text-stone"
      }`}
    >
      {children}
    </Link>
  );
}
