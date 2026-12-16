import Link from "next/link";
import type { GroupWithCount } from "@/lib/queries";

/** Groupes en pastilles rondes ; anneau rouge = comeback en cours (pas de logo officiel) */
export default function GroupRail({ groups }: { groups: GroupWithCount[] }) {
  return (
    <div className="scroll-row -mx-4 gap-4 px-4">
      {groups.map((g) => (
        <Link key={g.id} href={`/groupe/${g.slug}`} className="flex w-[72px] shrink-0 flex-col items-center gap-1.5 text-center">
          <span className={`rounded-full p-[2.5px] ${g.onComeback ? "bg-seal" : "bg-transparent"}`}>
            <span className="block rounded-full bg-white p-[2px]">
              <span
                className="grid h-[60px] w-[60px] place-items-center rounded-full font-hangul text-[15px] leading-none"
                style={{ background: g.color, color: g.textColor }}
              >
                {(g.hangul ?? g.name).slice(0, 2)}
              </span>
            </span>
          </span>
          <span className="w-full truncate text-[12px] font-semibold leading-tight">{g.name}</span>
          {g.onComeback ? (
            <span className="-mt-1 text-[10px] font-bold text-seal">Comeback</span>
          ) : g.count > 0 ? (
            <span className="-mt-1 text-[10px] text-stone">{g.count}</span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}
