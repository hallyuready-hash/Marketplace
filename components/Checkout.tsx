"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Shield from "@/components/Shield";
import { checkout } from "@/app/actions";
import type { Quote, ShipMethod } from "@/lib/shipping-core";
import type { RelayPoint } from "@/lib/schema";

type Props = {
  listing: { id: number; title: string; image?: string; meta: string; parcelLabel: string; cityName?: string; sellerPseudo: string };
  itemCents: number;
  listCents: number;
  protectCents: number;
  offerId?: number;
  prefill: { firstName: string; lastName: string; phone: string; zip: string; line1: string; line2: string; city: string };
  packlinkOn: boolean;
  mrBrand: string;
  demo: boolean;
  error?: string;
  walletCents: number;
  savedRelay?: RelayPoint | null;
};

const fmt = (c: number) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const STEPS = ["Livraison", "Coordonnées", "Paiement"];

export default function Checkout(p: Props) {
  const [step, setStep] = useState(0);
  const [zip, setZip] = useState(p.prefill.zip);
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [warning, setWarning] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState<ShipMethod | null>(null);
  const [relay, setRelay] = useState<RelayPoint | null>(null);
  const [f, setF] = useState(p.prefill);
  const [cgv, setCgv] = useState(false);
  const [protectOpen, setProtectOpen] = useState(false);
  const [useWallet, setUseWallet] = useState(p.walletCents > 0);

  const zipOk = /^\d{5}$/.test(zip);
  const quote = quotes?.find((q) => q.method === method) ?? null;
  const shipCents = quote?.cents ?? 0;
  const total = p.itemCents + p.protectCents + shipCents;
  const walletUse = useWallet ? Math.min(p.walletCents, total) : 0;
  const toPay = total - walletUse;

  async function loadQuotes(z = zip) {
    if (!/^\d{5}$/.test(z)) return;
    setLoading(true);
    setRelay(null);
    try {
      const r = await fetch(`/api/livraison?annonce=${p.listing.id}&cp=${z}`);
      const j = await r.json();
      setQuotes(j.quotes ?? []);
      setWarning(j.warning);
      setMethod((m) => (j.quotes?.some((q: Quote) => q.method === m) ? m : (j.quotes?.[0]?.method ?? null)));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (zipOk) loadQuotes(zip);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (k: keyof Props["prefill"]) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const step1Ok = !!quote && (method !== "relais" || !!relay);
  const phoneOk = f.phone.replace(/\D/g, "").length >= 9;
  const step2Ok =
    !!f.firstName.trim() && !!f.lastName.trim() && (method === "main_propre" || phoneOk) && (method !== "domicile" || (!!f.line1.trim() && !!f.city.trim()));

  return (
    <form action={checkout} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* Valeurs envoyées au serveur (tout est recalculé côté serveur) */}
      <input type="hidden" name="listingId" value={p.listing.id} />
      {p.offerId && <input type="hidden" name="offerId" value={p.offerId} />}
      <input type="hidden" name="method" value={method ?? ""} />
      <input type="hidden" name="cp" value={zip} />
      <input type="hidden" name="useWallet" value={useWallet ? "1" : ""} />
      {relay && (
        <>
          <input type="hidden" name="relayId" value={relay.id} />
          <input type="hidden" name="relayName" value={relay.name} />
          <input type="hidden" name="relayAddress" value={relay.address} />
          <input type="hidden" name="relayZip" value={relay.zip} />
          <input type="hidden" name="relayCity" value={relay.city} />
        </>
      )}

      <div className="min-w-0">
        {/* Étapes */}
        <ol className="mb-6 grid grid-cols-3 gap-2">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button
                type="button"
                disabled={i > step}
                onClick={() => setStep(i)}
                className={`w-full border-t-[3px] pt-2 text-left text-[13px] font-bold ${i <= step ? "border-ink text-ink" : "border-line text-stone"}`}
              >
                <span className="text-stone">{i + 1}.</span> {s}
              </button>
            </li>
          ))}
        </ol>

        {p.error && (
          <div role="alert" className="mb-5 rounded-[10px] border border-alert/30 bg-alert/10 px-4 py-3 font-bold text-alert">
            {p.error}
          </div>
        )}

        {/* 1 · Livraison */}
        <section hidden={step !== 0}>
          <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Où veux-tu recevoir l&apos;article ?</h2>
          <label htmlFor="zip" className="mt-4 block text-[13px] font-semibold">Ton code postal</label>
          <div className="mt-1 flex max-w-[360px] gap-2">
            <input
              id="zip"
              inputMode="numeric"
              maxLength={5}
              value={zip}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 5);
                setZip(v);
                if (v.length === 5) loadQuotes(v);
              }}
              placeholder="75011"
              className="field"
            />
            <button type="button" onClick={() => loadQuotes()} disabled={!zipOk || loading} className="btn shrink-0">
              {loading ? "…" : "Voir"}
            </button>
          </div>
          <p className="mt-1.5 text-[12px] text-stone">
            Colis {p.listing.parcelLabel.toLowerCase()} · envoyé par @{p.listing.sellerPseudo}
          </p>

          {quotes && (
            <fieldset className="mt-5 space-y-2">
              <legend className="mb-2 text-[13px] font-semibold">Mode de livraison</legend>
              {quotes.length === 0 && <p className="text-[14px] text-alert">Aucun mode de livraison disponible.</p>}
              {quotes.map((q) => (
                <label
                  key={q.method}
                  className={`flex cursor-pointer items-center gap-3 rounded-[12px] border px-4 py-3.5 ${method === q.method ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/40"}`}
                >
                  <input type="radio" name="_m" checked={method === q.method} onChange={() => { setMethod(q.method); setRelay(null); }} className="accent-ink" />
                  <MethodIcon m={q.method} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">
                      {q.method === "relais" ? "Point relais" : q.method === "domicile" ? "À domicile" : "Remise en main propre"}
                    </span>
                    <span className="block text-[13px] text-stone">
                      {q.method === "main_propre"
                        ? `À ${p.listing.cityName ?? "convenir avec le vendeur"} · paiement toujours protégé`
                        : [q.carrier, q.delay].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="shrink-0 font-extrabold">{q.cents ? fmt(q.cents) : "Gratuit"}</span>
                </label>
              ))}
              {warning && <p className="text-[12px] text-stone">{warning}</p>}
            </fieldset>
          )}

          {method === "relais" && quote && (
            <RelayPicker
              key={`${zip}-${quote.serviceId ?? "mr"}`}
              zip={zip}
              serviceId={quote.serviceId}
              packlinkOn={p.packlinkOn}
              mrBrand={p.mrBrand}
              value={relay}
              onChange={setRelay}
              saved={p.savedRelay}
            />
          )}

          <div className="mt-6">
            <button key="next1" type="button" disabled={!step1Ok} onClick={() => setStep(1)} className="btn w-full sm:w-auto">
              Continuer
            </button>
          </div>
        </section>

        {/* 2 · Coordonnées */}
        <section hidden={step !== 1}>
          <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Tes coordonnées</h2>
          <p className="mt-1 text-[14px] text-stone">
            {method === "main_propre"
              ? "Pour que le vendeur te reconnaisse au rendez-vous."
              : "Pour l'étiquette du colis et le SMS du transporteur. Le vendeur ne voit que ce qui est nécessaire à l'envoi."}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Prénom" name="firstName" value={f.firstName} onChange={set("firstName")} autoComplete="given-name" />
            <Field label="Nom" name="lastName" value={f.lastName} onChange={set("lastName")} autoComplete="family-name" />
            <Field
              label={method === "main_propre" ? "Téléphone (facultatif)" : "Téléphone mobile"}
              name="phone"
              value={f.phone}
              onChange={set("phone")}
              autoComplete="tel"
              inputMode="tel"
              required={method !== "main_propre"}
              className="sm:col-span-2"
            />
            {method === "domicile" && (
              <>
                <Field label="Adresse" name="line1" value={f.line1} onChange={set("line1")} autoComplete="address-line1" className="sm:col-span-2" />
                <Field label="Complément (bâtiment, étage…)" name="line2" value={f.line2} onChange={set("line2")} autoComplete="address-line2" className="sm:col-span-2" required={false} />
                <div>
                  <span className="text-[13px] font-semibold">Code postal</span>
                  <div className="mt-1 flex items-center justify-between rounded-[10px] bg-muted px-3.5 py-3 text-[15px]">
                    {zip}
                    <button type="button" onClick={() => setStep(0)} className="text-[12px] font-semibold underline">Modifier</button>
                  </div>
                </div>
                <Field label="Ville" name="city" value={f.city} onChange={set("city")} autoComplete="address-level2" />
              </>
            )}
          </div>
          <label className="mt-4 flex items-center gap-2 text-[14px]">
            <input type="checkbox" name="saveInfo" value="1" defaultChecked className="h-4 w-4 accent-ink" />
            Enregistrer ces informations de livraison pour mes prochains achats
          </label>
          {method === "relais" && relay && (
            <p className="mt-4 rounded-[10px] bg-muted px-4 py-3 text-[14px]">
              <span className="font-bold">Livraison au relais :</span> {relay.name}, {relay.address}, {relay.zip} {relay.city}
            </p>
          )}
          <div className="mt-6 flex gap-2">
            <button key="back2" type="button" onClick={() => setStep(0)} className="btn-ghost">Retour</button>
            <button key="next2" type="button" disabled={!step2Ok} onClick={() => setStep(2)} className="btn flex-1 sm:flex-none">
              Continuer vers le paiement
            </button>
          </div>
        </section>

        {/* 3 · Paiement */}
        <section hidden={step !== 2}>
          <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">Vérifie et paie</h2>
          <dl className="mt-4 divide-y divide-line rounded-[12px] border border-line text-[14px]">
            <Recap k="Livraison">
              {method === "main_propre"
                ? `Remise en main propre${p.listing.cityName ? ` à ${p.listing.cityName}` : ""}`
                : method === "relais"
                  ? `${quote?.carrier} · ${relay?.name}, ${relay?.zip} ${relay?.city}`
                  : `${quote?.carrier} · ${f.line1}, ${zip} ${f.city}`}
            </Recap>
            <Recap k="Destinataire">
              {f.firstName} {f.lastName}
              {f.phone ? ` · ${f.phone}` : ""}
            </Recap>
          </dl>

          <div className="mt-4 flex items-start gap-3 rounded-[12px] border border-ink p-4">
            <Shield size={26} className="mt-0.5 shrink-0 text-seal" />
            <div className="text-[14px]">
              <p className="font-extrabold">Hallyu Ready Protect inclus</p>
              <p className="mt-0.5 text-stone">
                Ton argent reste bloqué jusqu&apos;à ce que tu confirmes la réception. Article non reçu, abîmé ou non conforme : tu es remboursé·e.
              </p>
            </div>
          </div>

          {p.walletCents > 0 && (
            <label className={`mt-4 flex cursor-pointer items-center gap-3 rounded-[12px] border p-4 ${useWallet ? "border-ink ring-1 ring-ink" : "border-line"}`}>
              <input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} className="h-5 w-5 accent-ink" />
              <span className="flex-1 text-[14px]">
                <span className="block font-bold">Utiliser mon wallet</span>
                <span className="text-stone">Solde disponible : {fmt(p.walletCents)}</span>
              </span>
              {useWallet && <span className="font-extrabold">−{fmt(walletUse)}</span>}
            </label>
          )}

          <label className="mt-4 flex items-start gap-2.5 text-[14px]">
            <input type="checkbox" name="cgv" value="1" checked={cgv} onChange={(e) => setCgv(e.target.checked)} className="mt-1 h-4 w-4 accent-ink" />
            <span>
              J&apos;accepte les <Link href="/cgv" target="_blank" className="underline">conditions générales de vente</Link> et je confirme avoir 18 ans ou plus.
            </span>
          </label>

          <div className="mt-6 flex gap-2">
            <button key="back3" type="button" onClick={() => setStep(1)} className="btn-ghost">Retour</button>
            <button key="pay" type="submit" disabled={!cgv || !step1Ok || !step2Ok} className="btn flex-1 bg-seal hover:bg-seal/90">
              {toPay === 0 ? `Payer avec mon wallet (${fmt(total)})` : `Payer ${fmt(toPay)}`}
            </button>
          </div>
          <p className="mt-2 text-[12px] text-stone">
            {toPay === 0
              ? "Payé entièrement avec ton wallet, sans passer par la carte."
              : p.demo
                ? "Mode démo : aucun paiement réel n'est effectué."
                : "Paiement sécurisé par Stripe : carte bancaire, Apple Pay, Google Pay."}
          </p>
        </section>
      </div>

      {/* Récapitulatif */}
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-[14px] border border-line p-5">
          <div className="flex gap-3">
            <span className="h-24 w-[72px] shrink-0 overflow-hidden rounded-[8px] bg-muted">
              {p.listing.image && <img src={p.listing.image} alt="" className="h-full w-full object-cover" />}
            </span>
            <span className="min-w-0">
              <span className="line-clamp-2 font-bold">{p.listing.title}</span>
              <span className="mt-0.5 block text-[13px] text-stone">{p.listing.meta}</span>
            </span>
          </div>
          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-[14px]">
            <div className="flex justify-between">
              <dt>Article</dt>
              <dd>
                {p.itemCents !== p.listCents && <s className="mr-1.5 text-stone">{fmt(p.listCents)}</s>}
                {fmt(p.itemCents)}
              </dd>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <dt>
                  <button type="button" onClick={() => setProtectOpen(!protectOpen)} className="flex items-center gap-1.5 text-left">
                    <Shield size={16} className="text-seal" />
                    <span className="font-semibold">Hallyu Ready Protect</span>
                    <span className="text-[12px] text-stone">{protectOpen ? "−" : "ⓘ"}</span>
                  </button>
                </dt>
                <dd>{p.protectCents ? fmt(p.protectCents) : <span className="font-bold text-jade">Offert</span>}</dd>
              </div>
              {protectOpen && (
                <ul className="mt-2 space-y-1 rounded-[8px] bg-muted p-3 text-[12px] leading-snug">
                  <li>✓ Paiement bloqué jusqu&apos;à ta confirmation de réception</li>
                  <li>✓ Remboursement si le colis n&apos;arrive pas</li>
                  <li>✓ Remboursement si l&apos;article ne correspond pas à l&apos;annonce</li>
                  <li>✓ Support Hallyu Ready en cas de litige</li>
                </ul>
              )}
            </div>
            <div className="flex justify-between">
              <dt>Livraison</dt>
              <dd>{quote ? (quote.cents ? fmt(quote.cents) : "Gratuit") : <span className="text-stone">à choisir</span>}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-[17px] font-extrabold">
              <dt>Total</dt>
              <dd>{fmt(total)}</dd>
            </div>
            {walletUse > 0 && (
              <>
                <div className="flex justify-between text-jade">
                  <dt>Payé avec le wallet</dt>
                  <dd>−{fmt(walletUse)}</dd>
                </div>
                <div className="flex justify-between font-extrabold">
                  <dt>Reste à payer</dt>
                  <dd>{fmt(toPay)}</dd>
                </div>
              </>
            )}
          </dl>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-stone">
          <Shield size={14} className="text-ink" /> 0 % de commission pour le vendeur, l&apos;argent lui est versé après ta confirmation.
        </p>
      </aside>
    </form>
  );
}

function Field({
  label,
  className = "",
  required = true,
  ...rest
}: { label: string; className?: string; required?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`block ${className}`}>
      <span className="text-[13px] font-semibold">{label}</span>
      <input {...rest} required={required} className="field mt-1" />
    </label>
  );
}

function Recap({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 px-4 py-3">
      <dt className="w-28 shrink-0 text-stone">{k}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  );
}

function MethodIcon({ m }: { m: ShipMethod }) {
  const d =
    m === "relais"
      ? "M4 9.5 12 4l8 5.5V20H4V9.5Zm5 10.5v-6h6v6"
      : m === "domicile"
        ? "M3 11 12 4l9 7M5.5 9.5V20h13V9.5"
        : "M7 11.5 4.5 14a2 2 0 0 0 0 2.8l1.2 1.2a2 2 0 0 0 2.8 0l1-1M17 12.5l2.5-2.5a2 2 0 0 0 0-2.8L18.3 6a2 2 0 0 0-2.8 0L12 9.5l3 3";
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={d} />
      </svg>
    </span>
  );
}

/* ───────────── Choix du point relais ───────────── */

declare global {
  interface Window {
    jQuery?: ((sel: string) => { MR_ParcelShopPicker: (o: Record<string, unknown>) => void }) & { fn?: unknown };
  }
}

function loadScript(src: string) {
  return new Promise<void>((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) return res();
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.onload = () => res();
    s.onerror = () => rej(new Error(src));
    document.head.appendChild(s);
  });
}

function RelayPicker({
  zip,
  serviceId,
  packlinkOn,
  mrBrand,
  value,
  onChange,
  saved,
}: {
  saved?: RelayPoint | null;
  zip: string;
  serviceId?: string;
  packlinkOn: boolean;
  mrBrand: string;
  value: RelayPoint | null;
  onChange: (r: RelayPoint | null) => void;
}) {
  const [points, setPoints] = useState<RelayPoint[] | null>(null);
  const [mode, setMode] = useState<"list" | "widget" | "manual">(packlinkOn && serviceId ? "list" : "widget");
  const [manual, setManual] = useState({ id: "", name: "", address: "", zip, city: "" });
  const zone = useRef<HTMLDivElement>(null);

  // Liste Packlink PRO
  useEffect(() => {
    if (mode !== "list") return;
    let off = false;
    fetch(`/api/livraison/relais?service=${encodeURIComponent(serviceId ?? "")}&cp=${zip}`)
      .then((r) => r.json())
      .then((j) => {
        if (off) return;
        if (j.points?.length) setPoints(j.points);
        else setMode("widget");
      })
      .catch(() => !off && setMode("widget"));
    return () => {
      off = true;
    };
  }, [mode, serviceId, zip]);

  // Widget officiel Mondial Relay
  useEffect(() => {
    if (mode !== "widget") return;
    let off = false;
    const timer = setTimeout(() => !off && !window.jQuery && setMode("manual"), 9000);
    (async () => {
      try {
        await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.1/jquery.min.js");
        await loadScript("https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js");
        await loadScript("https://widget.mondialrelay.com/parcelshop-picker/jquery.plugin.mondialrelay.parcelshoppicker.min.js");
        if (off || !window.jQuery || !zone.current) return;
        if (!document.querySelector('link[href*="leaflet.min.css"]')) {
          const l = document.createElement("link");
          l.rel = "stylesheet";
          l.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css";
          document.head.appendChild(l);
        }
        window.jQuery("#mr-widget").MR_ParcelShopPicker({
          Target: "#mr-retour",
          Brand: mrBrand,
          Country: "FR",
          PostCode: zip,
          ColLivMod: "24R",
          NbResults: "7",
          Responsive: true,
          ShowResultsOnMap: true,
          OnParcelShopSelected: (d: { ID: string; Nom: string; Adresse1: string; CP: string; Ville: string }) =>
            onChange({ id: d.ID, name: d.Nom, address: d.Adresse1, zip: d.CP, city: d.Ville, carrier: "Mondial Relay" }),
        });
      } catch {
        if (!off) setMode("manual");
      }
    })();
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, [mode, zip, mrBrand, onChange]);

  return (
    <div className="mt-5 rounded-[12px] border border-line p-4">
      <p className="mb-3 text-[13px] font-semibold">Choisis ton point relais</p>
      {saved?.id && (
        <button
          type="button"
          onClick={() => onChange(saved)}
          className={`mb-3 w-full rounded-[10px] border px-3 py-2.5 text-left text-[14px] ${value?.id === saved.id ? "border-ink ring-1 ring-ink" : "border-line"}`}
        >
          <span className="block font-bold">★ Mon relais habituel : {saved.name}</span>
          <span className="text-stone">{saved.address}, {saved.zip} {saved.city}</span>
        </button>
      )}

      {mode === "list" &&
        (points === null ? (
          <p className="text-[14px] text-stone">Recherche des relais autour de {zip}…</p>
        ) : (
          <ul className="max-h-[360px] space-y-2 overflow-y-auto">
            {points.map((pt) => (
              <li key={pt.id}>
                <label className={`flex cursor-pointer gap-3 rounded-[10px] border px-3 py-2.5 ${value?.id === pt.id ? "border-ink" : "border-line"}`}>
                  <input type="radio" name="_relay" checked={value?.id === pt.id} onChange={() => onChange(pt)} className="mt-1 accent-ink" />
                  <span className="text-[14px]">
                    <span className="block font-bold">{pt.name}</span>
                    <span className="block text-stone">
                      {pt.address}, {pt.zip} {pt.city}
                    </span>
                    {pt.hours && <span className="block text-[12px] text-stone">{pt.hours}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ))}

      {mode === "widget" && (
        <>
          <div id="mr-widget" ref={zone} className="min-h-[120px] text-[13px]" />
          <input type="hidden" id="mr-retour" />
          <button type="button" onClick={() => setMode("manual")} className="mt-2 text-[12px] text-stone underline">
            La carte ne s&apos;affiche pas ? Saisir le point relais
          </button>
        </>
      )}

      {mode === "manual" && (
        <div className="grid gap-2 sm:grid-cols-2">
          <p className="text-[12px] text-stone sm:col-span-2">
            Trouve ton relais sur mondialrelay.fr puis recopie ses informations.
          </p>
          {(
            [
              ["id", "N° du point relais"],
              ["name", "Nom du commerce"],
              ["address", "Adresse"],
              ["city", "Ville"],
            ] as const
          ).map(([k, label]) => (
            <input
              key={k}
              aria-label={label}
              placeholder={label}
              value={manual[k]}
              onChange={(e) => {
                const m = { ...manual, [k]: e.target.value };
                setManual(m);
                onChange(m.id && m.name && m.address && m.city ? { ...m, carrier: "Mondial Relay" } : null);
              }}
              className="field"
            />
          ))}
        </div>
      )}

      {value && mode !== "manual" && (
        <p className="mt-3 rounded-[8px] bg-jade/10 px-3 py-2 text-[13px] font-semibold text-jade">
          ✓ {value.name}, {value.zip} {value.city}
        </p>
      )}
    </div>
  );
}
