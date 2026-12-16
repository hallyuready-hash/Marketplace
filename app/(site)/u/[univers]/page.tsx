import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { universeBySlug } from "@/lib/constants";
import { searchListings } from "@/lib/queries";
import Grid from "@/components/Grid";
import Filters from "@/components/Filters";

export const dynamic = "force-dynamic";

type P = Promise<{ univers: string }>;
type SP = Promise<Record<string, string | undefined>>;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const u = universeBySlug((await params).univers);
  return u ? { title: `${u.name} d'occasion`, alternates: { canonical: `/u/${u.slug}` }, description: `${u.subcategories.join(", ")} : achat, vente et échange entre fans.` } : {};
}

export default async function UniversePage({ params, searchParams }: { params: P; searchParams: SP }) {
  const { univers } = await params;
  const sp = await searchParams;
  const u = universeBySlug(univers);
  if (!u) notFound();
  const items = await searchListings({ ...sp, univers });

  return (
    <div>
      <header className="mb-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-lg font-hangul text-[15px] text-white" style={{ background: u.line }}>{u.hangul.slice(0, 2)}</span>
          <p className="text-sm font-bold text-stone">{u.hangul}</p>
        </div>
        <h1 className="stamp mt-2 text-[26px]">{u.name}</h1>
        {u.note && <p className="mt-2 tag border-seal/30 text-seal">{u.note}</p>}
      </header>

      <nav className="scroll-row -mx-4 mb-4 gap-2 px-4">
        <Link
          href={`/u/${univers}`}
          className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold ${!sp.sous ? "bg-ink text-hanji" : "border border-line bg-card text-ink/85"}`}
        >
          Tout
        </Link>
        {u.subcategories.map((s) => (
          <Link
            key={s}
            href={s === "Photocards" ? "/photocards" : `/u/${univers}?sous=${encodeURIComponent(s)}`}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold ${sp.sous === s ? "bg-ink text-hanji" : "border border-line bg-card text-ink/85"}`}
          >
            {s}
          </Link>
        ))}
      </nav>

      <Filters action={`/u/${univers}`} params={sp} hidden={{ sous: sp.sous }} />
      <Grid items={items} />
    </div>
  );
}
