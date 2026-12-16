import "server-only";
import { createHash } from "node:crypto";

/**
 * Mondial Relay : création d'étiquette (Web Service WSI2_CreationEtiquette).
 * Identifiants : MONDIAL_RELAY_ENSEIGNE + MONDIAL_RELAY_PRIVATE_KEY (fournis par Mondial Relay avec le contrat).
 */
const URL = process.env.MONDIAL_RELAY_API_URL || "https://api.mondialrelay.com/Web_Services.asmx";
const NS = "http://www.mondialrelay.fr/webservice/";

export const mrCredentials = () => {
  const enseigne = (process.env.MONDIAL_RELAY_ENSEIGNE || "").trim();
  const key = (process.env.MONDIAL_RELAY_PRIVATE_KEY || "").trim();
  return enseigne && key ? { enseigne, key } : null;
};
export const MR_TEST = { enseigne: "BDTEST13", key: "PrivateK" };

/** Majuscules, sans accents ni caractères refusés par Mondial Relay */
export function mrText(v: string | undefined | null, max: number, pattern = /[^0-9A-Z_\-'., /]/g) {
  return (v ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[’`]/g, "'")
    .replace(pattern, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
const city = (v?: string | null) => mrText(v, 26, /[^A-Z_\-' ]/g);
export function mrPhone(v?: string | null) {
  const d = (v ?? "").replace(/[^\d+]/g, "");
  if (/^\+33\d{9}$/.test(d)) return `0033${d.slice(3)}`;
  if (/^0033\d{9}$/.test(d)) return d;
  if (/^0\d{9}$/.test(d)) return `0033${d.slice(1)}`;
  return "";
}

export const MR_ERRORS: Record<string, string> = {
  "1": "Enseigne invalide",
  "2": "Numéro d'enseigne vide ou inexistant",
  "8": "Mot de passe ou clé de sécurité invalide",
  "9": "Ville non reconnue ou non unique",
  "10": "Type de collecte invalide",
  "11": "Numéro de Point Relais de collecte invalide",
  "12": "Pays du Point Relais de collecte invalide",
  "13": "Type de livraison invalide",
  "14": "Numéro de Point Relais de livraison invalide",
  "15": "Pays du Point Relais de livraison invalide",
  "20": "Poids du colis invalide",
  "21": "Taille (longueur + hauteur) du colis invalide",
  "22": "Taille du colis invalide",
  "24": "Numéro d'expédition ou de suivi invalide",
  "26": "Temps de montage invalide",
  "27": "Mode de collecte ou de livraison invalide",
  "28": "Mode de collecte invalide",
  "29": "Mode de livraison invalide",
  "30": "Adresse (L1) invalide",
  "31": "Adresse (L2) invalide",
  "33": "Adresse (L3) invalide",
  "34": "Adresse (L4) invalide",
  "35": "Ville invalide",
  "36": "Code postal invalide",
  "37": "Pays invalide",
  "38": "Numéro de téléphone invalide",
  "39": "Adresse e-mail invalide",
  "40": "Paramètres manquants",
  "42": "Montant contre-remboursement invalide",
  "43": "Devise contre-remboursement invalide",
  "44": "Valeur du colis invalide",
  "45": "Devise de la valeur du colis invalide",
  "46": "Plage de numéros d'expédition épuisée",
  "47": "Nombre de colis invalide",
  "48": "Multi-colis Point Relais non autorisé",
  "49": "Action invalide",
  "60": "Champ texte libre invalide",
  "61": "Top avisage invalide",
  "62": "Instruction de livraison invalide",
  "63": "Assurance invalide",
  "64": "Temps de montage invalide",
  "65": "Top rendez-vous invalide",
  "66": "Top reprise invalide",
  "67": "Latitude invalide",
  "68": "Longitude invalide",
  "69": "Code enseigne invalide",
  "70": "Numéro de Point Relais invalide",
  "71": "Nature de point de vente non valide",
  "74": "Langue invalide",
  "78": "Pays de collecte invalide",
  "79": "Pays de livraison invalide",
  "80": "Code de tracing : colis enregistré",
  "93": "Aucun élément retourné par le plan de tri",
  "94": "Colis inexistant",
  "95": "Compte enseigne non activé",
  "97": "Clé de sécurité invalide",
  "98": "Erreur générique (paramètres invalides)",
  "99": "Erreur générique du service Mondial Relay",
};

export type MrParty = { name: string; street: string; street2?: string; zip: string; city: string; phone?: string; email?: string };

/**
 * Crée l'expédition et l'étiquette. Le vendeur dépose le colis dans le Point Relais de son choix (collecte AUTO).
 * Livraison en Point Relais (24R) : relayId obligatoire.
 */
export async function mrCreateLabel(opts: {
  creds?: { enseigne: string; key: string };
  orderRef: string;
  from: MrParty;
  to: MrParty;
  relayId: string;
  weightGrams: number;
  valueCents: number;
  format?: "A4" | "A5" | "10x15";
}) {
  const c = opts.creds ?? mrCredentials();
  if (!c) throw new Error("Identifiants Mondial Relay non configurés.");
  const p: [string, string][] = [
    ["Enseigne", c.enseigne.toUpperCase().padEnd(8, " ")],
    ["ModeCol", "REL"],
    ["ModeLiv", "24R"],
    ["NDossier", mrText(opts.orderRef, 15, /[^0-9A-Z_\-]/g)],
    ["NClient", ""],
    ["Expe_Langage", "FR"],
    ["Expe_Ad1", mrText(opts.from.name, 32)],
    ["Expe_Ad2", ""],
    ["Expe_Ad3", mrText(opts.from.street, 32)],
    ["Expe_Ad4", mrText(opts.from.street2, 32)],
    ["Expe_Ville", city(opts.from.city)],
    ["Expe_CP", opts.from.zip.trim()],
    ["Expe_Pays", "FR"],
    ["Expe_Tel1", mrPhone(opts.from.phone)],
    ["Expe_Tel2", ""],
    ["Expe_Mail", (opts.from.email ?? "").slice(0, 70)],
    ["Dest_Langage", "FR"],
    ["Dest_Ad1", mrText(opts.to.name, 32)],
    ["Dest_Ad2", ""],
    ["Dest_Ad3", mrText(opts.to.street, 32)],
    ["Dest_Ad4", mrText(opts.to.street2, 32)],
    ["Dest_Ville", city(opts.to.city)],
    ["Dest_CP", opts.to.zip.trim()],
    ["Dest_Pays", "FR"],
    ["Dest_Tel1", mrPhone(opts.to.phone)],
    ["Dest_Tel2", ""],
    ["Dest_Mail", (opts.to.email ?? "").slice(0, 70)],
    ["Poids", String(Math.max(100, Math.round(opts.weightGrams)))],
    ["Longueur", ""],
    ["Taille", ""],
    ["NbColis", "1"],
    ["CRT_Valeur", "0"],
    ["CRT_Devise", ""],
    ["Exp_Valeur", String(Math.min(9999999, Math.max(0, Math.round(opts.valueCents))))],
    ["Exp_Devise", "EUR"],
    ["COL_Rel_Pays", "XX"],
    ["COL_Rel", "AUTO"],
    ["LIV_Rel_Pays", "FR"],
    ["LIV_Rel", opts.relayId.replace(/\D/g, "").padStart(6, "0").slice(-6)],
    ["TAvisage", ""],
    ["TReprise", ""],
    ["Montage", ""],
    ["TRDV", ""],
    ["Assurance", ""],
    ["Instructions", ""],
  ];
  const security = createHash("md5")
    .update(p.map(([, v]) => v).join("") + c.key, "utf8")
    .digest("hex")
    .toUpperCase();
  const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const body = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
<soap:Body><WSI2_CreationEtiquette xmlns="${NS}">${p.map(([k, v]) => `<${k}>${esc(v)}</${k}>`).join("")}<Security>${security}</Security></WSI2_CreationEtiquette></soap:Body></soap:Envelope>`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(URL, {
      method: "POST",
      headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: `"${NS}WSI2_CreationEtiquette"` },
      body,
      signal: ctrl.signal,
      cache: "no-store",
    });
    const xml = await r.text();
    const get = (tag: string) => xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1] ?? "";
    const stat = get("STAT");
    const fault = xml.match(/<faultstring>([\s\S]*?)<\/faultstring>/)?.[1];
    if (!r.ok && !stat) throw new Error(`Mondial Relay HTTP ${r.status} : ${fault?.slice(0, 300) ?? xml.slice(0, 300)}`);
    if (stat !== "0") throw new Error(`Mondial Relay ${stat} : ${MR_ERRORS[stat] ?? "erreur inconnue"}`);
    const path = get("URL_Etiquette").replace(/&amp;/g, "&");
    const fmt = opts.format ?? "10x15";
    const labelUrl = `https://www.mondialrelay.com${path}`.replace(/format=[^&]*/i, `format=${fmt}`);
    return { expeditionNum: get("ExpeditionNum"), labelUrl };
  } finally {
    clearTimeout(timer);
  }
}

/** Recherche de Points Relais autour d'un code postal (WSI4_PointRelais_Recherche) */
export async function mrSearchRelays(cp: string, opts?: { creds?: { enseigne: string; key: string }; weightGrams?: number; limit?: number }) {
  const c = opts?.creds ?? mrCredentials();
  if (!c) throw new Error("Identifiants Mondial Relay non configurés.");
  const p: [string, string][] = [
    ["Enseigne", c.enseigne.toUpperCase().padEnd(8, " ")],
    ["Pays", "FR"],
    ["NumPointRelais", ""],
    ["Ville", ""],
    ["CP", cp],
    ["Latitude", ""],
    ["Longitude", ""],
    ["Taille", ""],
    ["Poids", opts?.weightGrams ? String(Math.round(opts.weightGrams)) : ""],
    ["Action", "24R"],
    ["DelaiEnvoi", "0"],
    ["RayonRecherche", "20"],
    ["TypeActivite", ""],
    ["NombreResultats", String(opts?.limit ?? 10)],
  ];
  const security = createHash("md5").update(p.map(([, v]) => v).join("") + c.key, "utf8").digest("hex").toUpperCase();
  const body = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
<soap:Body><WSI4_PointRelais_Recherche xmlns="${NS}">${p.map(([k, v]) => `<${k}>${v}</${k}>`).join("")}<Security>${security}</Security></WSI4_PointRelais_Recherche></soap:Body></soap:Envelope>`;
  const r = await fetch(URL, {
    method: "POST",
    headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: `"${NS}WSI4_PointRelais_Recherche"` },
    body,
    cache: "no-store",
  });
  const xml = await r.text();
  const stat = xml.match(/<STAT>([^<]*)<\/STAT>/)?.[1] ?? "";
  const fault = xml.match(/<faultstring>([\s\S]*?)<\/faultstring>/)?.[1];
  if (stat !== "0") throw new Error(`Mondial Relay ${stat || r.status} : ${MR_ERRORS[stat] ?? fault?.slice(0, 300) ?? xml.slice(0, 300)}`);
  const blocks = xml.match(/<PointRelais_Details>[\s\S]*?<\/PointRelais_Details>/g) ?? [];
  const g = (b: string, t: string) => (b.match(new RegExp(`<${t}>([^<]*)</${t}>`))?.[1] ?? "").trim();
  return blocks.map((b) => ({ id: g(b, "Num"), name: g(b, "LgAdr1"), address: g(b, "LgAdr3"), zip: g(b, "CP"), city: g(b, "Ville") }));
}
