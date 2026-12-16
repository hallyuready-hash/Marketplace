import Link from "next/link";
import type { Metadata } from "next";
import { listRequests } from "@/lib/queries";
import { UNIVERSES } from "@/lib/constants";
import { requireUser } from "@/lib/auth";
import RequestCard from "@/components/RequestCard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Je cherche : les recherches des fans (WTB)",
  description: "Les fans publient la photocard, l'album ou le merch qu'ils cherchent. Tu l'as ? Propose ton annonce.",
};
type SP = Promise<Record<string, string | undefined>>;

export default async function RequestsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const me = sp.moi ? await requireUser("/je-cherche?moi=1") : null;
  const rows = me
    ? await listRequests({ userId: me.id, status: "all" })
    : await listRequests({ univers: sp.univers, groupe: sp.groupe });

  return (
    <div>
      <section className="-mx-4 mb-8 bg-ink px-5 py-10 text-white sm:mx-0 sm:rounded-[16px] sm:px-10">
        <p className="text-[13px] font-semibold text-white/60">Recherche inversée · WTB</p>
        <h1 className="mt-2 text-[34px] font-extrabold leading-[1] tracking-[-0.05em] sm:text-[48px]">Dis ce que tu cherches.<br />Les vendeurs viennent à toi.</h1>
        <p className="mt-3 max-w-lg text-[15px] text-white/75">
          Publie la carte qui te manque avec ton budget. Les fans qui l&apos;ont te proposent leur annonce, tu choisis la meilleure offre.
        </p>
        <Link href="/je-cherche/nouvelle" className="mt-6 inline-flex rounded-[10px] bg-seal px-5 py-3 text-[15px] font-bold text-white">
          Publier ma recherche
        </Link>
      </section>

      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-[21px] font-bold tracking-[-0.03em]">{me ? "Mes recherches" : "Ils cherchent"}</h2>
          <p className="text-[13px] text-stone">Tu as l&apos;article ? Ouvre la recherche et propose ton annonce.</p>
        </div>
      </div>

      <div className="scroll-row -mx-4 mb-4 gap-2 px-4">
        <Chip href="/je-cherche" active={!sp.univers}>Tout</Chip>
        {UNIVERSES.map((u) => (
          <Chip key={u.slug} href={`/je-cherche?univers=${u.slug}`} active={sp.univers === u.slug}>{u.short}</Chip>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-[12px] bg-muted px-4 py-10 text-center">
          <p className="font-bold">Aucune recherche ici pour l&apos;instant</p>
          <Link href="/je-cherche/nouvelle" className="btn mt-4">Publier la première</Link>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <RequestCard key={r.id} r={r} />
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={`shrink-0 rounded-full border px-4 py-2 text-[14px] font-semibold ${active ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>
      {children}
    </Link>
  );
}
