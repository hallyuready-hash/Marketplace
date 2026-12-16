"use client";

/* eslint-disable @next/next/no-img-element */
import { useMemo, useRef, useState } from "react";
import { CITIES, CONDITIONS, FAN_SUBCATEGORIES, UNIVERSES, VERSIONS } from "@/lib/constants";
import type { Catalog } from "@/lib/queries";
import { protectCents, type ProtectConfig } from "@/lib/protect-core";
import { PARCELS, cheapestGrid, defaultParcel, type ParcelSize, type ShippingConfig } from "@/lib/shipping-core";

type Prefill = { demande?: string; universe?: string; subcategory?: string; groupId?: number; memberId?: number; albumId?: number };
type Fees = { protect: ProtectConfig; shipping: ShippingConfig; live: boolean; shipZip: string | null };

const STEPS = ["Catégorie", "Article", "Photos", "État", "Mode de vente", "Livraison", "Vérifier"];

const SALE_MODES = [
  { v: "vente", t: "Prix fixe", d: "Tu fixes ton prix, le premier acheteur l'emporte. Le plus rapide.", tag: "Le plus utilisé" },
  { v: "both", t: "Vente ou échange", d: "Tu fixes un prix et tu acceptes aussi des propositions d'échange.", tag: "Plus de chances" },
  { v: "echange", t: "Échange uniquement", d: "Pas de prix : tu échanges ta carte contre une carte qui te manque.", tag: "Pour compléter" },
];

const fmt = (c: number) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

export default function SellWizard({
  catalog,
  action,
  uploads,
  maxPhotoMb = 8,
  fees,
  prefill = {},
}: {
  catalog: Catalog;
  action: (fd: FormData) => Promise<void>;
  uploads: boolean;
  maxPhotoMb?: number;
  fees: Fees;
  prefill?: Prefill;
}) {
  const startUni = UNIVERSES.find((u) => u.slug === prefill.universe) ?? UNIVERSES[0];
  const [step, setStep] = useState(prefill.universe ? 1 : 0);
  const [universe, setUniverse] = useState(startUni.slug);
  const [sub, setSub] = useState(prefill.subcategory && startUni.subcategories.includes(prefill.subcategory) ? prefill.subcategory : startUni.subcategories[0]);
  const [groupId, setGroupId] = useState<number | "">(prefill.groupId ?? "");
  const [memberId, setMemberId] = useState<number | "">(prefill.memberId ?? "");
  const [albumId, setAlbumId] = useState<number | "">(prefill.albumId ?? "");
  const [version, setVersion] = useState("");
  const [title, setTitle] = useState("");
  const [previews, setPreviews] = useState<string[]>([]);
  const [urls, setUrls] = useState("");
  const [condition, setCondition] = useState(CONDITIONS[1]);
  const [official, setOfficial] = useState(true);
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState("vente");
  const [price, setPrice] = useState("");
  const [city, setCity] = useState("");
  const [parcel, setParcel] = useState<ParcelSize | null>(null);
  const [shipZip, setShipZip] = useState(fees.shipZip ?? "");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const uni = UNIVERSES.find((u) => u.slug === universe)!;
  const fan = universe === "kpop" && FAN_SUBCATEGORIES.includes(sub);
  const creation = universe === "creations";
  const isOfficial = creation ? false : official;
  const ms = useMemo(() => catalog.members.filter((m) => m.groupId === groupId), [catalog.members, groupId]);
  const as = useMemo(() => catalog.albums.filter((a) => a.groupId === groupId), [catalog.albums, groupId]);
  const g = catalog.groups.find((x) => x.id === groupId);
  const m = catalog.members.find((x) => x.id === memberId);
  const a = catalog.albums.find((x) => x.id === albumId);
  const autoTitle = [sub === "Photocards" ? "PC" : sub, m?.name ?? g?.name, a?.title, version || null].filter(Boolean).join(" · ");
  const shownTitle = title.trim() || autoTitle;

  const cents = Math.round(parseFloat(price.replace(",", ".")) * 100);
  const validPrice = Number.isFinite(cents) && cents >= 100 && cents <= 500000;
  const buyerFee = validPrice ? protectCents(fees.protect, { universe, protect: "auto" }, cents) : 0;
  const parcelV = parcel ?? defaultParcel(sub);
  const shipFrom = cheapestGrid(fees.shipping, parcelV);

  function validate(s: number): string {
    if (s === 1 && fan && !groupId) return "Choisis le groupe.";
    if (s === 1 && !fan && !title.trim()) return "Donne un titre à ton article.";
    if (s === 4 && mode !== "echange" && !validPrice) return "Indique un prix entre 1 € et 5 000 €.";
    if (s === 3 && universe === "beaute" && condition !== "Neuf / scellé") return "K-beauty : seuls les produits neufs et scellés sont acceptés.";
    return "";
  }
  function next() {
    const e = validate(step);
    setError(e);
    if (!e) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }
  function goTo(s: number) {
    setError("");
    setStep(s);
  }

  return (
    <form
      action={action}
      onSubmit={(e) => {
        for (let s = 0; s < STEPS.length; s++) {
          const err = validate(s);
          if (err) {
            e.preventDefault();
            setError(err);
            setStep(s);
            return;
          }
        }
        setPending(true);
      }}
    >
      {/* Valeurs envoyées au serveur, quel que soit l'écran affiché */}
      {prefill.demande && <input type="hidden" name="demande" value={prefill.demande} />}
      <input type="hidden" name="universe" value={universe} />
      <input type="hidden" name="subcategory" value={sub} />
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="memberId" value={memberId} />
      <input type="hidden" name="albumId" value={albumId} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="condition" value={condition} />
      {isOfficial && <input type="hidden" name="official" value="on" />}
      <input type="hidden" name="official" value="off" />
      <input type="hidden" name="description" value={description} />
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="price" value={mode === "echange" ? "" : price} />
      <input type="hidden" name="city" value={city} />
      <input type="hidden" name="parcel" value={parcelV} />
      <input type="hidden" name="shipZip" value={shipZip} />
      <input type="hidden" name="photo_urls" value={urls} />

      {/* Progression */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-bold">Étape {step + 1} sur {STEPS.length} · {STEPS[step]}</span>
          <span className="text-stone">{Math.round(((step + 1) / STEPS.length) * 100)} %</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-seal transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
        <div className="mt-3 hidden gap-1 sm:flex">
          {STEPS.map((s, i) => (
            <button
              type="button"
              key={s}
              onClick={() => i < step && goTo(i)}
              className={`flex-1 rounded-[6px] px-1 py-1 text-[11px] font-semibold ${i === step ? "bg-ink text-white" : i < step ? "bg-muted text-ink hover:bg-line" : "text-stone"}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mb-4 rounded-[10px] bg-alert/10 px-4 py-3 text-[14px] font-bold text-alert">{error}</p>}

      {/* 1. Catégorie */}
      <section hidden={step !== 0}>
        <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Que vends-tu ?</h2>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {UNIVERSES.map((u) => (
            <button
              type="button"
              key={u.slug}
              onClick={() => {
                setUniverse(u.slug);
                setSub(u.subcategories[0]);
              }}
              className={`rounded-[12px] border-2 p-3 text-left ${universe === u.slug ? "border-ink" : "border-line hover:border-ink/40"}`}
            >
              <span className="font-hangul text-[13px]" style={{ color: u.line }}>{u.hangul}</span>
              <span className="mt-1 block text-[15px] font-bold leading-tight">{u.name}</span>
            </button>
          ))}
        </div>
        <p className="mb-2 mt-6 text-[14px] font-bold">Catégorie</p>
        <div className="flex flex-wrap gap-2">
          {uni.subcategories.map((s) => (
            <Pill key={s} active={sub === s} onClick={() => setSub(s)}>{s}</Pill>
          ))}
        </div>
        {uni.note && <p className="mt-4 rounded-[10px] bg-muted px-3 py-2 text-[13px]">{uni.note}</p>}
      </section>

      {/* 2. Article */}
      <section hidden={step !== 1}>
        <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Quel article exactement ?</h2>
        <p className="text-[14px] text-stone">Plus c&apos;est précis, plus les fans le trouvent (et plus leurs alertes se déclenchent).</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="w-group">Groupe{fan ? " *" : " (optionnel)"}</label>
            <select id="w-group" className="field" value={groupId} onChange={(e) => { setGroupId(e.target.value ? Number(e.target.value) : ""); setMemberId(""); setAlbumId(""); }}>
              <option value="">— Choisir —</option>
              {catalog.groups.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
          {groupId !== "" && (
            <>
              <div>
                <label className="label" htmlFor="w-member">Membre</label>
                <select id="w-member" className="field" value={memberId} onChange={(e) => setMemberId(e.target.value ? Number(e.target.value) : "")}>
                  <option value="">Tout le groupe</option>
                  {ms.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="w-album">Album / ère</label>
                <select id="w-album" className="field" value={albumId} onChange={(e) => setAlbumId(e.target.value ? Number(e.target.value) : "")}>
                  <option value="">Non précisé</option>
                  {as.map((x) => <option key={x.id} value={x.id}>{x.title}{x.year ? ` (${x.year})` : ""}</option>)}
                </select>
              </div>
            </>
          )}
          {fan && (
            <div className="sm:col-span-2">
              <p className="label">Version</p>
              <div className="flex flex-wrap gap-2">
                {VERSIONS.map((v) => <Pill key={v} active={version === v} onClick={() => setVersion(version === v ? "" : v)}>{v}</Pill>)}
              </div>
            </div>
          )}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="w-title">Titre{fan ? " (sinon généré automatiquement)" : " *"}</label>
            <input id="w-title" maxLength={90} className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={autoTitle || "Ex. Hoodie oversize taille M"} />
          </div>
        </div>
      </section>

      {/* 3. Photos */}
      <section hidden={step !== 2}>
        <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Ajoute tes photos</h2>
        <p className="text-[14px] text-stone">Jusqu&apos;à 4 photos. Recto, verso, et un gros plan des coins : les annonces avec photos se vendent bien mieux.</p>
        {uploads ? (
          <>
            <input
              ref={fileRef}
              type="file"
              name="photos"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => setPreviews(Array.from(e.target.files ?? []).slice(0, 4).map((f) => URL.createObjectURL(f)))}
            />
            <button type="button" onClick={() => fileRef.current?.click()} className="mt-4 grid w-full place-items-center rounded-[12px] border-2 border-dashed border-line px-4 py-10 text-center hover:border-ink">
              <span className="text-[28px] leading-none">+</span>
              <span className="mt-1 font-bold">Choisir des photos</span>
              <span className="text-[12px] text-stone">JPG ou PNG, {String(maxPhotoMb).replace(".", ",")} Mo maximum par photo</span>
            </button>
          </>
        ) : (
          <div className="mt-4">
            <p className="rounded-[10px] bg-muted px-3 py-2 text-[13px]">L&apos;envoi de fichiers s&apos;active avec Vercel Blob. En attendant, colle des liens d&apos;images (un par ligne).</p>
            <textarea rows={3} className="field mt-2 text-[13px]" value={urls} onChange={(e) => setUrls(e.target.value)} placeholder="https://…" />
          </div>
        )}
        {previews.length > 0 && (
          <div className="mt-4 grid grid-cols-4 gap-2">
            {previews.map((src, i) => (
              <div key={src} className="relative aspect-square overflow-hidden rounded-[8px] bg-muted">
                <img src={src} alt="" className="h-full w-full object-cover" />
                {i === 0 && <span className="absolute left-1 top-1 rounded bg-ink px-1.5 text-[10px] font-bold text-white">Couverture</span>}
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-[12px] text-stone">Tu peux aussi publier sans photo et en ajouter plus tard.</p>
      </section>

      {/* 4. État */}
      <section hidden={step !== 3}>
        <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Dans quel état ?</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {CONDITIONS.map((c) => (
            <button type="button" key={c} onClick={() => setCondition(c)} className={`rounded-[10px] border-2 px-4 py-3 text-left font-bold ${condition === c ? "border-ink" : "border-line"}`}>
              {c}
            </button>
          ))}
        </div>
        {creation ? (
          <p className="mt-4 rounded-[10px] bg-muted px-3 py-2 text-[13px]">Création de fan : l&apos;annonce sera marquée « non officiel ».</p>
        ) : (
          <label className="mt-4 flex items-center gap-2 text-[15px] font-bold">
            <input type="checkbox" checked={official} onChange={(e) => setOfficial(e.target.checked)} className="h-5 w-5 accent-[#E3001B]" />
            Article officiel (pas de fanmade ni de copie)
          </label>
        )}
        <label className="label mt-4" htmlFor="w-desc">Description</label>
        <textarea id="w-desc" rows={4} maxLength={2000} className="field" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Défauts éventuels, envoi en sleeve + toploader, échange possible contre…" />
      </section>

      {/* 5. Mode de vente */}
      <section hidden={step !== 4}>
        <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Choisis ton mode de vente</h2>
        <div className="mt-4 grid gap-2 md:grid-cols-3">
          {SALE_MODES.map((s) => (
            <button type="button" key={s.v} onClick={() => setMode(s.v)} className={`rounded-[12px] border-2 p-4 text-left ${mode === s.v ? "border-ink" : "border-line hover:border-ink/40"}`}>
              <span className={`inline-block rounded-[4px] px-1.5 py-0.5 text-[11px] font-bold ${mode === s.v ? "bg-seal text-white" : "bg-muted"}`}>{s.tag}</span>
              <span className="mt-2 block text-[17px] font-bold">{s.t}</span>
              <span className="mt-1 block text-[13px] text-stone">{s.d}</span>
            </button>
          ))}
        </div>
        {mode !== "echange" && (
          <div className="mt-6 grid items-start gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="w-price">Ton prix</label>
              <div className="relative">
                <input id="w-price" inputMode="decimal" className="field pr-10 text-[22px] font-extrabold" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="8,00" />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[18px] font-bold text-stone">€</span>
              </div>
            </div>
            <div className="rounded-[12px] bg-muted p-4 text-[14px]">
              <div className="flex justify-between"><span>Tu reçois</span><strong className="text-[18px] text-jade">{validPrice ? fmt(cents) : "—"}</strong></div>
              <p className="text-[12px] text-stone">
                0 % de commission.{" "}
                Tu reçois le prix de ton article. L&apos;étiquette d&apos;envoi prépayée t&apos;est fournie dès que la commande est payée.
              </p>
              <div className="mt-3 border-t border-line pt-2 text-[13px] text-stone">
                <div className="flex justify-between"><span>L&apos;acheteur paie</span><span>{validPrice ? `dès ${fmt(cents + buyerFee + shipFrom)}` : "—"}</span></div>
                <div className="flex justify-between"><span>dont Hallyu Ready Protect</span><span>{validPrice ? (buyerFee ? fmt(buyerFee) : "offert") : "—"}</span></div>
                <div className="flex justify-between"><span>dont livraison (étiquette fournie)</span><span>{fees.live ? "selon distance" : `dès ${fmt(shipFrom)}`}</span></div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 6. Livraison */}
      <section hidden={step !== 5}>
        <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Comment l&apos;acheteur le reçoit ?</h2>
        <p className="mt-1 text-[14px] text-stone">
          L&apos;acheteur choisit point relais {fees.shipping.relayCarrier}, livraison à domicile ou main propre. Tu envoies sous 5 jours.
        </p>
        <p className="label mt-5">Format du colis</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {PARCELS.map((pc) => (
            <label key={pc.v} className={`flex cursor-pointer items-start gap-3 rounded-[12px] border px-4 py-3 ${parcelV === pc.v ? "border-ink ring-1 ring-ink" : "border-line"}`}>
              <input type="radio" name="_parcel" checked={parcelV === pc.v} onChange={() => setParcel(pc.v)} className="mt-1 accent-ink" />
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-2 font-bold">
                  {pc.label}
                  {!fees.live && <span className="text-[13px] font-semibold text-stone">dès {fmt(cheapestGrid(fees.shipping, pc.v))}</span>}
                </span>
                <span className="block text-[12px] text-stone">{pc.hint}</span>
              </span>
            </label>
          ))}
        </div>
        <label className="label mt-5" htmlFor="w-zip">Code postal d&apos;expédition</label>
        <input
          id="w-zip"
          inputMode="numeric"
          maxLength={5}
          className="field max-w-[180px]"
          value={shipZip}
          onChange={(e) => setShipZip(e.target.value.replace(/\D/g, "").slice(0, 5))}
          placeholder="59000"
        />
        <p className="mt-1 text-[12px] text-stone">Sert à calculer les frais de port exacts. Il n&apos;est jamais affiché.</p>
        <label className="label mt-5" htmlFor="w-city">Remise en main propre (optionnel)</label>
        <select id="w-city" className="field max-w-sm" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">Non, envoi uniquement</option>
          {CITIES.map((c) => <option key={c.slug} value={c.slug}>Oui, à {c.name}</option>)}
        </select>
        <p className="mt-2 text-[12px] text-stone">Ton annonce apparaîtra aussi sur la page de ta ville. Le paiement passe toujours par Hallyu Ready.</p>
      </section>

      {/* 7. Vérifier */}
      <section hidden={step !== 6}>
        <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Vérifie avant de publier</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-[160px_1fr]">
          <div className="rounded-[8px] bg-muted p-[5px]">
            <div className="flex aspect-pc flex-col justify-end overflow-hidden rounded-[5px] p-2.5" style={{ background: previews[0] ? undefined : g?.color ?? "#2A2A2E", color: g?.textColor ?? "#fff" }}>
              {previews[0] ? <img src={previews[0]} alt="" className="h-full w-full object-cover" /> : <span className="text-[17px] font-extrabold leading-none">{m?.name ?? g?.name ?? sub}</span>}
            </div>
          </div>
          <dl className="divide-y divide-line rounded-[12px] border border-line text-[14px]">
            <Row k="Titre" v={shownTitle || "—"} onEdit={() => goTo(1)} />
            <Row k="Catégorie" v={`${uni.name} · ${sub}`} onEdit={() => goTo(0)} />
            <Row k="État" v={`${condition} · ${isOfficial ? "officiel" : "non officiel"}`} onEdit={() => goTo(3)} />
            <Row k="Mode de vente" v={SALE_MODES.find((s) => s.v === mode)!.t + (mode !== "echange" && validPrice ? ` · ${fmt(cents)}` : "")} onEdit={() => goTo(4)} />
            <Row k="Livraison" v={`Colis ${PARCELS.find((x) => x.v === parcelV)!.label.toLowerCase()}${city ? ` · main propre possible à ${CITIES.find((c) => c.slug === city)?.name}` : ""}`} onEdit={() => goTo(5)} />
            <Row k="Photos" v={previews.length ? `${previews.length} photo(s)` : urls.trim() ? "Liens d'images" : "Aucune"} onEdit={() => goTo(2)} />
          </dl>
        </div>
        <p className="mt-4 text-[13px] text-stone">
          En publiant, tu confirmes que l&apos;article t&apos;appartient et respecte les règles (pas de contrefaçon, pas de billets de concert).
          {prefill.demande && " Ton annonce sera aussi proposée directement au fan qui la cherche."}
        </p>
      </section>

      {/* Navigation */}
      <div className="sticky bottom-0 -mx-4 mt-8 flex gap-2 border-t border-line bg-white px-4 py-3 sm:static sm:mx-0 sm:border-0 sm:p-0">
        {step > 0 && (
          <button key="retour" type="button" onClick={() => goTo(step - 1)} className="btn-ghost">Retour</button>
        )}
        {step < STEPS.length - 1 ? (
          <button key="suivant" type="button" onClick={next} className="btn flex-1 sm:flex-none sm:px-10">Continuer</button>
        ) : (
          <button key="publier" type="submit" disabled={pending} className="btn flex-1 bg-seal hover:bg-seal sm:flex-none sm:px-10">
            {pending ? "Publication…" : "Publier l'annonce"}
          </button>
        )}
      </div>
    </form>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-full border px-3.5 py-1.5 text-[14px] font-semibold ${active ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>
      {children}
    </button>
  );
}

function Row({ k, v, onEdit }: { k: string; v: string; onEdit: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-2.5">
      <dt className="w-28 shrink-0 text-stone">{k}</dt>
      <dd className="flex-1 font-semibold">{v}</dd>
      <button type="button" onClick={onEdit} className="text-[13px] font-semibold text-stone underline">Modifier</button>
    </div>
  );
}
