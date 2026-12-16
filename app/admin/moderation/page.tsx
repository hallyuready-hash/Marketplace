/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { listings, users } from "@/lib/schema";
import { euros, timeAgo } from "@/lib/format";
import { adminModerateListing, adminSaveModeration } from "@/app/actions";
import { getModerationConfig } from "@/lib/escrow";
import { AdminTitle, Card } from "@/components/AdminUI";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata = { title: "Modération" };
type SP = Promise<Record<string, string | undefined>>;

export default async function Moderation({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const cfg = await getModerationConfig();
  const pending = await db
    .select({
      l: listings,
      pseudo: users.pseudo,
      since: users.createdAt,
      sellerCount: sql<number>`(select count(*) from listings x where x.seller_id = ${listings.sellerId} and x.status in ('active','sold','traded','reserved'))`.mapWith(Number),
      reports: sql<number>`(select count(*) from reports r join listings y on y.id = r.listing_id where y.seller_id = ${listings.sellerId})`.mapWith(Number),
    })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.sellerId))
    .where(eq(listings.status, "pending"))
    .orderBy(asc(listings.createdAt))
    .limit(100);
  const rejected = await db
    .select({ l: listings, pseudo: users.pseudo })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.sellerId))
    .where(and(eq(listings.status, "rejected")))
    .orderBy(desc(listings.createdAt))
    .limit(10);

  return (
    <div className="space-y-6">
      <AdminTitle title="Modération des articles" sub={`${pending.length} annonce${pending.length > 1 ? "s" : ""} en attente de vérification`} />
      <Flash ok={sp.ok} erreur={sp.erreur} />

      {pending.length === 0 ? (
        <Card><p className="text-[14px] text-stone">Rien à vérifier pour l&apos;instant.</p></Card>
      ) : (
        <ul className="space-y-3">
          {pending.map(({ l, pseudo, since, sellerCount, reports }) => (
            <li key={l.id} className="rounded-[12px] bg-white p-4">
              <div className="flex flex-col gap-4 md:flex-row">
                <div className="flex gap-2">
                  {(l.images.length ? l.images : [""]).slice(0, 3).map((src, i) => (
                    <a key={i} href={src || undefined} target="_blank" rel="noreferrer" className="block h-28 w-20 shrink-0 overflow-hidden rounded-[8px] bg-muted">
                      {src && <img src={src} alt="" className="h-full w-full object-cover" />}
                    </a>
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/annonce/${l.id}`} className="font-extrabold hover:underline">{l.title}</Link>
                  <p className="text-[13px] text-stone">
                    {l.subcategory} · {l.condition} · {l.priceCents ? euros(l.priceCents) : "échange"} · {l.official ? "officiel" : "non officiel"} · {timeAgo(l.createdAt)}
                  </p>
                  <p className="mt-1 text-[13px]">
                    <Link href={`/vendeur/${pseudo}`} className="font-semibold underline">@{pseudo}</Link> · membre {timeAgo(since)} · {sellerCount} annonce{sellerCount > 1 ? "s" : ""} validée{sellerCount > 1 ? "s" : ""}
                    {reports > 0 && <span className="font-bold text-alert"> · {reports} signalement{reports > 1 ? "s" : ""}</span>}
                  </p>
                  <p className="mt-1 inline-block rounded-[4px] bg-ink px-1.5 py-0.5 text-[12px] font-bold text-white">{l.moderationNote}</p>
                  {l.description && <p className="mt-2 line-clamp-3 text-[14px] text-stone">{l.description}</p>}
                </div>
                <div className="flex shrink-0 flex-col gap-2 md:w-[260px]">
                  <form action={adminModerateListing}>
                    <input type="hidden" name="id" value={l.id} />
                    <input type="hidden" name="decision" value="approve" />
                    <button className="btn w-full">Approuver et publier</button>
                  </form>
                  <form action={adminModerateListing} className="space-y-1.5">
                    <input type="hidden" name="id" value={l.id} />
                    <input type="hidden" name="decision" value="reject" />
                    <select name="note" required defaultValue="" aria-label="Motif du refus" className="field py-2 text-[14px]">
                      <option value="" disabled>Motif du refus…</option>
                      <option>Article contrefait ou non officiel présenté comme officiel</option>
                      <option>Photos insuffisantes ou reprises d&apos;internet</option>
                      <option>Paiement ou contact hors plateforme</option>
                      <option>Article interdit sur Hallyu Ready</option>
                      <option>Description trompeuse ou incomplète</option>
                      <option>Hors univers Hallyu</option>
                    </select>
                    <button className="btn-ghost w-full">Refuser</button>
                  </form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Card>
        <h2 className="font-bold">Règles de vérification</h2>
        <form action={adminSaveModeration} className="mt-3 space-y-4">
          <fieldset className="grid gap-2 sm:grid-cols-3">
            {(
              [
                ["off", "Publication directe", "Seuls les mots surveillés déclenchent une vérification."],
                ["new", "Nouveaux vendeurs", "Les premières annonces de chaque vendeur sont vérifiées."],
                ["all", "Tout vérifier", "Chaque annonce attend ton accord avant d'être en ligne."],
              ] as const
            ).map(([v, t, d]) => (
              <label key={v} className="flex cursor-pointer gap-3 rounded-[12px] border border-line p-3 has-[:checked]:border-ink has-[:checked]:ring-1 has-[:checked]:ring-ink">
                <input type="radio" name="mode" value={v} defaultChecked={cfg.mode === v} className="mt-1 accent-ink" />
                <span>
                  <span className="block font-bold">{t}</span>
                  <span className="text-[13px] text-stone">{d}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <label className="block max-w-xs">
            <span className="text-[13px] font-semibold">Nombre d&apos;annonces vérifiées par nouveau vendeur</span>
            <input name="newSellerCount" type="number" min={1} max={20} defaultValue={cfg.newSellerCount} className="field mt-1" />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Mots surveillés (un par ligne ou séparés par des virgules)</span>
            <textarea name="keywords" rows={3} defaultValue={cfg.keywords.join(", ")} className="field mt-1" />
          </label>
          <label className="flex items-center gap-2 text-[14px] font-semibold">
            <input type="checkbox" name="offPlatform" value="1" defaultChecked={cfg.offPlatform} className="h-5 w-5 accent-ink" />
            Vérifier les annonces qui parlent de PayPal, virement, WhatsApp, numéro de téléphone…
          </label>
          <button className="btn">Enregistrer</button>
        </form>
      </Card>

      {rejected.length > 0 && (
        <Card>
          <h2 className="font-bold">Derniers refus</h2>
          <ul className="mt-2 divide-y divide-line text-[14px]">
            {rejected.map(({ l, pseudo }) => (
              <li key={l.id} className="py-2">
                <Link href={`/annonce/${l.id}`} className="font-semibold hover:underline">{l.title}</Link> · @{pseudo}
                <span className="block text-[13px] text-stone">{l.moderationNote}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
