import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/schema";
import { stripe, stripeEnabled } from "@/lib/stripe";
import { openStripeDashboard, startStripeOnboarding } from "@/app/actions";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Paiements et vérification" };
type SP = Promise<Record<string, string | undefined>>;

/** Traduit les exigences Stripe en libellés compréhensibles */
function requirementLabel(code: string) {
  if (code.includes("verification.document")) return "Pièce d'identité (photo recto/verso)";
  if (code.includes("verification.additional_document")) return "Justificatif complémentaire";
  if (code.includes("dob")) return "Date de naissance";
  if (code.includes("address")) return "Adresse postale";
  if (code.includes("first_name") || code.includes("last_name")) return "Nom et prénom";
  if (code.includes("phone")) return "Numéro de téléphone";
  if (code.includes("email")) return "Adresse e-mail";
  if (code.startsWith("external_account")) return "Compte bancaire (IBAN) pour les virements";
  if (code.startsWith("tos_acceptance")) return "Acceptation des conditions Stripe";
  if (code.startsWith("business_profile")) return "Description de ton activité";
  return code;
}

export default async function PaymentsPage({ searchParams }: { searchParams: SP }) {
  let user = await requireUser("/compte/paiements");
  const sp = await searchParams;
  const live = stripeEnabled();

  let state = { created: false, details: false, charges: false, payouts: false, due: [] as string[], bank: null as string | null, disabled: null as string | null };
  if (live && user.stripeAccountId) {
    try {
      const acct = await stripe().accounts.retrieve(user.stripeAccountId);
      const ext = acct.external_accounts?.data?.[0] as { last4?: string; bank_name?: string } | undefined;
      state = {
        created: true,
        details: !!acct.details_submitted,
        charges: !!acct.charges_enabled,
        payouts: !!acct.payouts_enabled,
        due: Array.from(new Set([...(acct.requirements?.currently_due ?? []), ...(acct.requirements?.past_due ?? [])].map(requirementLabel))),
        bank: ext?.last4 ? `${ext.bank_name ?? "Compte"} ···· ${ext.last4}` : null,
        disabled: acct.requirements?.disabled_reason ?? null,
      };
      if (state.details && state.charges && !user.stripeOnboarded) {
        await db.update(users).set({ stripeOnboarded: true }).where(eq(users.id, user.id));
        user = { ...user, stripeOnboarded: true };
      }
    } catch {
      /* compte indisponible : on affiche l'état par défaut */
    }
  }

  const steps = live
    ? [
        { done: state.created, t: "Compte de paiement créé", d: "Un compte Stripe Connect est ouvert à ton nom." },
        { done: state.details, t: "Identité vérifiée (KYC)", d: "Nom, date de naissance, adresse et pièce d'identité, vérifiés par Stripe." },
        { done: state.charges, t: "Ventes activées", d: "Tes annonces peuvent être achetées avec le paiement protégé." },
        { done: state.payouts, t: "Virements activés", d: state.bank ? `Versements sur ${state.bank}.` : "Ajoute ton IBAN pour recevoir ton argent." },
      ]
    : [];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-[28px] font-extrabold tracking-[-0.04em]">Paiements et vérification</h1>
        <p className="text-[14px] text-stone">
          Pour recevoir ton argent, la loi impose une vérification d&apos;identité (KYC). Elle est faite par Stripe, notre prestataire de paiement : Hallyu Ready ne voit ni ta pièce d&apos;identité ni tes coordonnées bancaires.
        </p>
      </div>
      <Flash erreur={sp.erreur} ok={sp.ok} />

      {!live ? (
        <div className="rounded-[12px] border border-line p-5">
          <p className="font-bold">Mode démo</p>
          <p className="mt-1 text-[14px] text-stone">
            Stripe n&apos;est pas encore branché sur ce site : les ventes sont simulées et aucune vérification n&apos;est demandée. Une fois les clés Stripe ajoutées, cette page affichera les 4 étapes : compte créé, identité vérifiée, ventes activées, virements activés.
          </p>
        </div>
      ) : (
        <>
          <section className="rounded-[12px] border border-line">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <p className="font-bold">Stripe Connect</p>
                <p className="text-[13px] text-stone">{user.stripeOnboarded ? "Ton compte est actif : tu peux vendre." : "Quelques minutes suffisent."}</p>
              </div>
              <span className={`rounded-[6px] px-2 py-1 text-[12px] font-bold ${user.stripeOnboarded ? "bg-jade/10 text-jade" : "bg-seal/10 text-seal"}`}>
                {user.stripeOnboarded ? "Vérifié" : "À compléter"}
              </span>
            </div>
            <ol className="divide-y divide-line">
              {steps.map((s, i) => (
                <li key={s.t} className="flex gap-3 px-5 py-4">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold ${s.done ? "bg-jade text-white" : "bg-muted text-stone"}`}>{s.done ? "✓" : i + 1}</span>
                  <span>
                    <span className="block font-bold">{s.t}</span>
                    <span className="block text-[13px] text-stone">{s.d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {state.due.length > 0 && (
            <section className="rounded-[12px] border border-seal/30 bg-seal/5 p-5">
              <p className="font-bold text-seal">Informations demandées par Stripe</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px]">
                {state.due.map((d) => <li key={d}>{d}</li>)}
              </ul>
            </section>
          )}

          <div className="flex flex-wrap gap-2">
            {!user.stripeOnboarded || state.due.length ? (
              <form action={startStripeOnboarding}>
                <button className="btn bg-seal hover:bg-seal">{state.created ? "Continuer ma vérification" : "Activer mes paiements"}</button>
              </form>
            ) : null}
            {state.created && (
              <form action={openStripeDashboard}>
                <button className="btn-ghost">Mon espace Stripe (virements, IBAN)</button>
              </form>
            )}
          </div>
        </>
      )}

      <section className="rounded-[12px] bg-muted p-5 text-[14px]">
        <p className="font-bold">Comment je suis payé ?</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>L&apos;acheteur paie : l&apos;argent est bloqué chez Stripe.</li>
          <li>Tu expédies et tu saisis le numéro de suivi.</li>
          <li>L&apos;acheteur confirme la réception : le prix et les frais d&apos;envoi sont virés sur ton compte Stripe.</li>
          <li>Stripe les reverse ensuite sur ton IBAN, selon le calendrier de virement de ton compte.</li>
        </ol>
        <p className="mt-2 text-stone">0 % de commission sur tes ventes.</p>
      </section>
    </div>
  );
}
