export const euros = (cents: number | null | undefined) =>
  cents == null
    ? "—"
    : (cents / 100).toLocaleString("fr-FR", {
        style: "currency",
        currency: "EUR",
      });

export const shippingCents = () =>
  parseInt(process.env.SHIPPING_CENTS || "450", 10);

export function buyerFeeCents(itemCents: number) {
  const pct = parseFloat(process.env.BUYER_FEE_PERCENT || "5");
  const fixed = parseInt(process.env.BUYER_FEE_FIXED_CENTS || "70", 10);
  return Math.round((itemCents * pct) / 100) + fixed;
}

export function timeAgo(d: Date) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "à l'instant";
  const m = Math.floor(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.floor(h / 24);
  if (j < 30) return `il y a ${j} j`;
  return new Date(d).toLocaleDateString("fr-FR");
}

/** Adresse publique du site : variable dédiée, sinon le domaine de production Vercel */
export const siteUrl = () =>
  (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

/** Couleur de néon d'un groupe : sa couleur, ou sa couleur de texte si la première est trop sombre pour briller */
export function neonOf(color: string | null | undefined, textColor?: string | null) {
  const c = (color ?? "#FF7A1A").replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 0.22 ? textColor ?? "#FF7A1A" : `#${c}`;
}
