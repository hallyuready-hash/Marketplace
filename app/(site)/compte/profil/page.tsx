import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { logout, updateDeliveryInfo, updateNewsletter, updateProfile } from "@/app/actions";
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
          <div><dt className="text-stone">Profil public</dt><dd><Link href={`/@${encodeURIComponent(user.pseudo)}`} className="font-bold underline">Voir ma boutique</Link></dd></div>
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
      <section id="livraison" className="rounded-[12px] border border-line p-5">
        <h2 className="font-bold">Informations de livraison</h2>
        <p className="text-[13px] text-stone">Préremplies à chaque achat. Jamais affichées sur ton profil public.</p>
        <form action={updateDeliveryInfo} className="mt-4 space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <F label="Prénom" name="firstName" v={user.shipAddress?.firstName} ac="given-name" />
            <F label="Nom" name="lastName" v={user.shipAddress?.lastName} ac="family-name" />
            <F label="Téléphone mobile" name="phone" v={user.shipAddress?.phone} ac="tel" full />
            <F label="Adresse" name="line1" v={user.shipAddress?.line1} ac="address-line1" full />
            <F label="Complément" name="line2" v={user.shipAddress?.line2} ac="address-line2" full />
            <F label="Code postal" name="zip" v={user.shipAddress?.zip} ac="postal-code" />
            <F label="Ville" name="city" v={user.shipAddress?.city} ac="address-level2" />
          </div>
          <div>
            <p className="text-[14px] font-semibold">Mon point relais habituel</p>
            <p className="text-[12px] text-stone">Enregistré automatiquement quand tu choisis un relais au paiement. Tu peux aussi le saisir ici.</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <F label="N° du point relais" name="relayId" v={user.shipRelay?.id} />
              <F label="Nom du commerce" name="relayName" v={user.shipRelay?.name} />
              <F label="Adresse du relais" name="relayAddress" v={user.shipRelay?.address} full />
              <F label="Code postal" name="relayZip" v={user.shipRelay?.zip} />
              <F label="Ville" name="relayCity" v={user.shipRelay?.city} />
            </div>
          </div>
          <button className="btn">Enregistrer</button>
        </form>
      </section>
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-line p-5">
        <div>
          <h2 className="font-bold">Newsletter</h2>
          <p className="text-[13px] text-stone">
            {user.newsletter
              ? `Abonné·e depuis ${user.newsletterAt ? timeAgo(user.newsletterAt).replace("il y a ", "") : "ton inscription"} : comebacks, nouveautés, bons plans.`
              : "Comebacks, nouveautés et bons plans, environ deux fois par mois."}
          </p>
        </div>
        <form action={updateNewsletter}>
          <input type="hidden" name="newsletter" value={user.newsletter ? "" : "1"} />
          <button className={user.newsletter ? "btn-ghost" : "btn"}>{user.newsletter ? "Me désabonner" : "M'abonner"}</button>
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

function F({ label, name, v, ac, full }: { label: string; name: string; v?: string | null; ac?: string; full?: boolean }) {
  return (
    <label className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="text-[13px] font-semibold">{label}</span>
      <input name={name} defaultValue={v ?? ""} autoComplete={ac} className="field mt-1" />
    </label>
  );
}
