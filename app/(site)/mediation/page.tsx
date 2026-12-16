import Link from "next/link";
import type { Metadata } from "next";
import DocPage from "@/components/DocPage";

export const metadata: Metadata = { title: "Médiation de la consommation" };

export default function Mediation() {
  return (
    <DocPage kicker="Informations légales" title="Médiation de la consommation" draft>
      <p>
        Conformément au Code de la consommation (articles L.611-1 et suivants), tu peux recourir gratuitement à un médiateur de la consommation
        en cas de litige avec Hallyu Ready que nous n&apos;aurions pas pu résoudre ensemble.
      </p>
      <h2>Avant la médiation</h2>
      <p>
        Adresse d&apos;abord une réclamation écrite à <mark>[support@hallyu-ready.com]</mark>. La médiation est possible si tu n&apos;as pas obtenu de réponse
        satisfaisante, et au plus tard un an après cette réclamation.
      </p>
      <h2>Notre médiateur</h2>
      <p>
        <mark>[Nom du médiateur agréé]</mark> · <mark>[adresse postale]</mark> · <mark>[site internet]</mark>
      </p>
      <p>
        Le médiateur intervient sur les services fournis par Hallyu Ready (protection acheteur, envoi). Un litige portant sur un article vendu par
        un particulier relève d&apos;abord de la procédure de réclamation prévue dans les <Link href="/cgv">CGV</Link>.
      </p>
    </DocPage>
  );
}
