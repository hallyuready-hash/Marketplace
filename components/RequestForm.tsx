"use client";

import { useState } from "react";
import { FAN_SUBCATEGORIES, UNIVERSES } from "@/lib/constants";
import CatalogPicker from "./CatalogPicker";
import type { Catalog } from "@/lib/queries";

const MODES = [
  { v: "achat", label: "Je veux l'acheter" },
  { v: "echange", label: "Je veux l'échanger" },
  { v: "both", label: "Les deux" },
];

export default function RequestForm({ catalog, action }: { catalog: Catalog; action: (fd: FormData) => Promise<void> }) {
  const [universe, setUniverse] = useState("kpop");
  const [sub, setSub] = useState("Photocards");
  const [mode, setMode] = useState("achat");
  const [pending, setPending] = useState(false);
  const uni = UNIVERSES.find((u) => u.slug === universe)!;
  const fan = universe === "kpop" && FAN_SUBCATEGORIES.includes(sub);

  return (
    <form action={action} onSubmit={() => setPending(true)} className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-[17px] font-bold">1. Ce que tu cherches</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="universe">Univers</label>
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
            <label className="label" htmlFor="subcategory">Catégorie</label>
            <select id="subcategory" name="subcategory" className="field" value={sub} onChange={(e) => setSub(e.target.value)}>
              {uni.subcategories.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        {fan ? (
          <CatalogPicker groups={catalog.groups} members={catalog.members} albums={catalog.albums} required />
        ) : (
          <details className="rounded-[10px] border border-line p-3">
            <summary className="cursor-pointer text-[14px] font-semibold">Lié à un groupe ? (optionnel)</summary>
            <div className="mt-3">
              <CatalogPicker groups={catalog.groups} members={catalog.members} albums={catalog.albums} withVersion={false} />
            </div>
          </details>
        )}
        <div>
          <label className="label" htmlFor="title">Titre (sinon généré automatiquement)</label>
          <input id="title" name="title" maxLength={90} className="field" placeholder="Ex. PC Felix 5-STAR lucky draw" />
        </div>
        <div>
          <label className="label" htmlFor="description">Précisions</label>
          <textarea id="description" name="description" rows={3} maxLength={1000} className="field" placeholder="État souhaité, version exacte, ce que tu peux proposer en échange…" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-[17px] font-bold">2. Comment</h2>
        <div className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <label key={m.v} className="cursor-pointer">
              <input type="radio" name="mode" value={m.v} checked={mode === m.v} onChange={() => setMode(m.v)} className="peer sr-only" />
              <span className="block rounded-full border border-line px-4 py-2 text-[14px] font-semibold peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white">
                {m.label}
              </span>
            </label>
          ))}
        </div>
        {mode !== "echange" && (
          <div className="max-w-[220px]">
            <label className="label" htmlFor="budget">Budget max (€)</label>
            <input id="budget" name="budget" inputMode="decimal" className="field text-[17px] font-bold" placeholder="15,00" />
          </div>
        )}
      </section>

      <button disabled={pending} className="btn w-full py-3.5">
        {pending ? "Publication…" : "Publier ma recherche"}
      </button>
      <p className="text-center text-[12px] text-stone">
        Les vendeurs qui ont l&apos;article sont prévenus et te proposent leur annonce. Tu choisis l&apos;offre qui te convient.
      </p>
    </form>
  );
}
