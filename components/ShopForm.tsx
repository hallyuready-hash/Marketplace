"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { HANDLE_RULE, handleError, normalizeHandle } from "@/lib/handles";

const ACCENTS = ["#111111", "#E3001B", "#1F7A5A", "#2D4FA3", "#6B4FA0", "#C2457A", "#B8862B", "#0E8A7E"];

type Init = { pseudo: string; shopName: string; bio: string; accent: string; avatar: string | null; banner: string | null };

export default function ShopForm({ init, action, maxMb }: { init: Init; action: (fd: FormData) => Promise<void>; maxMb: number }) {
  const [pseudo, setPseudo] = useState(init.pseudo);
  const [shopName, setShopName] = useState(init.shopName);
  const [bio, setBio] = useState(init.bio);
  const [accent, setAccent] = useState(init.accent || "#111111");
  const [avatar, setAvatar] = useState<string | null>(init.avatar);
  const [banner, setBanner] = useState<string | null>(init.banner);
  const [rmAvatar, setRmAvatar] = useState(false);
  const [rmBanner, setRmBanner] = useState(false);
  const [pending, setPending] = useState(false);
  const handle = normalizeHandle(pseudo);
  const err = handle === init.pseudo ? null : handleError(handle);
  const display = shopName.trim() || `@${handle}`;

  return (
    <form action={action} onSubmit={(e) => (err ? e.preventDefault() : setPending(true))} className="space-y-6">
      {/* Aperçu en direct */}
      <div className="overflow-hidden rounded-[14px] border border-line">
        <div className="h-28 sm:h-36" style={{ background: banner ? "#111" : `linear-gradient(120deg, ${accent}, ${accent}88)` }}>
          {banner && <img src={banner} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="flex items-end gap-3 px-4 pb-4">
          <span className="-mt-8 rounded-full bg-white p-1">
            {avatar ? (
              <img src={avatar} alt="" className="h-16 w-16 rounded-full object-cover" />
            ) : (
              <span className="grid h-16 w-16 place-items-center rounded-full bg-ink text-[24px] font-bold text-white">{display.replace("@", "").slice(0, 1).toUpperCase()}</span>
            )}
          </span>
          <div className="min-w-0 pb-1">
            <p className="truncate text-[18px] font-extrabold tracking-[-0.03em]">{display}</p>
            <p className="text-[13px] text-stone">hallyu-ready.com/@{handle || "…"}</p>
          </div>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="label">Photo de profil</p>
          <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-dashed border-line px-3 py-3 hover:border-ink">
            <span className="text-[22px] leading-none">+</span>
            <span className="text-[14px] font-semibold">Choisir une photo carrée</span>
            <input
              type="file"
              name="avatar"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) { setAvatar(URL.createObjectURL(f)); setRmAvatar(false); }
              }}
            />
          </label>
          {avatar && (
            <label className="mt-2 flex items-center gap-2 text-[13px] text-stone">
              <input type="checkbox" name="avatar_remove" checked={rmAvatar} onChange={(e) => { setRmAvatar(e.target.checked); if (e.target.checked) setAvatar(null); }} />
              Retirer la photo
            </label>
          )}
        </div>
        <div>
          <p className="label">Bannière</p>
          <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-dashed border-line px-3 py-3 hover:border-ink">
            <span className="text-[22px] leading-none">+</span>
            <span className="text-[14px] font-semibold">Image large, 1500 × 500 px conseillé</span>
            <input
              type="file"
              name="banner"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) { setBanner(URL.createObjectURL(f)); setRmBanner(false); }
              }}
            />
          </label>
          {banner && (
            <label className="mt-2 flex items-center gap-2 text-[13px] text-stone">
              <input type="checkbox" name="banner_remove" checked={rmBanner} onChange={(e) => { setRmBanner(e.target.checked); if (e.target.checked) setBanner(null); }} />
              Retirer la bannière
            </label>
          )}
        </div>
        <p className="text-[12px] text-stone sm:col-span-2">JPG ou PNG, {String(maxMb).replace(".", ",")} Mo maximum par image.</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="pseudo">Ton @pseudo</label>
          <div className={`flex items-center rounded-[10px] border bg-white ${err ? "border-alert" : "border-line focus-within:border-ink"}`}>
            <span className="pl-3.5 text-[15px] font-bold text-stone">@</span>
            <input id="pseudo" name="pseudo" value={pseudo} onChange={(e) => setPseudo(e.target.value.replace(/\s/g, ""))} maxLength={21} className="w-full rounded-[10px] bg-transparent px-1 py-3 text-[15px] font-semibold outline-none" />
          </div>
          <p className={`mt-1 text-[12px] ${err ? "font-semibold text-alert" : "text-stone"}`}>{err ?? HANDLE_RULE}</p>
        </div>
        <div>
          <label className="label" htmlFor="shopName">Nom de la boutique (optionnel)</label>
          <input id="shopName" name="shopName" value={shopName} onChange={(e) => setShopName(e.target.value)} maxLength={40} className="field" placeholder="Ex. Le binder de Minji" />
          <p className="mt-1 text-[12px] text-stone">Les noms qui évoquent la plateforme sont refusés.</p>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="bio">Présentation</label>
          <textarea id="bio" name="bio" rows={3} maxLength={280} value={bio} onChange={(e) => setBio(e.target.value)} className="field" placeholder="Collectionneuse Stray Kids et aespa. Envoi en sleeve + toploader sous 48 h." />
          <p className="mt-1 text-right text-[12px] text-stone">{bio.length}/280</p>
        </div>
        <div className="sm:col-span-2">
          <p className="label">Couleur de ta boutique</p>
          <div className="flex flex-wrap gap-2">
            {ACCENTS.map((c) => (
              <label key={c} className="cursor-pointer">
                <input type="radio" name="accent" value={c} checked={accent === c} onChange={() => setAccent(c)} className="peer sr-only" />
                <span className="block h-9 w-9 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-ink" style={{ background: c }} />
              </label>
            ))}
          </div>
        </div>
      </section>

      <button disabled={pending || !!err} className="btn w-full sm:w-auto sm:px-10">
        {pending ? "Enregistrement…" : "Enregistrer ma boutique"}
      </button>
    </form>
  );
}
