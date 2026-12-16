"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS: [string, string][] = [
  ["/compte", "Vue d'ensemble"],
  ["/compte/boutique", "Ma boutique"],
  ["/messages", "Messages"],
  ["/favoris", "Favoris"],
  ["/compte/wallet", "Wallet"],
  ["/compte/annonces", "Mes annonces"],
  ["/compte/offres", "Offres"],
  ["/commandes?vue=ventes", "Mes ventes"],
  ["/commandes", "Mes achats"],
  ["/echanges", "Échanges"],
  ["/je-cherche?moi=1", "Mes recherches"],
  ["/compte/paiements", "Paiements et vérification"],
  ["/compte/profil", "Profil"],
];

export default function AccountNav({ alert }: { alert?: boolean }) {
  const path = usePathname();
  return (
    <nav className="scroll-row -mx-4 gap-1 px-4 lg:mx-0 lg:flex-col lg:px-0">
      {ITEMS.map(([href, label]) => {
        const base = href.split("?")[0];
        const active = base === "/compte" ? path === "/compte" : path === base && base.startsWith("/compte");
        return (
          <Link
            key={href}
            href={href}
            className={`flex shrink-0 items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-[14px] font-semibold ${active ? "bg-ink text-white" : "hover:bg-muted"}`}
          >
            {label}
            {alert && base === "/compte/paiements" && <span className="h-2 w-2 rounded-full bg-seal" aria-label="Action requise" />}
          </Link>
        );
      })}
    </nav>
  );
}
