import Link from "next/link";
import type { Metadata } from "next";
import DocPage from "@/components/DocPage";

export const metadata: Metadata = {
  title: "FAQ : questions fréquentes",
  description: "Paiement protégé, échanges, frais, envoi, recherche inversée : toutes les réponses sur Hallyu Ready.",
};

const SECTIONS: { title: string; items: [string, string][] }[] = [
  {
    title: "Acheter",
    items: [
      ["Comment mon paiement est-il protégé ?", "Tu paies par carte ou avec ton wallet. L'argent reste bloqué (Hallyu Ready Protect) et n'est versé au vendeur qu'une fois que tu as confirmé avoir reçu l'article conforme. En main propre, c'est le scan du QR code au rendez-vous qui débloque le paiement."],
      ["Combien coûte un achat ?", "Le prix de l'annonce, plus Hallyu Ready Protect (la protection acheteur, offerte sur certaines annonces) et la livraison : point relais Mondial Relay, domicile ou main propre gratuite. Le total exact s'affiche avant le paiement."],
      ["Que faire si l'article ne correspond pas ?", "Ne confirme pas la réception et ouvre un litige depuis ta commande, avec des photos. Tant que le litige est en cours, le vendeur n'est pas payé."],
    ],
  },
  {
    title: "Vendre",
    items: [
      ["Combien coûte la vente ?", "Rien : 0 % de commission. Le prix de ton annonce est crédité sur ton wallet à la réception, et l'étiquette d'envoi Mondial Relay prépayée t'est fournie dès que la commande est payée. Tu peux l'utiliser pour tes achats ou le retirer sur ton compte bancaire une fois tes paiements Stripe Connect activés."],
      ["Quand suis-je payé ?", "Dès que l'acheteur confirme la réception. Le virement part vers ton compte bancaire via Stripe."],
      ["Pourquoi vérifier mon identité ?", "C'est une obligation légale pour recevoir des paiements, et ce qui rassure les acheteurs. Elle est faite par Stripe, nous ne stockons pas tes pièces d'identité."],
    ],
  },
  {
    title: "Échanger et chercher",
    items: [
      ["Comment fonctionne un échange ?", "Tu proposes une ou plusieurs de tes annonces contre celle qui t'intéresse. Si c'est accepté, chacun envoie avec un numéro de suivi, puis confirme la réception. L'échange se clôt quand les deux colis sont arrivés."],
      ["Qu'est-ce que « Je cherche » ?", "C'est la recherche inversée : tu publies la carte que tu veux avec ton budget, les vendeurs qui l'ont te font une offre, et tu choisis."],
      ["À quoi sert le binder ?", "Il range ta collection par album et par membre et montre ce qui te manque. Tes achats et échanges s'y ajoutent automatiquement."],
    ],
  },
  {
    title: "Compte et sécurité",
    items: [
      ["Faut-il être majeur ?", "Oui, l'achat, la vente et l'échange sont réservés aux 18 ans et plus."],
      ["Puis-je vendre des contrefaçons ou du fanmade ?", "Non pour les contrefaçons. Les articles non officiels doivent être indiqués comme tels. Les billets de concert et la nourriture sont interdits."],
      ["Comment supprimer mon compte ?", "Écris-nous via la page RGPD : nous supprimons ton compte et tes données, sauf celles que la loi nous oblige à conserver."],
    ],
  },
];

export default function FAQPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: SECTIONS.flatMap((s) => s.items).map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  return (
    <DocPage kicker="Aide" title="Questions fréquentes">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {SECTIONS.map((s) => (
        <section key={s.title} className="mb-8">
          <h2 className="!mt-0">{s.title}</h2>
          <div className="divide-y divide-line rounded-[12px] border border-line not-prose">
            {s.items.map(([q, a]) => (
              <details key={q} className="group p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-bold">
                  {q}
                  <span className="text-[20px] text-stone transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 !mb-0">{a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
      <p>
        Pas de réponse ? Consulte les <Link href="/cgu">conditions d&apos;utilisation</Link> ou écris-nous à <mark>[contact@hallyu-ready.com]</mark>.
      </p>
    </DocPage>
  );
}
