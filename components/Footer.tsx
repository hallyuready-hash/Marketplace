import Link from "next/link";
import Logo from "./Logo";
import { CITIES, UNIVERSES } from "@/lib/constants";

const LEGAL = [
  ["/mentions-legales", "Mentions légales"],
  ["/cgv", "CGV"],
  ["/cgu", "CGU"],
  ["/confidentialite", "Politique de confidentialité"],
  ["/rgpd", "RGPD et données personnelles"],
  ["/mediation", "Médiation"],
];

export default function Footer() {
  return (
    <footer className="mt-20 bg-ink text-white">
      {/* Bandeau d'engagement */}
      <div className="border-b border-white/10">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 text-[13px] lg:grid-cols-4">
          {[
            ["Paiement bloqué", "Le vendeur est payé quand tu confirmes la réception."],
            ["Échanges suivis", "Un numéro de suivi de chaque côté."],
            ["0 % de commission", "Les vendeurs gardent tout leur prix."],
            ["Fait par des fans", "Une équipe française, issue de la communauté K-culture."],
          ].map(([t, d]) => (
            <div key={t}>
              <p className="font-bold">{t}</p>
              <p className="mt-0.5 text-white/60">{d}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
        <div>
          <span className="[&_*]:!text-white">
            <Logo size="lg" />
          </span>
          <p className="mt-4 max-w-xs text-[14px] text-white/70">
            La marketplace 100 % Hallyu. Photocards, albums, lightsticks, mode et K-beauty : achète, vends et échange entre fans, sans arnaque.
          </p>
          <div className="mt-5 flex gap-2">
            <Link href="/vendre" className="rounded-[10px] bg-seal px-4 py-2.5 text-[14px] font-bold">Vendre</Link>
            <Link href="/je-cherche/nouvelle" className="rounded-[10px] border border-white/25 px-4 py-2.5 text-[14px] font-bold hover:border-white">Je cherche</Link>
          </div>
        </div>

        <FooterCol title="Hallyu Ready">
          <FooterLink href="/blog">Blog</FooterLink>
          <FooterLink href="/faq">FAQ</FooterLink>
          <FooterLink href="/je-cherche">Je cherche (recherche inversée)</FooterLink>
          <FooterLink href="/echanges">Échanges sécurisés</FooterLink>
          <FooterLink href="/binder">Mon binder</FooterLink>
        </FooterCol>

        <FooterCol title="Catégories">
          <FooterLink href="/photocards">Photocards</FooterLink>
          {UNIVERSES.map((u) => (
            <FooterLink key={u.slug} href={`/u/${u.slug}`}>{u.name}</FooterLink>
          ))}
        </FooterCol>

        <FooterCol title="Près de chez toi">
          {CITIES.map((c) => (
            <FooterLink key={c.slug} href={`/ville/${c.slug}`}>K-pop à {c.name}</FooterLink>
          ))}
        </FooterCol>

        <FooterCol title="Informations légales">
          {LEGAL.map(([href, label]) => (
            <FooterLink key={href} href={href}>{label}</FooterLink>
          ))}
        </FooterCol>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-[12px] text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Hallyu Ready · 한류 레디. Achat, vente et échange réservés aux 18 ans et plus.</p>
          <p>Paiements sécurisés par Stripe</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-3 text-[14px] font-bold">{title}</p>
      <ul className="space-y-2 text-[14px]">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-white/65 hover:text-white">
        {children}
      </Link>
    </li>
  );
}
