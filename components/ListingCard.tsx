/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { CardListing } from "@/lib/queries";
import { euros } from "@/lib/format";
import { cityBySlug } from "@/lib/constants";
import FavButton from "./FavButton";

export default function ListingCard({ l, fav = false, loggedIn = false }: { l: CardListing; fav?: boolean; loggedIn?: boolean }) {
  const isPC = l.subcategory === "Photocards";
  const img = l.images?.[0];
  const isNew = Date.now() - new Date(l.createdAt).getTime() < 48 * 3600 * 1000;
  const city = l.city ? cityBySlug(l.city)?.name : null;
  return (
    <div className="relative">
    <FavButton listingId={l.id} initial={fav} loggedIn={loggedIn} />
    <Link href={`/annonce/${l.id}`} className="group block">
      <div className={`relative ${isPC ? "toploader" : "overflow-hidden rounded-[8px] bg-muted"}`}>
        <div className={`holo ${isPC ? "aspect-pc" : "aspect-square"} w-full`} style={{ background: l.groupColor ?? "#2A2A2E" }}>
          {img ? (
            <img src={img} alt={l.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
          ) : (
            <Placeholder l={l} />
          )}
        </div>
        <span className="absolute left-2 top-2 flex flex-col items-start gap-1">
          {isNew && <span className="rounded-[4px] bg-seal px-1.5 py-0.5 text-[10px] font-bold text-white">Nouveau</span>}
          {l.mode !== "vente" && (
            <span className="rounded-[4px] bg-white/95 px-1.5 py-0.5 text-[11px] font-bold text-jade">
              {l.mode === "echange" ? "Échange" : "Vente · échange"}
            </span>
          )}
        </span>
      </div>
      <div className="mt-2">
        <p className="flex items-center gap-1 text-[13px] font-bold">
          {l.groupName && <span className="truncate">{l.groupName}</span>}
          {l.official && <span className="stamp-badge" title="Officiel">정품</span>}
        </p>
        <p className="line-clamp-1 text-[13px] text-ink/80">{l.title}</p>
        <p className="mt-1 text-[15px] font-bold">
          {l.priceCents != null ? euros(l.priceCents) : <span className="text-jade">À échanger</span>}
        </p>
        <p className="truncate text-[11px] text-stone">{[l.version, l.condition, city].filter(Boolean).join(" · ")}</p>
      </div>
    </Link>
    </div>
  );
}

function Placeholder({ l }: { l: CardListing }) {
  return (
    <div className="flex h-full w-full flex-col justify-end p-2.5" style={{ color: l.groupText ?? "#fff" }}>
      <span className="break-words text-[19px] font-extrabold leading-none tracking-tight">
        {l.subcategory === "Photocards" ? l.memberName ?? l.groupName : l.subcategory}
      </span>
      <span className="mt-1 line-clamp-1 text-[10px] font-semibold opacity-80">
        {l.subcategory === "Photocards" ? l.albumTitle ?? "Sans photo" : l.groupName ?? "Sans photo"}
      </span>
    </div>
  );
}
