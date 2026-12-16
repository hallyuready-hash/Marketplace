"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toggleFavorite } from "@/app/actions";

/** Cœur « favori » : bascule instantanée, enregistrée en arrière-plan */
export default function FavButton({
  listingId,
  initial,
  loggedIn,
  variant = "card",
  count,
}: {
  listingId: number;
  initial: boolean;
  loggedIn: boolean;
  variant?: "card" | "big";
  count?: number;
}) {
  const [on, setOn] = useState(initial);
  const [, start] = useTransition();
  const path = usePathname();
  const router = useRouter();
  const n = (count ?? 0) + (on && !initial ? 1 : !on && initial ? -1 : 0);

  function click(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!loggedIn) {
      router.push(`/connexion?suite=${encodeURIComponent(path ?? "/")}`);
      return;
    }
    setOn((v) => !v);
    const fd = new FormData();
    fd.set("listingId", String(listingId));
    fd.set("retour", path ?? "/");
    start(() => toggleFavorite(fd));
  }

  const heart = (
    <svg width={variant === "big" ? 20 : 18} height={variant === "big" ? 20 : 18} viewBox="0 0 24 24" fill={on ? "#E3001B" : "none"} stroke={on ? "#E3001B" : "currentColor"} strokeWidth="2" aria-hidden>
      <path d="M12 21s-7-4.4-9.3-9C1.2 8.6 3.4 5 7 5c2 0 3.5 1.2 5 3 1.5-1.8 3-3 5-3 3.6 0 5.8 3.6 4.3 7-2.3 4.6-9.3 9-9.3 9z" />
    </svg>
  );

  if (variant === "big")
    return (
      <button type="button" onClick={click} aria-pressed={on} className="inline-flex items-center gap-2 rounded-[10px] border border-line px-4 py-2.5 text-[14px] font-bold hover:border-ink">
        {heart} {on ? "Dans mes favoris" : "Ajouter aux favoris"}
        {n > 0 && <span className="text-stone">· {n}</span>}
      </button>
    );
  return (
    <button
      type="button"
      onClick={click}
      aria-pressed={on}
      aria-label={on ? "Retirer des favoris" : "Ajouter aux favoris"}
      className="absolute right-2 top-2 z-[4] grid h-8 w-8 place-items-center rounded-full bg-white/95 text-ink shadow-sm hover:scale-105"
    >
      {heart}
    </button>
  );
}
