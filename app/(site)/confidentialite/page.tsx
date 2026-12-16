import Link from "next/link";
import type { Metadata } from "next";
import DocPage from "@/components/DocPage";

export const metadata: Metadata = { title: "Politique de confidentialité" };

export default function Confidentialite() {
  return (
    <DocPage kicker="Informations légales" title="Politique de confidentialité" draft>
      <h2>Qui est responsable de tes données ?</h2>
      <p><mark>[Raison sociale]</mark>, éditeur de Hallyu Ready, est responsable du traitement. Contact : <mark>[dpo@hallyu-ready.com]</mark>.</p>
      <h2>Quelles données collectons-nous ?</h2>
      <ul>
        <li>Compte : e-mail, pseudo, mot de passe chiffré, confirmation d&apos;âge.</li>
        <li>Activité : annonces, wishlist, binder, recherches, échanges, avis, messages de proposition.</li>
        <li>Transactions : montants, statuts, numéros de suivi. Les données de carte bancaire et d&apos;identité sont traitées par Stripe, jamais par nous.</li>
        <li>Technique : cookie de session strictement nécessaire à la connexion.</li>
      </ul>
      <h2>Pourquoi ?</h2>
      <ul>
        <li>Faire fonctionner la marketplace (exécution du contrat).</li>
        <li>Sécuriser les paiements et lutter contre la fraude (intérêt légitime et obligations légales).</li>
        <li>Respecter nos obligations fiscales, notamment la déclaration DAC7 des revenus des vendeurs (obligation légale).</li>
      </ul>
      <h2>Avec qui ?</h2>
      <p>Nos sous-traitants techniques : Vercel (hébergement), Neon (base de données), Stripe (paiement). Aucune donnée n&apos;est vendue.</p>
      <h2>Combien de temps ?</h2>
      <p>Pendant la durée du compte, puis <mark>[3 ans]</mark> pour les données de compte inactif, et 10 ans pour les pièces comptables.</p>
      <h2>Cookies</h2>
      <p>Nous n&apos;utilisons qu&apos;un cookie de session, indispensable, qui ne nécessite pas de consentement. Aucun cookie publicitaire.</p>
      <h2>Tes droits</h2>
      <p>Accès, rectification, suppression, portabilité, opposition : tout est expliqué sur la page <Link href="/rgpd">RGPD</Link>.</p>
    </DocPage>
  );
}
