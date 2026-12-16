/**
 * Règles des pseudos de boutique (@pseudo).
 * Interdits : tout ce qui peut faire croire à un compte officiel de la plateforme.
 */
const BLOCKED_PARTS = [
  "hallyu", "hallyuready", "admin", "moderat", "modo", "staff", "support", "officiel", "official",
  "equipe", "service", "securite", "security", "verif", "stripe", "paiement", "payment",
];
const BLOCKED_EXACT = [
  "ready", "team", "aide", "help", "contact", "root", "system", "systeme", "compte", "account",
  "boutique", "shop", "vendre", "annonce", "api", "blog", "faq", "cgu", "cgv", "rgpd", "null", "undefined",
];

export const HANDLE_RULE = "3 à 20 caractères : lettres, chiffres, point, tiret ou tiret bas.";

export function normalizeHandle(raw: string) {
  return raw.trim().replace(/^@+/, "");
}

/** Vrai si le texte évoque un compte de la plateforme (pseudo ou nom de boutique) */
export function isReserved(raw: string) {
  const flat = raw.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
  const squashed = flat.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s");
  return (
    BLOCKED_PARTS.some((w) => flat.includes(w) || squashed.includes(w)) ||
    BLOCKED_EXACT.includes(flat) ||
    BLOCKED_EXACT.includes(squashed)
  );
}

/** Renvoie un message d'erreur, ou null si le pseudo est acceptable */
export function handleError(raw: string): string | null {
  const h = normalizeHandle(raw);
  if (!/^[a-zA-Z0-9_.-]{3,20}$/.test(h)) return `Pseudo invalide. ${HANDLE_RULE}`;
  if (isReserved(h))
    return "Ce pseudo est réservé : il ne doit pas faire penser à un compte de la plateforme (admin, support, Hallyu Ready…).";
  return null;
}
