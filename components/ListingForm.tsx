"use client";

import { useState } from "react";
import { CITIES, CONDITIONS, FAN_SUBCATEGORIES, MODES, UNIVERSES } from "@/lib/constants";
import CatalogPicker from "./CatalogPicker";
import type { Catalog } from "@/lib/queries";

export default function ListingForm({
  catalog,
  action,
  uploads,
  prefill = {},
}: {
  catalog: Catalog;
  action: (fd: FormData) => Promise<void>;
  uploads: boolean;
  prefill?: { demande?: string; universe?: string; subcategory?: string; groupId?: number; memberId?: number; albumId?: number };
}) {
  const startUni = UNIVERSES.find((u) => u.slug === prefill.universe) ?? UNIVERSES[0];
  const [universe, setUniverse] = useState(startUni.slug);
  const [sub, setSub] = useState(
    prefill.subcategory && startUni.subcategories.includes(prefill.subcategory) ? prefill.subcategory : "Photocards"
  );
  const [mode, setMode] = useState("vente");
  const uni = UNIVERSES.find((u) => u.slug === universe)!;
  const fan = universe === "kpop" && FAN_SUBCATEGORIES.includes(sub);
  const [pending, setPending] = useState(false);

  return (
    <form action={action} onSubmit={() => setPending(true)} className="space-y-6">
      {prefill.demande && <input type="hidden" name="demande" value={prefill.demande} />}
      <fieldset className="panel space-y-3 p-4">
        <legend className="stamp px-1 text-lg">1 · Quoi ?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="universe">Univers *</label>
            <select
              id="universe"
              name="universe"
              className="field"
              value={universe}
              onChange={(e) => {
                setUniverse(e.target.value);
                setSub(UNIVERSES.find((u) => u.slug === e.target.value)!.subcategories[0]);
              }}
            >
              {UNIVERSES.map((u) => (
                <option key={u.slug} value={u.slug}>{u.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="subcategory">Catégorie *</label>
            <select id="subcategory" name="subcategory" className="field" value={sub} onChange={(e) => setSub(e.target.value)}>
              {uni.subcategories.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        {uni.note && <p className="tag border-seal/30 text-seal">{uni.note}</p>}
        {fan ? (
          <CatalogPicker groups={catalog.groups} members={catalog.members} albums={catalog.albums} required defaults={{ groupId: prefill.groupId, memberId: prefill.memberId, albumId: prefill.albumId }} />
        ) : (
          <details className="border-2 border-dashed border-line p-3">
            <summary className="cursor-pointer text-xs font-bold">Lié à un groupe ? (optionnel)</summary>
            <div className="mt-3">
              <CatalogPicker groups={catalog.groups} members={catalog.members} albums={catalog.albums} withVersion={false} />
            </div>
          </details>
        )}
        <div>
          <label className="label" htmlFor="title">Titre (sinon généré automatiquement)</label>
          <input id="title" name="title" maxLength={90} className="field" placeholder="Ex. PC Felix 5-STAR version Lucky draw" />
        </div>
      </fieldset>

      <fieldset className="panel space-y-3 p-4">
        <legend className="stamp px-1 text-lg">2 · Dans quel état ?</legend>
        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((c, i) => (
            <label key={c} className="cursor-pointer">
              <input type="radio" name="condition" value={c} defaultChecked={i === 1} className="peer sr-only" />
              <span className="block rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-bold peer-checked:bg-ink peer-checked:text-white peer-checked:border-ink peer-checked:shadow-glow-sm">
                {c}
              </span>
            </label>
          ))}
        </div>
        {universe === "creations" ? (
          <p className="rounded-[10px] bg-muted px-3 py-2 text-[13px]">Création de fan : l&apos;annonce sera marquée « non officiel ».</p>
        ) : (
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" name="official" value="on" defaultChecked className="h-5 w-5 accent-[#E3001B]" />
            Article officiel (pas de fanmade ni de copie)
          </label>
        )}
        <input type="hidden" name="official" value="off" />
        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea id="description" name="description" rows={4} maxLength={2000} className="field" placeholder="Défauts éventuels, sleeve fournie, envoi en toploader…" />
        </div>
      </fieldset>

      <fieldset className="panel space-y-3 p-4">
        <legend className="stamp px-1 text-lg">3 · Photos</legend>
        {uploads ? (
          <input type="file" name="photos" accept="image/*" multiple className="field" />
        ) : (
          <p className="text-sm text-stone">L&apos;upload de photos s&apos;active avec Vercel Blob (voir le guide). En attendant, colle des liens d&apos;images :</p>
        )}
        <textarea name="photo_urls" rows={2} className="field text-xs" placeholder="https://… (un lien par ligne, 4 max)" />
      </fieldset>

      <fieldset className="panel space-y-3 p-4">
        <legend className="stamp px-1 text-lg">4 · Vente ou échange</legend>
        <div className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <label key={m.value} className="cursor-pointer">
              <input type="radio" name="mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} className="peer sr-only" />
              <span className="block rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-bold peer-checked:bg-ink peer-checked:text-white peer-checked:border-ink peer-checked:shadow-glow-sm">
                {m.label}
              </span>
            </label>
          ))}
        </div>
        {mode !== "echange" && (
          <div className="max-w-[200px]">
            <label className="label" htmlFor="price">Prix (€) *</label>
            <input id="price" name="price" inputMode="decimal" required className="field text-lg" placeholder="8,00" />
          </div>
        )}
        <div className="max-w-[280px]">
          <label className="label" htmlFor="city">Ma ville (remise en main propre possible)</label>
          <select id="city" name="city" className="field" defaultValue="">
            <option value="">Envoi uniquement</option>
            {CITIES.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>
        <p className="text-xs text-stone">0 % de commission vendeur. L&apos;acheteur paie la protection et l&apos;envoi.</p>
      </fieldset>

      <button disabled={pending} className="btn-ink w-full py-3 text-base">
        {pending ? "Publication…" : "Publier l'annonce"}
      </button>
    </form>
  );
}
