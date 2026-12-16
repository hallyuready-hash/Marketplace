import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { isAdmin, requireUser } from "@/lib/auth";
import AdminNav from "@/components/AdminNav";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin Hallyu Ready" }, robots: { index: false } };

/** Dashboard d'administration, séparé du site public */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/admin");
  if (!isAdmin(user)) redirect("/");
  return (
    <div className="min-h-screen bg-muted lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="bg-ink text-white lg:sticky lg:top-0 lg:h-screen">
        <div className="flex items-center justify-between px-5 py-4 lg:block lg:py-6">
          <Link href="/admin" className="flex items-center gap-2">
            <span className="dojang h-8 w-8 flex-col text-[11px]"><span>한</span><span>류</span></span>
            <span className="leading-tight">
              <span className="block text-[15px] font-extrabold tracking-[-0.03em]">hallyu ready</span>
              <span className="block text-[11px] text-white/50">Administration</span>
            </span>
          </Link>
          <Link href="/" className="text-[12px] text-white/60 hover:text-white lg:mt-4 lg:block">← Voir le site</Link>
        </div>
        <div className="pb-3 lg:pb-0">
          <AdminNav />
        </div>
        <p className="hidden px-6 pt-8 text-[12px] text-white/40 lg:block">Connecté : @{user.pseudo}</p>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-8 lg:py-10">{children}</main>
    </div>
  );
}
