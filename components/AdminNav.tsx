"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  ["/admin", "Tableau de bord"],
  ["/admin/annonces", "Annonces"],
  ["/admin/signalements", "Signalements"],
  ["/admin/commandes", "Commandes"],
  ["/admin/protect", "Hallyu Ready Protect"],
  ["/admin/livraison", "Livraison"],
  ["/admin/utilisateurs", "Utilisateurs"],
  ["/admin/recherches", "Recherches"],
  ["/admin/catalogue", "Catalogue et comebacks"],
  ["/admin/apparence", "Apparence du site"],
];

export default function AdminNav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 lg:flex-col lg:overflow-visible">
      {ITEMS.map(([href, label]) => {
        const active = href === "/admin" ? path === "/admin" : path?.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`shrink-0 rounded-[8px] px-3 py-2 text-[14px] font-semibold ${active ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
