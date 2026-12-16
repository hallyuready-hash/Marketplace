import Link from "next/link";
import type { Metadata } from "next";
import DocPage from "@/components/DocPage";

export const metadata: Metadata = { title: "Conditions générales de vente (CGV)" };

export default function CGV() {
  return (
    <DocPage kicker="Informations légales" title="Conditions générales de vente" draft>
      <h2>1. Objet</h2>
      <p>
        Les présentes CGV encadrent les services payants proposés par Hallyu Ready aux acheteurs : la protection acheteur et l&apos;envoi suivi.
        Les ventes d&apos;articles sont conclues directement entre utilisateurs ; Hallyu Ready agit en tant qu&apos;intermédiaire et n&apos;est pas le vendeur
        des articles. Les règles d&apos;utilisation de la plateforme figurent dans les <Link href="/cgu">CGU</Link>.
      </p>
      <h2>2. Prix des services</h2>
      <ul>
        <li>Protection acheteur : 5 % du prix de l&apos;article + 0,70 € TTC.</li>
        <li>Envoi suivi : 4,50 € TTC.</li>
        <li>Vendeurs : aucune commission.</li>
      </ul>
      <p>Le détail est affiché avant tout paiement.</p>
      <h2>3. Paiement et séquestre</h2>
      <p>
        Le paiement s&apos;effectue par carte via Stripe. Le montant est conservé jusqu&apos;à la confirmation de réception par l&apos;acheteur, puis le prix
        et les frais d&apos;envoi sont versés au vendeur. En l&apos;absence de confirmation ou de litige dans un délai de <mark>[X jours]</mark> après la livraison,
        la réception est réputée confirmée.
      </p>
      <h2>4. Droit de rétractation</h2>
      <p>
        Les ventes entre particuliers ne sont pas soumises au droit de rétractation. Lorsqu&apos;un vendeur professionnel vend sur la plateforme, l&apos;acheteur
        consommateur dispose d&apos;un délai de 14 jours pour se rétracter auprès de ce vendeur. <mark>[À valider]</mark>
      </p>
      <h2>5. Litiges et réclamations</h2>
      <p>
        Toute réclamation est à adresser à <mark>[support@hallyu-ready.com]</mark> depuis la commande concernée, avant confirmation de réception. En cas de
        désaccord persistant, tu peux recourir gratuitement à la <Link href="/mediation">médiation de la consommation</Link>.
      </p>
      <h2>6. Droit applicable</h2>
      <p>Les présentes CGV sont soumises au droit français.</p>
    </DocPage>
  );
}
