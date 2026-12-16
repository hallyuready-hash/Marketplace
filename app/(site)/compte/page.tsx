import Link from "next/link";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { requireUser, isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { searchListings } from "@/lib/queries";
import { stripe, stripeEnabled } from "@/lib/stripe";
import { logout, startStripeOnboarding, updateProfile } from "@/app/actions";
import Flash from "@/components/Flash";
import Grid from "@/components/Grid";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mon compte" };
type SP = Promise<Record<string, string | undefined>>;

export default async function AccountPage({ searchParams }: { searchParams: SP }) {
  let user = await requireUser("/compte");
  const sp = await searchParams;

  // Retour de l'onboarding Stripe : on vérifie l'état du compte
  if (stripeEnabled() && user.stripeAccountId && !user.stripeOnboarded) {
    try {
      const acct = await stripe().accounts.retrieve(user.stripeAccountId);
      if (acct.details_submitted && acct.charges_enabled) {
        await db.update(users).set({ stripeOnboarded: true }).where(eq(users.id, user.id));
        user = { ...user, stripeOnboarded: true };
      }
    } catch {
      /* compte Stripe indisponible : on réessaiera */
    }
  }

  const mine = await searchListings({ vendeur: String(user.id), limit: 100 });

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-stone">{user.email}</p>
          <h1 className="stamp text-[26px]">@{user.pseudo}</h1>
        </div>
        <div className="flex gap-2">
          {isAdmin(user) && <Link href="/admin" className="btn-ghost">Admin</Link>}
          <form action={logout}>
            <button className="btn-ghost">Déconnexion</button>
          </form>
        </div>
      </header>
      <Flash erreur={sp.erreur} ok={sp.ok} />

      <section className="grid gap-3 sm:grid-cols-5">
        {[
          ["/commandes", "Mes achats & ventes"],
          ["/echanges", "Mes échanges"],
          ["/wishlist", "Ma wishlist"],
          ["/binder", "Mon binder"],
          ["/je-cherche?moi=1", "Mes recherches"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="panel p-4 font-extrabold hover:bg-muted">
            {label} →
          </Link>
        ))}
      </section>

      <section className="panel p-5">
        <h2 className="stamp text-[17px]">Recevoir mes paiements</h2>
        {!stripeEnabled() ? (
          <p className="mt-2 text-sm text-stone">
            Mode démo : Stripe n&apos;est pas encore configuré, les ventes sont simulées.
          </p>
        ) : user.stripeOnboarded ? (
          <p className="mt-2 font-bold text-ink">✓ Compte de paiement actif. Tu peux vendre.</p>
        ) : (
          <>
            <p className="mt-2 text-sm">
              Pour vendre, active ton compte de paiement (vérification d&apos;identité par Stripe, 18 ans minimum).
              {sp.stripe === "retour" && " La vérification est peut-être encore en cours."}
            </p>
            <form action={startStripeOnboarding} className="mt-3">
              <button className="btn">Activer mes paiements</button>
            </form>
          </>
        )}
      </section>

      <section className="panel p-5">
        <h2 className="stamp text-[17px]">Mon profil</h2>
        <form action={updateProfile} className="mt-3 space-y-3">
          <textarea name="bio" rows={2} maxLength={280} defaultValue={user.bio ?? ""} className="field" placeholder="Bias, groupes collectionnés, conditions d'envoi…" />
          <button className="btn-ghost">Enregistrer</button>
        </form>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="stamp text-[19px]">Mes annonces en ligne</h2>
          <Link href="/vendre" className="btn">+ Ajouter</Link>
        </div>
        <Grid items={mine} empty="Tu n'as pas encore d'annonce." />
      </section>
    </div>
  );
}
