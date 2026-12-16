import Link from "next/link";
import type { Metadata } from "next";
import DocPage from "@/components/DocPage";

export const metadata: Metadata = { title: "RGPD : exercer tes droits" };

export default function RGPD() {
  return (
    <DocPage kicker="Données personnelles" title="RGPD : tes droits sur tes données" draft>
      <p>Le Règlement général sur la protection des données (RGPD) te donne le contrôle sur tes informations. Voici comment l&apos;exercer sur Hallyu Ready.</p>
      <h2>Tes droits</h2>
      <ul>
        <li><strong>Accès</strong> : obtenir une copie de tes données.</li>
        <li><strong>Rectification</strong> : corriger une information inexacte.</li>
        <li><strong>Suppression</strong> : effacer ton compte et tes données, sauf obligation légale de conservation.</li>
        <li><strong>Portabilité</strong> : récupérer tes données dans un format lisible.</li>
        <li><strong>Opposition et limitation</strong> : t&apos;opposer à certains traitements.</li>
      </ul>
      <h2>Comment faire ?</h2>
      <p>
        Écris à <mark>[dpo@hallyu-ready.com]</mark> depuis l&apos;adresse de ton compte, en précisant ta demande. Nous répondons sous un mois au plus.
      </p>
      <h2>Réclamation</h2>
      <p>Si tu estimes que tes droits ne sont pas respectés, tu peux saisir la CNIL (cnil.fr).</p>
      <p>Le détail des données traitées figure dans la <Link href="/confidentialite">politique de confidentialité</Link>.</p>
    </DocPage>
  );
}
