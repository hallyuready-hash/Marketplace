/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { PARCELS } from "@/lib/shipping-core";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { listings } from "@/lib/schema";
import { CITIES, CONDITIONS, MODES } from "@/lib/constants";
import { updateListing } from "@/app/actions";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modifier l'annonce" };
type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;

export default async function EditListingPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const id = Number((await params).id);
  const user = await requireUser(`/compte/annonces/${id}`);
  const sp = await searchParams;
  const l = id ? await db.query.listings.findFirst({ where: and(eq(listings.id, id), eq(listings.sellerId, user.id)) }) : null;
  if (!l) notFound();
  const editable = l.status === "active";
  const maxMb = process.env.BLOB_READ_WRITE_TOKEN ? 8 : 1.5;

  return (
    <div className="max-w-2xl">
      <Link href="/compte/annonces" className="text-[13px] font-semibold text-stone hover:text-ink">← Mes annonces</Link>
      <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.04em]">Modifier l&apos;annonce</h1>
      <p className="mb-5 text-[14px] text-stone">La catégorie et l&apos;article (groupe, membre, album) ne changent pas. Pour une autre carte, crée une nouvelle annonce.</p>
      <Flash erreur={sp.erreur} ok={sp.ok} />
      {!editable ? (
        <p className="rounded-[12px] bg-muted p-5 text-[14px]">Cette annonce n&apos;est plus en ligne (vendue, réservée ou retirée) : elle ne peut plus être modifiée.</p>
      ) : (
        <form action={updateListing} className="space-y-6">
          <input type="hidden" name="id" value={l.id} />
          <section className="space-y-3">
            <div>
              <label className="label" htmlFor="title">Titre</label>
              <input id="title" name="title" defaultValue={l.title} maxLength={90} className="field" />
            </div>
            <div>
              <label className="label" htmlFor="description">Description</label>
              <textarea id="description" name="description" rows={4} maxLength={2000} defaultValue={l.description ?? ""} className="field" />
            </div>
          </section>

          <section>
            <p className="label">Photos</p>
            {l.images.length > 0 && (
              <div className="mb-3 grid grid-cols-4 gap-2">
                {l.images.map((src) => (
                  <label key={src} className="relative block cursor-pointer">
                    <img src={src} alt="" className="aspect-square w-full rounded-[8px] object-cover" />
                    <span className="absolute inset-x-1 bottom-1 flex items-center gap-1 rounded bg-white/90 px-1.5 py-0.5 text-[11px] font-semibold">
                      <input type="checkbox" name="keep" value={src} defaultChecked /> Garder
                    </span>
                  </label>
                ))}
              </div>
            )}
            <input type="file" name="photos" accept="image/*" multiple className="field py-2 text-[13px]" />
            <p className="mt-1 text-[12px] text-stone">4 photos au total, {String(maxMb).replace(".", ",")} Mo maximum chacune.</p>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="condition">État</label>
              <select id="condition" name="condition" defaultValue={l.condition} className="field">
                {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="city">Remise en main propre</label>
              <select id="city" name="city" defaultValue={l.city ?? ""} className="field">
                <option value="">Envoi uniquement</option>
                {CITIES.map((c) => <option key={c.slug} value={c.slug}>À {c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="parcel">Format du colis</label>
              <select id="parcel" name="parcel" defaultValue={l.parcel} className="field">
                {PARCELS.map((p) => <option key={p.v} value={p.v}>{p.label} · {p.hint}</option>)}
              </select>
            </div>
            {l.universe !== "creations" && (
              <label className="flex items-center gap-2 text-[15px] font-semibold sm:col-span-2">
                <input type="checkbox" name="official" defaultChecked={l.official} className="h-5 w-5 accent-[#E3001B]" />
                Article officiel
              </label>
            )}
          </section>

          <section>
            <p className="label">Mode de vente</p>
            <div className="flex flex-wrap gap-2">
              {MODES.map((m) => (
                <label key={m.value} className="cursor-pointer">
                  <input type="radio" name="mode" value={m.value} defaultChecked={l.mode === m.value} className="peer sr-only" />
                  <span className="block rounded-full border border-line px-4 py-2 text-[14px] font-semibold peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white">{m.label}</span>
                </label>
              ))}
            </div>
            <div className="mt-3 max-w-[220px]">
              <label className="label" htmlFor="price">Prix (€)</label>
              <input id="price" name="price" inputMode="decimal" defaultValue={l.priceCents ? (l.priceCents / 100).toFixed(2).replace(".", ",") : ""} className="field text-[18px] font-bold" />
              <p className="mt-1 text-[12px] text-stone">Ignoré en « Échange uniquement ». En cas de baisse, tes fans sont prévenus.</p>
            </div>
          </section>

          <div className="flex gap-2">
            <button className="btn">Enregistrer</button>
            <Link href={`/annonce/${l.id}`} className="btn-ghost">Annuler</Link>
          </div>
        </form>
      )}
    </div>
  );
}
