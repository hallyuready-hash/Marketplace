export type Universe = {
  slug: string;
  name: string;
  short: string;
  hangul: string;
  subcategories: string[];
  note?: string;
  /** Couleur de « ligne de métro » de l'univers */
  line: string;
  /** Numéro de ligne */
  n: number;
};

export const UNIVERSES: Universe[] = [
  {
    slug: "kpop",
    line: "#B3262E",
    n: 1,
    name: "K-pop",
    short: "K-pop",
    hangul: "케이팝",
    subcategories: [
      "Photocards",
      "Albums",
      "Lightsticks",
      "Merch de concert",
      "Merch officiel",
      "Peluches",
    ],
  },
  {
    slug: "kdrama",
    line: "#2E6B57",
    n: 2,
    name: "K-drama & ciné",
    short: "K-drama",
    hangul: "드라마",
    subcategories: ["OST", "DVD & Blu-ray", "Goodies de dramas", "Posters"],
  },
  {
    slug: "mode",
    line: "#B8862B",
    n: 3,
    name: "Mode coréenne",
    short: "Mode",
    hangul: "패션",
    subcategories: ["Streetwear", "Vêtements d'idols", "Accessoires", "Sneakers"],
  },
  {
    slug: "beaute",
    line: "#C2457A",
    n: 4,
    name: "K-beauty",
    short: "Beauté",
    hangul: "뷰티",
    subcategories: ["Soins", "Maquillage", "Coffrets"],
    note: "Uniquement des produits neufs et scellés.",
  },
  {
    slug: "livres",
    line: "#2D4FA3",
    n: 5,
    name: "Livres & manhwa",
    short: "Livres",
    hangul: "책",
    subcategories: ["Manhwa & webtoons", "Apprendre le coréen", "Artbooks"],
  },
  {
    slug: "creations",
    line: "#0E8A7E",
    n: 6,
    name: "Créations & fait-main",
    short: "Fait-main",
    hangul: "핸드메이드",
    subcategories: [
      "Fanart & illustrations",
      "Bijoux & accessoires",
      "Crochet & peluches",
      "Tenues de doll",
      "Customisation de toploaders",
      "Stickers & papeterie",
      "Déco & bougies",
    ],
    note: "Créations faites par des fans. Indique que l'article n'est pas officiel ; pas de reproduction de photos officielles.",
  },
  {
    slug: "lifestyle",
    line: "#6B4FA0",
    n: 7,
    name: "Maison & lifestyle",
    short: "Lifestyle",
    hangul: "생활",
    subcategories: ["Papeterie", "Déco", "Vaisselle", "Goodies"],
  },
];

export const universeBySlug = (slug: string) =>
  UNIVERSES.find((u) => u.slug === slug);

// Sous-catégories K-pop où groupe / membre / album ont du sens
export const FAN_SUBCATEGORIES = [
  "Photocards",
  "Albums",
  "Lightsticks",
  "Merch de concert",
  "Merch officiel",
  "Peluches",
];

export const VERSIONS = [
  "Album",
  "POB (précommande)",
  "Lucky draw",
  "Concert / tournée",
  "Fanmeeting",
  "Fansign",
  "Season's Greetings",
  "Autre",
];

export const CONDITIONS = [
  "Neuf / scellé",
  "Comme neuf",
  "Très bon état",
  "Bon état",
  "Abîmé",
];

export const MODES: { value: string; label: string }[] = [
  { value: "vente", label: "Vente" },
  { value: "echange", label: "Échange" },
  { value: "both", label: "Vente ou échange" },
];

export const modeLabel = (m: string) =>
  MODES.find((x) => x.value === m)?.label ?? m;

export type City = { slug: string; name: string; region: string; near: string };

/** Villes avec une page locale (SEO + remise en main propre) */
export const CITIES: City[] = [
  { slug: "paris", name: "Paris", region: "Île-de-France", near: "Paris et toute l'Île-de-France" },
  { slug: "lille", name: "Lille", region: "Hauts-de-France", near: "Lille, Roubaix, Tourcoing et la métropole" },
  { slug: "marseille", name: "Marseille", region: "Provence-Alpes-Côte d'Azur", near: "Marseille, Aix-en-Provence et alentours" },
  { slug: "bordeaux", name: "Bordeaux", region: "Nouvelle-Aquitaine", near: "Bordeaux et la métropole" },
  { slug: "montpellier", name: "Montpellier", region: "Occitanie", near: "Montpellier et alentours" },
  { slug: "dijon", name: "Dijon", region: "Bourgogne-Franche-Comté", near: "Dijon et alentours" },
];

export const cityBySlug = (slug: string) => CITIES.find((c) => c.slug === slug);
