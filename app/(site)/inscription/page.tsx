import Link from "next/link";
import type { Metadata } from "next";
import { signup } from "@/app/actions";
import Flash from "@/components/Flash";

export const metadata: Metadata = { title: "Créer un compte" };
type SP = Promise<Record<string, string | undefined>>;

export default async function SignupPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-md">
      <h1 className="stamp text-[26px]">Rejoindre</h1>
      <p className="mb-6 mt-1 text-sm text-stone">Wishlist, binder, alertes, achats protégés.</p>
      <Flash erreur={sp.erreur} />
      <form action={signup} className="panel space-y-4 p-5">
        <input type="hidden" name="suite" value={sp.suite ?? "/"} />
        <div>
          <label className="label" htmlFor="pseudo">Ton @pseudo (adresse de ta boutique)</label>
          <input id="pseudo" name="pseudo" required minLength={3} maxLength={20} pattern="[a-zA-Z0-9_.\-]{3,20}" autoComplete="username" className="field" />
          <p className="mt-1 text-[12px] text-stone">3 à 20 caractères. Les pseudos qui évoquent la plateforme (admin, support…) sont réservés.</p>
        </div>
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="field" />
        </div>
        <div>
          <label className="label" htmlFor="password">Mot de passe (8 caractères min.)</label>
          <input id="password" name="password" type="password" minLength={8} autoComplete="new-password" required className="field" />
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="adulte" required className="mt-0.5 h-5 w-5 shrink-0 accent-ink" />
          <span>
            <strong>J&apos;ai 18 ans ou plus.</strong> L&apos;achat, la vente et l&apos;échange sont réservés aux majeurs.
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="cgv" required className="mt-0.5 h-5 w-5 shrink-0 accent-ink" />
          <span>
            <strong>J&apos;accepte les <Link href="/cgv" target="_blank" className="underline">conditions générales de vente</Link></strong> et les{" "}
            <Link href="/cgu" target="_blank" className="underline">conditions d&apos;utilisation</Link>. <span className="text-seal">Obligatoire</span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="newsletter" className="mt-0.5 h-5 w-5 shrink-0 accent-ink" />
          <span>
            Je veux recevoir la newsletter : comebacks, nouveautés et bons plans. <span className="text-stone">Facultatif, modifiable à tout moment dans ton profil.</span>
          </span>
        </label>
        <button className="btn-ink w-full">Créer mon compte</button>
      </form>
      <p className="mt-5 text-center text-sm">
        Déjà inscrit·e ? <Link href="/connexion" className="font-extrabold underline decoration-seal decoration-2">Connexion</Link>
      </p>
    </div>
  );
}
