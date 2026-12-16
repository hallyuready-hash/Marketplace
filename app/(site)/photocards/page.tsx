import Link from "next/link";
import type { Metadata } from "next";
import { getGroupsWithCounts, mostWanted, searchListings } from "@/lib/queries";
import GroupRail from "@/components/GroupRail";
import Grid from "@/components/Grid";
import Filters from "@/components/Filters";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Photocards K-pop d'occasion : acheter, vendre, échanger",
  description:
    "Toutes les photocards K-pop par groupe, membre, album et version. Paiement bloqué jusqu'à la réception.",
};

type SP = Promise<Record<string, string | undefined>>;

export default async function PhotocardsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [groups, wanted, cards] = await Promise.all([
    getGroupsWithCounts(),
    mostWanted(8),
    searchListings({ ...sp, univers: "kpop", sous: "Photocards" }),
  ]);
  const comeback = groups.filter((g) => g.onComeback);
  const comebackCards = comeback.length
    ? await searchListings({ univers: "kpop", sous: "Photocards", groupe: comeback[0].slug, limit: 10 })
    : [];

  return (
    <div className="space-y-10">
      <header>
        <p className="text-[12px] font-bold text-stone">K-pop · 포토카드</p>
        <h1 className="stamp text-[26px]">Photocards</h1>
      </header>

      <section>
        <GroupRail groups={groups} />
      </section>

      {comeback.length > 0 && (
        <section>
          <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="whitespace-nowrap border border-line bg-alert px-2 py-0.5 text-[12px] font-bold text-white">
              Comeback du moment
            </span>
            <h2 className="stamp w-full text-[22px]">{comeback[0].name}</h2>
            {comeback[0].comebackLabel && (
              <span className="text-xs text-stone">· {comeback[0].comebackLabel}</span>
            )}
          </div>
          <Grid items={comebackCards} empty="Pas encore de PC de ce comeback. Sois le premier à en proposer." />
        </section>
      )}

      {wanted.length > 0 && (
        <section>
          <h2 className="stamp mb-3 text-[19px]">Les plus recherchées</h2>
          <div className="scroll-row -mx-4 px-4">
            {wanted.map((w, i) => (
              <Link
                key={i}
                href={`/groupe/${w.groupSlug}?${new URLSearchParams({
                  ...(w.memberId ? { membre: String(w.memberId) } : {}),
                  ...(w.albumId ? { album: String(w.albumId) } : {}),
                })}`}
                className="toploader w-[110px] shrink-0"
              >
                <div
                  className="holo flex aspect-pc flex-col justify-between p-2"
                  style={{ background: w.color, color: w.textColor }}
                >
                  <span className="text-[11px] font-bold">{w.groupName}</span>
                  <span className="stamp text-xl">{w.memberName ?? w.groupName}</span>
                  <span className="text-[11px] font-bold">
                    {w.albumTitle ?? "Toutes ères"} · {w.wants}♥
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="stamp mb-3 text-[19px]">Nouvelles PC</h2>
        <Filters action="/photocards" params={sp} />
        <Grid items={cards} />
      </section>
    </div>
  );
}
