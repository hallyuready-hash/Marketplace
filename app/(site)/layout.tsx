import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SellFab from "@/components/SellFab";

/** Gabarit du site public : header, contenu, footer, bouton « + Vendre » mobile */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-7xl px-4 pt-6">{children}</main>
      <Footer />
      <SellFab />
    </>
  );
}
