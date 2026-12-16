import "server-only";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { settings } from "./schema";
import { DEFAULT_PROTECT, type ProtectConfig } from "./protect-core";
import {
  DEFAULT_SHIPPING,
  gridQuotes,
  parcelOf,
  type ParcelSize,
  type Quote,
  type ShipMethod,
  type ShippingConfig,
} from "./shipping-core";
import type { RelayPoint, ShipAddress } from "./schema";

/* ───────────── Réglages (table settings, JSON) ───────────── */

export async function getJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const row = await db.query.settings.findFirst({ where: eq(settings.key, key) });
    if (!row) return fallback;
    const v = JSON.parse(row.value);
    return { ...fallback, ...v };
  } catch {
    return fallback;
  }
}

export async function writeJson(key: string, value: unknown) {
  const v = JSON.stringify(value);
  await db
    .insert(settings)
    .values({ key, value: v })
    .onConflictDoUpdate({ target: settings.key, set: { value: v, updatedAt: new Date() } });
}

export const getProtectConfig = () => getJson<ProtectConfig>("protect", DEFAULT_PROTECT);

export async function getShippingConfig(): Promise<ShippingConfig> {
  const c = await getJson<ShippingConfig>("shipping", DEFAULT_SHIPPING);
  return {
    ...c,
    methods: { ...DEFAULT_SHIPPING.methods, ...c.methods },
    grid: {
      relais: { ...DEFAULT_SHIPPING.grid.relais, ...c.grid?.relais },
      domicile: { ...DEFAULT_SHIPPING.grid.domicile, ...c.grid?.domicile },
    },
    cost: {
      relais: { ...DEFAULT_SHIPPING.cost.relais, ...c.cost?.relais },
      domicile: { ...DEFAULT_SHIPPING.cost.domicile, ...c.cost?.domicile },
    },
  };
}

/* ───────────── Packlink PRO ───────────── */

const PACKLINK = process.env.PACKLINK_API_URL || "https://api.packlink.com/v1/";
export const packlinkKey = () => process.env.PACKLINK_API_KEY || "";
export const packlinkReady = (cfg: ShippingConfig) => cfg.provider === "packlink" && !!packlinkKey();

async function pl<T>(path: string, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(PACKLINK + path, {
      ...init,
      signal: ctrl.signal,
      headers: { Authorization: packlinkKey(), "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
    if (!r.ok) throw new Error(`Packlink ${r.status} ${await r.text().catch(() => "")}`.slice(0, 300));
    return (await r.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

type PlService = {
  id: number | string;
  carrier_name: string;
  name: string;
  delivery_to_parcelshop?: boolean;
  dropoff?: boolean;
  transit_time?: string;
  price?: { total_price?: number; base_price?: number };
};

const zipOk = (z?: string | null) => !!z && /^\d{5}$/.test(z);

function withMargin(cfg: ShippingConfig, eurosTTC: number) {
  let c = Math.round(eurosTTC * 100 * (1 + cfg.marginPct / 100)) + cfg.marginCents;
  if (cfg.roundUp) c = Math.ceil(c / 10) * 10;
  return c;
}

async function packlinkServices(fromZip: string, toZip: string, parcel: ParcelSize) {
  const p = parcelOf(parcel);
  const q = new URLSearchParams({
    "from[country]": "FR",
    "from[zip]": fromZip,
    "to[country]": "FR",
    "to[zip]": toZip,
    "packages[0][weight]": String(p.kg),
    "packages[0][length]": String(p.dims[0]),
    "packages[0][width]": String(p.dims[1]),
    "packages[0][height]": String(p.dims[2]),
    source: "PRO",
  });
  return pl<PlService[]>(`services?${q.toString()}`);
}

function pick(list: PlService[], toRelay: boolean, prefer: RegExp) {
  const ok = list.filter((s) => !!s.delivery_to_parcelshop === toRelay && (s.price?.total_price ?? 0) > 0);
  const preferred = ok.filter((s) => prefer.test(s.carrier_name));
  const pool = preferred.length ? preferred : ok;
  return pool.sort((a, b) => (a.price!.total_price! - b.price!.total_price!))[0];
}

/**
 * Devis de livraison pour une annonce.
 * Packlink si configuré (et codes postaux valides), sinon grille de l'admin.
 */
export async function quotesFor(opts: {
  parcel: ParcelSize;
  sellerZip?: string | null;
  buyerZip?: string | null;
  handOver: boolean;
}): Promise<{ quotes: Quote[]; source: "packlink" | "grille"; warning?: string }> {
  const cfg = await getShippingConfig();
  const grid = gridQuotes(cfg, opts.parcel, opts.handOver);
  if (!packlinkReady(cfg)) return { quotes: grid, source: "grille" };
  if (!zipOk(opts.sellerZip) || !zipOk(opts.buyerZip))
    return { quotes: grid, source: "grille", warning: !zipOk(opts.sellerZip) ? "Code postal du vendeur manquant : tarif standard appliqué." : undefined };
  try {
    const list = await packlinkServices(opts.sellerZip!, opts.buyerZip!, opts.parcel);
    const quotes: Quote[] = [];
    if (cfg.methods.relais) {
      const s = pick(list, true, /mondial/i);
      if (s)
        quotes.push({ method: "relais", cents: withMargin(cfg, s.price!.total_price!), costCents: Math.round(s.price!.total_price! * 100), carrier: s.carrier_name, service: s.name, serviceId: String(s.id), delay: s.transit_time, payee: "platform" });
    }
    if (cfg.methods.domicile) {
      const s = pick(list, false, /colissimo/i);
      if (s)
        quotes.push({ method: "domicile", cents: withMargin(cfg, s.price!.total_price!), costCents: Math.round(s.price!.total_price! * 100), carrier: s.carrier_name, service: s.name, serviceId: String(s.id), delay: s.transit_time, payee: "platform" });
    }
    const hand = grid.find((g) => g.method === "main_propre");
    if (hand) quotes.push(hand);
    // Si Packlink ne renvoie rien pour un mode, on garde la grille pour ce mode
    for (const g of grid) if (!quotes.some((q) => q.method === g.method)) quotes.push(g);
    return { quotes, source: "packlink" };
  } catch (e) {
    console.error("[packlink] devis", e);
    return { quotes: grid, source: "grille", warning: "Tarifs en direct indisponibles : tarif standard appliqué." };
  }
}

export async function quoteOne(method: ShipMethod, opts: Parameters<typeof quotesFor>[0]) {
  const { quotes } = await quotesFor(opts);
  return quotes.find((q) => q.method === method) ?? null;
}

/** Points relais Packlink pour un service et un code postal */
export async function packlinkDropoffs(serviceId: string, zip: string): Promise<RelayPoint[]> {
  type D = { id: string; commerce_name: string; address: string; zip: string; city: string; opening_times?: { opening_times?: Record<string, string> } };
  const list = await pl<D[]>(`dropoffs/${encodeURIComponent(serviceId)}/FR/${encodeURIComponent(zip)}`);
  return list.slice(0, 12).map((d) => ({
    id: String(d.id),
    name: d.commerce_name,
    address: d.address,
    zip: d.zip,
    city: d.city,
    hours: d.opening_times?.opening_times
      ? Object.entries(d.opening_times.opening_times)
          .slice(0, 2)
          .map(([k, v]) => `${k} ${v}`)
          .join(" · ")
      : undefined,
  }));
}

/** Crée le brouillon d'envoi dans Packlink PRO (bordereau payé par la plateforme) */
export async function packlinkDraft(o: {
  id: number;
  serviceId: string;
  carrier: string;
  service: string;
  parcel: ParcelSize;
  title: string;
  valueCents: number;
  seller: { pseudo: string; email: string; zip: string };
  to: ShipAddress;
  relay?: RelayPoint | null;
}) {
  const p = parcelOf(o.parcel);
  const res = await pl<{ reference?: string }>("shipments", {
    method: "POST",
    body: JSON.stringify({
      source: "PRO",
      platform: "PRO",
      platform_country: "FR",
      service_id: Number(o.serviceId) || o.serviceId,
      service: o.service,
      carrier: o.carrier,
      content: o.title.slice(0, 60),
      contentvalue: Math.round(o.valueCents) / 100,
      contentValue_currency: "EUR",
      content_second_hand: true,
      shipment_custom_reference: `HR-${o.id}`,
      dropoff_point_id: o.relay?.id,
      from: { name: o.seller.pseudo, surname: "", email: o.seller.email, zip_code: o.seller.zip, country: "FR" },
      to: {
        name: o.to.firstName,
        surname: o.to.lastName,
        street1: o.relay ? o.relay.address : o.to.line1,
        street2: o.to.line2 ?? "",
        zip_code: o.relay ? o.relay.zip : o.to.zip,
        city: o.relay ? o.relay.city : o.to.city,
        country: "FR",
        phone: o.to.phone,
        email: o.to.email ?? "",
      },
      packages: [{ weight: p.kg, length: p.dims[0], width: p.dims[1], height: p.dims[2] }],
    }),
  });
  return res.reference ?? null;
}
