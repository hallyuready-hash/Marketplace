import Link from "next/link";
import { and, count, eq } from "drizzle-orm";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifications } from "@/lib/schema";
import { UNIVERSES } from "@/lib/constants";
import Logo from "./Logo";
import Avatar from "./Avatar";
import { unreadMessages } from "@/lib/inbox";

export default async function Header() {
  const user = await currentUser();
  let unread = 0;
  let unreadMsg = 0;
  if (user) {
    unreadMsg = await unreadMessages(user.id);
    const [r] = await db
      .select({ c: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), eq(notifications.read, false)));
    unread = r?.c ?? 0;
  }

  return (
    <header className="relative z-40 bg-white md:sticky md:top-0">
      {/* Barre de garanties */}
      <div className="bg-ink text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-[12px]">
          <p className="truncate">
            <span className="font-bold">La marketplace 100 % Hallyu</span>
            <span className="text-white/60"> · Paiement bloqué jusqu&apos;à la réception</span>
            <span className="hidden text-white/60 lg:inline"> · Échanges suivis · 0 % de commission vendeur</span>
          </p>
          <nav className="hidden shrink-0 gap-4 text-white/75 sm:flex">
            <Link href="/cgu" className="hover:text-white">Aide</Link>
            <Link href="/vendre" className="hover:text-white">Vendre sur Hallyu Ready</Link>
          </nav>
        </div>
      </div>

      {/* Ligne principale */}
      <div className="border-b border-line">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-4 md:py-5">
          <Link href="/" aria-label="Hallyu Ready, accueil" className="shrink-0">
            <Logo size="lg" />
          </Link>

          <form action="/recherche" className="hidden min-w-0 flex-1 md:flex">
            <div className="flex w-full items-center rounded-[12px] border-2 border-ink">
              <select name="univers" className="hidden h-12 shrink-0 rounded-l-[10px] border-r border-line bg-muted pl-4 pr-8 text-[14px] font-semibold outline-none lg:block" aria-label="Univers">
                <option value="">Tout le hallyu</option>
                {UNIVERSES.map((u) => (
                  <option key={u.slug} value={u.slug}>{u.name}</option>
                ))}
              </select>
              <input name="q" placeholder="Cherche un groupe, un membre, un album, une version…" className="h-12 min-w-0 flex-1 px-4 text-[15px] outline-none placeholder:text-stone" aria-label="Rechercher" />
              <button className="m-1 h-10 rounded-[8px] bg-ink px-5 text-[14px] font-bold text-white">Rechercher</button>
            </div>
          </form>

          <nav className="ml-auto flex shrink-0 items-center gap-5 md:ml-0">
            <IconLink href="/messages" label="Messages" badge={unreadMsg}>
              <path d="M4 5h16v11H8l-4 4z" />
            </IconLink>
            <IconLink href="/favoris" label="Favoris">
              <path d="M12 21s-7-4.4-9.3-9C1.2 8.6 3.4 5 7 5c2 0 3.5 1.2 5 3 1.5-1.8 3-3 5-3 3.6 0 5.8 3.6 4.3 7-2.3 4.6-9.3 9-9.3 9z" />
            </IconLink>
            <IconLink href="/notifications" label="Alertes" badge={unread}>
              <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </IconLink>
            {user ? (
              <Link href="/compte" className="flex flex-col items-center gap-0.5 text-[11px] font-semibold text-ink/80 hover:text-ink" aria-label="Mon espace">
                <Avatar src={user.avatar} name={user.pseudo} size={26} />
                <span className="hidden max-w-[80px] truncate md:block">@{user.pseudo}</span>
              </Link>
            ) : (
              <IconLink href="/connexion" label="Connexion">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
              </IconLink>
            )}
            <Link href="/vendre" className="hidden items-center gap-1.5 rounded-[10px] bg-seal px-5 py-3 text-[15px] font-bold text-white hover:brightness-95 sm:inline-flex">
              <span className="text-[19px] leading-none">+</span> Vendre
            </Link>
          </nav>
        </div>

        {/* Recherche mobile */}
        <form action="/recherche" className="px-4 pb-3 md:hidden">
          <label className="flex items-center gap-2 rounded-[10px] bg-muted px-3 py-3">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#767676" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input name="q" placeholder="Groupe, membre, album, version" className="w-full bg-transparent text-[15px] outline-none placeholder:text-stone" aria-label="Rechercher" />
          </label>
        </form>

        {/* Rayons */}
        <nav className="scroll-row mx-auto max-w-7xl gap-7 px-4 pb-0 text-[15px]" aria-label="Rayons">
          <Link href="/photocards" className="shrink-0 border-b-[3px] border-seal py-3 font-bold">
            Photocards
          </Link>
          {UNIVERSES.map((u) => (
            <Link key={u.slug} href={`/u/${u.slug}`} className="shrink-0 border-b-[3px] border-transparent py-3 font-semibold hover:border-ink">
              {u.short}
            </Link>
          ))}
          <Link href="/je-cherche" className="shrink-0 border-b-[3px] border-transparent py-3 font-bold text-seal hover:border-seal">
            Je cherche
          </Link>
          <span className="ml-auto hidden shrink-0 gap-6 md:flex">
            <Link href="/echanges" className="border-b-[3px] border-transparent py-3 font-semibold text-stone hover:text-ink">Échanges</Link>
            <Link href="/binder" className="border-b-[3px] border-transparent py-3 font-semibold text-stone hover:text-ink">Mon binder</Link>
          </span>
        </nav>
      </div>
    </header>
  );
}

function IconLink({ href, label, badge, children }: { href: string; label: string; badge?: number; children: React.ReactNode }) {
  return (
    <Link href={href} className="relative flex flex-col items-center gap-0.5 text-[11px] font-semibold text-ink/80 hover:text-ink" aria-label={label}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
        {children}
      </svg>
      <span className="hidden md:block">{label}</span>
      {badge ? (
        <span className="absolute -right-2 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-seal px-1 text-[10px] font-bold text-white">
          {badge}
        </span>
      ) : null}
    </Link>
  );
}
