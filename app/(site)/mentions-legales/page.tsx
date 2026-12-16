import type { Metadata } from "next";
import DocPage from "@/components/DocPage";

export const metadata: Metadata = { title: "Mentions légales" };

export default function MentionsLegales() {
  return (
    <DocPage kicker="Informations légales" title="Mentions légales" draft>
      <h2>Éditeur du site</h2>
      <p>
        Le site hallyu-ready.com est édité par <mark>[Raison sociale ou nom de l&apos;entrepreneur]</mark>, <mark>[forme juridique]</mark>,
        immatriculée sous le SIRET <mark>[n° SIRET]</mark>, dont le siège est situé <mark>[adresse]</mark>.
      </p>
      <p>
        Directeur de la publication : <mark>[Nom Prénom]</mark>. Contact : <mark>[contact@hallyu-ready.com]</mark>.
        TVA intracommunautaire : <mark>[n° de TVA, ou « TVA non applicable, art. 293 B du CGI »]</mark>.
      </p>
      <h2>Hébergement</h2>
      <p>Site hébergé par Vercel Inc., 340 S Lemon Ave #4133, Walnut, CA 91789, États-Unis.</p>
      <p>Base de données hébergée par Neon (Databricks), sur des serveurs situés dans l&apos;Union européenne <mark>[région à confirmer]</mark>.</p>
      <h2>Paiements</h2>
      <p>Les paiements sont traités par Stripe Payments Europe, Ltd., établissement de monnaie électronique agréé.</p>
      <h2>Propriété intellectuelle</h2>
      <p>
        La marque Hallyu Ready, le logo et l&apos;ensemble des éléments du site sont protégés. Les noms de groupes et d&apos;artistes cités
        appartiennent à leurs titulaires et ne sont utilisés que pour décrire les articles proposés par les utilisateurs. Hallyu Ready n&apos;est
        affilié à aucune agence ni à aucun artiste.
      </p>
      <h2>Signaler un contenu</h2>
      <p>Pour signaler une annonce illicite ou une contrefaçon : <mark>[signalement@hallyu-ready.com]</mark>.</p>
    </DocPage>
  );
}
