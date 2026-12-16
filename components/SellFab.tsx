"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Bouton « + Vendre » flottant sur mobile, toujours à portée de pouce */
export default function SellFab() {
  const path = usePathname();
  if (["/vendre", "/admin", "/connexion", "/inscription", "/acheter", "/commande/", "/messages/"].some((p) => path?.startsWith(p))) return null;
  return (
    <Link
      href="/vendre"
      className="fixed bottom-5 left-1/2 z-50 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-seal px-6 py-3.5 text-[16px] font-bold text-white shadow-[0_10px_30px_-8px_rgba(227,0,27,.7)] sm:hidden"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      <span className="text-[22px] leading-none">+</span> Vendre
    </Link>
  );
}
