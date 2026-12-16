import Link from "next/link";
import type { Metadata } from "next";
import DocPage from "@/components/DocPage";

export const metadata: Metadata = { title: "Conditions générales d'utilisation (CGU)" };

export default function CGU() {
  return (
    <DocPage kicker="Informations légales" title="Conditions générales d'utilisation" draft>
      <h2>1. Qui peut utiliser Hallyu Ready</h2>
      <p>
        L&apos;achat, la vente et l&apos;échange sont réservés aux personnes de 18 ans et plus. Les vendeurs font vérifier leur identité par notre
        prestataire de paiement (Stripe) avant de recevoir des fonds.
      </p>
      <h2>2. Rôle de Hallyu Ready</h2>
      <p>
        Hallyu Ready met en relation des acheteurs et des vendeurs. Les ventes sont conclues entre utilisateurs. Les frais et le paiement protégé
        sont décrits dans les <Link href="/cgv">CGV</Link>.
      </p>
      <h2>3. Échanges</h2>
      <p>
        Un échange accepté engage les deux parties à expédier avec un numéro de suivi sous 5 jours. L&apos;échange est terminé quand chacun a
        confirmé la réception.
      </p>
      <h2>4. Recherches « Je cherche »</h2>
      <p>Une recherche publiée est visible de tous. Une offre retenue n&apos;oblige à acheter qu&apos;une fois le paiement effectué sur l&apos;annonce.</p>
      <h2 id="interdits">5. Articles interdits</h2>
      <ul>
        <li>Contrefaçons, copies et articles présentés à tort comme officiels.</li>
        <li>Billets de concert et d&apos;événements.</li>
        <li>Nourriture et boissons.</li>
        <li>Produits de beauté ouverts ou entamés.</li>
        <li>Revente commerciale non déclarée.</li>
      </ul>
      <h2>6. Vendeurs professionnels</h2>
      <p>
        Les vendeurs professionnels doivent se déclarer comme tels. Conformément à la directive DAC7, la plateforme peut transmettre à
        l&apos;administration fiscale les revenus des vendeurs au-delà des seuils légaux.
      </p>
      <h2>7. Remise en main propre</h2>
      <p>
        Les rencontres se font sous la responsabilité des utilisateurs, dans un lieu public. Le paiement passe toujours par Hallyu Ready : un paiement
        en dehors de la plateforme n&apos;est pas protégé.
      </p>
    </DocPage>
  );
}
