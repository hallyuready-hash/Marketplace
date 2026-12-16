import Link from "next/link";
import type { Metadata } from "next";
import DocPage from "@/components/DocPage";
import { getProtectConfig, getShippingConfig } from "@/lib/commerce";
import { getEscrowConfig } from "@/lib/escrow";
import { describeRule } from "@/lib/protect-core";
import { PARCELS, cheapestGrid } from "@/lib/shipping-core";
import { euros } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Conditions générales de vente (CGV)" };

export default async function CGV() {
  const [pc, sc, escrow] = await Promise.all([getProtectConfig(), getShippingConfig(), getEscrowConfig()]);
  const rule = describeRule(pc);
  return (
    <DocPage kicker="Informations légales" title="Conditions générales de vente" draft>
      <h2>1. Objet</h2>
      <p>
        Les présentes CGV encadrent les services payants proposés par Hallyu Ready aux acheteurs : Hallyu Ready Protect (protection acheteur) et la livraison.
        Les ventes d&apos;articles sont conclues directement entre utilisateurs ; Hallyu Ready agit en tant qu&apos;intermédiaire et n&apos;est pas le vendeur
        des articles. Les règles d&apos;utilisation de la plateforme figurent dans les <Link href="/cgu">CGU</Link>.
      </p>
      <h2>2. Prix des services</h2>
      <ul>
        <li>
          Hallyu Ready Protect : {rule === "Désactivé" ? "offert" : `${rule} TTC du prix de l'article`}. Le montant exact, qui peut varier selon la
          catégorie de l&apos;article ou être offert, est affiché sur l&apos;annonce et avant le paiement.
        </li>
        <li>
          Livraison : selon le mode choisi (point relais, domicile ou remise en main propre gratuite) et le format du colis, à partir de{" "}
          {euros(Math.min(...PARCELS.map((p) => cheapestGrid(sc, p.v)).filter((x) => x > 0)))} TTC.
        </li>
        <li>Vendeurs : aucune commission.</li>
      </ul>
      <p>Le détail est affiché avant tout paiement.</p>
      <h2>3. Paiement et séquestre</h2>
      <p>
        Le paiement s&apos;effectue par carte via Stripe, ou avec le solde du porte-monnaie (wallet) de l&apos;acheteur. Le montant est conservé jusqu&apos;à la
        confirmation de réception par l&apos;acheteur, puis le prix de l&apos;article est crédité sur le wallet du vendeur. Les frais de livraison et
        Hallyu Ready Protect sont conservés par Hallyu Ready, qui fournit au vendeur l&apos;étiquette d&apos;envoi prépayée, éditée une fois la commande payée. En l&apos;absence de confirmation ou de litige dans un délai de {escrow.autoReleaseDays} jours après l&apos;expédition, la réception est réputée confirmée.
      </p>
      <p>
        Remise en main propre : la réception est confirmée lorsque l&apos;une des parties scanne le QR code (ou saisit le code) présenté par l&apos;autre au
        moment de la remise. Le paiement est alors crédité immédiatement au vendeur.
      </p>
      <p>
        Le solde du wallet peut être utilisé pour de nouveaux achats ou retiré vers un compte bancaire. Le retrait n&apos;est possible qu&apos;une fois le compte
        de paiement du membre vérifié (Stripe Connect : identité et coordonnées bancaires).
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
