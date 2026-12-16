/**
 * Livraison : formats de colis, modes et grille tarifaire.
 * Sans dépendance serveur : utilisable côté navigateur.
 */

export type ParcelSize = "S" | "M" | "L" | "XL";
export type ShipMethod = "relais" | "domicile" | "main_propre";

export const PARCELS: { v: ParcelSize; label: string; hint: string; kg: number; dims: [number, number, number] }[] = [
  { v: "S", label: "Petit", hint: "Photocards, stickers, papeterie · jusqu'à 250 g", kg: 0.25, dims: [22, 16, 3] },
  { v: "M", label: "Moyen", hint: "Un album, du merch, un livre · jusqu'à 1 kg", kg: 1, dims: [30, 25, 8] },
  { v: "L", label: "Grand", hint: "Lightstick, plusieurs albums · jusqu'à 2 kg", kg: 2, dims: [35, 30, 15] },
  { v: "XL", label: "Très grand", hint: "Lot, vêtements, coffret · jusqu'à 5 kg", kg: 5, dims: [45, 35, 20] },
];

export const parcelOf = (v?: string | null) => PARCELS.find((p) => p.v === v) ?? PARCELS[1];

/** Format conseillé selon la catégorie choisie */
export function defaultParcel(subcategory: string): ParcelSize {
  if (/photocard|sticker|papeterie|carte|toploader|fanart/i.test(subcategory)) return "S";
  if (/lightstick|coffret|lot/i.test(subcategory)) return "L";
  if (/vêtement|mode|sweat|veste|chaussure/i.test(subcategory)) return "L";
  return "M";
}

export const METHOD_LABEL: Record<ShipMethod, string> = {
  relais: "Point relais",
  domicile: "À domicile",
  main_propre: "Remise en main propre",
};

export type ShippingConfig = {
  /** grille : tarifs fixes ci-dessous · packlink : tarifs en direct via l'API Packlink PRO */
  provider: "grille" | "packlink";
  methods: Record<ShipMethod, boolean>;
  /** Grille de prix en centimes, par mode et format */
  grid: Record<"relais" | "domicile", Record<ParcelSize, number>>;
  /** Transporteurs affichés pour la grille */
  relayCarrier: string;
  homeCarrier: string;
  /** Marge ajoutée aux tarifs Packlink */
  marginPct: number;
  marginCents: number;
  /** Arrondi des prix Packlink aux 10 centimes supérieurs */
  roundUp: boolean;
};

export const DEFAULT_SHIPPING: ShippingConfig = {
  provider: "grille",
  methods: { relais: true, domicile: true, main_propre: true },
  grid: {
    relais: { S: 390, M: 490, L: 590, XL: 890 },
    domicile: { S: 590, M: 790, L: 990, XL: 1390 },
  },
  relayCarrier: "Mondial Relay",
  homeCarrier: "Colissimo",
  marginPct: 0,
  marginCents: 0,
  roundUp: true,
};

export type Quote = {
  method: ShipMethod;
  cents: number;
  /** Coût réel (Packlink, avant marge) */
  costCents?: number;
  carrier: string;
  service: string;
  serviceId?: string;
  delay?: string;
  /** Bordereau fourni par la plateforme (Packlink) ou envoi par le vendeur */
  payee: "seller" | "platform";
};

export function gridQuotes(cfg: ShippingConfig, parcel: ParcelSize, handOver: boolean): Quote[] {
  const q: Quote[] = [];
  if (cfg.methods.relais)
    q.push({ method: "relais", cents: cfg.grid.relais[parcel], carrier: cfg.relayCarrier, service: "Point relais", delay: "3 à 5 jours", payee: "seller" });
  if (cfg.methods.domicile)
    q.push({ method: "domicile", cents: cfg.grid.domicile[parcel], carrier: cfg.homeCarrier, service: "Livraison à domicile", delay: "2 à 3 jours", payee: "seller" });
  if (cfg.methods.main_propre && handOver)
    q.push({ method: "main_propre", cents: 0, carrier: "", service: "Remise en main propre", payee: "seller" });
  return q;
}

/** Prix de livraison le plus bas affiché sur l'annonce */
export function cheapestGrid(cfg: ShippingConfig, parcel: ParcelSize) {
  const v = [cfg.methods.relais ? cfg.grid.relais[parcel] : null, cfg.methods.domicile ? cfg.grid.domicile[parcel] : null].filter(
    (x): x is number => x != null
  );
  return v.length ? Math.min(...v) : 0;
}
