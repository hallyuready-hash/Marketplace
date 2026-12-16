/** Repère les messages qui poussent à payer ou à discuter hors de la plateforme */
const PATTERNS = [
  /paypal/i,
  /lydia/i,
  /wero/i,
  /virement/i,
  /\biban\b/i,
  /entre\s+amis/i,
  /friends?\s*(and|&)\s*family/i,
  /western\s*union/i,
  /whatsapp|telegram|snap(chat)?/i,
  /(\+33|0)[1-9](?:[\s.-]?\d{2}){4}/,
  /[\w.+-]+@[\w-]+\.[a-z]{2,}/i,
];

export function offPlatformRisk(text: string) {
  return PATTERNS.some((p) => p.test(text));
}

export const REPORT_REASONS = [
  "Contrefaçon ou faux officiel",
  "Article interdit (billet, nourriture…)",
  "Photos volées ou trompeuses",
  "Demande de paiement hors plateforme",
  "Prix ou annonce abusive",
  "Autre",
];

/** Motifs de litige sur une commande */
export const DISPUTE_REASONS: Record<string, string> = {
  non_recu: "Colis non reçu",
  non_conforme: "Article différent de l'annonce",
  abime: "Article abîmé",
  contrefacon: "Article contrefait",
  autre: "Autre problème",
};
