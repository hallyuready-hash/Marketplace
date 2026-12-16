/**
 * Hallyu Ready Protect : frais de protection payés par l'acheteur.
 * Fichier sans dépendance serveur : utilisable aussi côté navigateur (aperçu du prix).
 */

export type UniverseRule = { on: boolean; ratePct: number | null; fixedCents: number | null };

export type ProtectConfig = {
  /** Interrupteur général */
  enabled: boolean;
  /** Taux en % du prix de l'article */
  ratePct: number;
  /** Part fixe en centimes */
  fixedCents: number;
  /** Plancher et plafond en centimes (null = aucun) */
  minCents: number | null;
  maxCents: number | null;
  /** Offert sous ce prix d'article (null = jamais) */
  freeUnderCents: number | null;
  /** Règles par univers (slug) */
  universes: Record<string, UniverseRule>;
};

export const DEFAULT_PROTECT: ProtectConfig = {
  enabled: true,
  ratePct: 5,
  fixedCents: 70,
  minCents: null,
  maxCents: null,
  freeUnderCents: null,
  universes: {},
};

export type ProtectMode = "auto" | "on" | "off";

/** Montant Hallyu Ready Protect pour un article (0 = offert) */
export function protectCents(cfg: ProtectConfig, listing: { universe: string; protect?: string | null }, itemCents: number) {
  if (!cfg.enabled || itemCents <= 0) return 0;
  const mode = (listing.protect ?? "auto") as ProtectMode;
  if (mode === "off") return 0;
  const rule = cfg.universes[listing.universe];
  if (mode === "auto") {
    if (rule && !rule.on) return 0;
    if (cfg.freeUnderCents != null && itemCents < cfg.freeUnderCents) return 0;
  }
  const rate = rule?.ratePct ?? cfg.ratePct;
  const fixed = rule?.fixedCents ?? cfg.fixedCents;
  let v = Math.round((itemCents * rate) / 100) + fixed;
  if (cfg.minCents != null) v = Math.max(v, cfg.minCents);
  if (cfg.maxCents != null) v = Math.min(v, cfg.maxCents);
  return Math.max(0, v);
}

/** Texte court décrivant la règle appliquée (admin, aide) */
export function describeRule(cfg: ProtectConfig, universe?: string) {
  if (!cfg.enabled) return "Désactivé";
  const rule = universe ? cfg.universes[universe] : undefined;
  if (rule && !rule.on) return "Offert";
  const rate = rule?.ratePct ?? cfg.ratePct;
  const fixed = rule?.fixedCents ?? cfg.fixedCents;
  const parts = [];
  if (rate) parts.push(`${String(rate).replace(".", ",")} %`);
  if (fixed) parts.push(`${(fixed / 100).toFixed(2).replace(".", ",")} €`);
  return parts.join(" + ") || "Offert";
}
