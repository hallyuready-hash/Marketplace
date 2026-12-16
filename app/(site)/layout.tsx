import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SellFab from "@/components/SellFab";
import { siteUrl } from "@/lib/format";

/** Gabarit du site public : header, contenu, footer, bouton « + Vendre » mobile */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const base = siteUrl();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Hallyu Ready",
      alternateName: "한류 레디",
      url: base,
      inLanguage: "fr-FR",
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${base}/recherche?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Hallyu Ready",
      url: base,
      logo: `${base}/icon.svg`,
      description: "La marketplace 100 % Hallyu : photocards, albums, merch K-pop, K-beauty et mode coréenne entre fans.",
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-7xl px-4 pt-6">{children}</main>
      <Footer />
      <SellFab />
    </>
  );
}
