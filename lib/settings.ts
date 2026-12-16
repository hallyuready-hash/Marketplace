import "server-only";
import { db } from "./db";
import { settings } from "./schema";

/** Emplacements d'images modifiables depuis l'admin */
export const IMAGE_SLOTS = [
  { key: "hero.background", label: "Photo de fond de la bannière", hint: "Grande photo derrière le texte du hero. Format paysage, 1800 × 900 px conseillé." },
  { key: "hero.image", label: "Visuel à droite du hero", hint: "Remplace l'éventail de photocards. PNG détouré ou photo, 900 × 900 px conseillé." },
  { key: "tile.sell.image", label: "Vignette « Vends tes doubles »", hint: "Photo de fond de l'encart noir. 900 × 600 px conseillé." },
  { key: "tile.wtb.image", label: "Vignette « Dis ce que tu cherches »", hint: "Photo de fond de l'encart gris. 900 × 600 px conseillé." },
] as const;

export const TEXT_SLOTS = [
  { key: "hero.kicker", label: "Petit texte au-dessus du titre", placeholder: "La marketplace 100 % Hallyu" },
  { key: "hero.title", label: "Titre du hero", placeholder: "Vide = comeback du moment" },
  { key: "hero.subtitle", label: "Sous-titre", placeholder: "Photocards, albums et merch du moment, entre fans." },
  { key: "hero.cta_label", label: "Texte du bouton", placeholder: "Voir les annonces" },
  { key: "hero.cta_href", label: "Lien du bouton", placeholder: "/photocards" },
] as const;

export type Settings = Record<string, string>;

export async function getSettings(): Promise<Settings> {
  try {
    const rows = await db.select().from(settings);
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}
