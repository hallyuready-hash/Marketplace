import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { logout, updateProfile } from "@/app/actions";
import { timeAgo } from "@/lib/format";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profil" };
type SP = Promise<Record<string, string | undefined>>;

export default async function ProfilePage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/compte/profil");
  const sp = await searchParams;
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-[28px] font-extrabold tracking-[-0.04em]">Profil</h1>
      <Flash erreur={sp.erreur} ok={sp.ok} />
      <section className="rounded-[12px] border border-line p-5">
        <dl className="grid gap-3 text-[14px] sm:grid-cols-2">
          <div><dt className="text-stone">Pseudo</dt><dd className="font-bold">@{user.pseudo}</dd></div>
          <div><dt className="text-stone">E-mail</dt><dd className="font-bold">{user.email}</dd></div>
          <div><dt className="text-stone">Membre</dt><dd className="font-bold">{timeAgo(user.createdAt)}</dd></div>
          <div><dt className="text-stone">Profil public</dt><dd><Link href={`/vendeur/${encodeURIComponent(user.pseudo)}`} className="font-bold underline">Voir ma boutique</Link></dd></div>
        </dl>
      </section>
      <section className="rounded-[12px] border border-line p-5">
        <h2 className="font-bold">Présentation</h2>
        <p className="text-[13px] text-stone">Visible sur ta boutique : tes groupes, ton bias, tes conditions d&apos;envoi.</p>
        <form action={updateProfile} className="mt-3 space-y-3">
          <textarea name="bio" rows={3} maxLength={280} defaultValue={user.bio ?? ""} className="field" placeholder="Collectionneuse Stray Kids et aespa. Envoi en sleeve + toploader sous 48 h." />
          <button className="btn">Enregistrer</button>
        </form>
      </section>
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line p-5">
        <p className="text-[14px] text-stone">Supprimer ton compte ou récupérer tes données : <Link href="/rgpd" className="font-semibold text-ink underline">page RGPD</Link>.</p>
        <form action={logout}>
          <button className="btn-ghost">Se déconnecter</button>
        </form>
      </section>
    </div>
  );
}
