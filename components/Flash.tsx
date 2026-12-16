const OK: Record<string, string> = {
  wish: "Ajouté à ta wishlist. Tu seras prévenu·e dès qu'une carte correspond.",
  paye: "Paiement reçu. L'argent reste bloqué jusqu'à ta confirmation de réception.",
  recu: "Réception confirmée, merci ! La carte est ajoutée à ton binder.",
  propose: "Proposition d'échange envoyée.",
  profil: "Profil mis à jour.",
  retiree: "Annonce retirée.",
  album: "Album ajouté.",
  groupe: "Groupe ajouté.",
  demande: "Ta recherche est en ligne. Les vendeurs qui ont l'article sont prévenus.",
  offre: "Offre envoyée au fan qui cherche cet article.",
  signale: "Merci, ton signalement a été transmis à la modération.",
  modifiee: "Annonce mise à jour.",
  boutique: "Boutique mise à jour.",
  prix: "Prix mis à jour. En cas de baisse, les fans qui suivent cet article sont prévenus.",
  apparence: "Apparence mise à jour. Les changements sont visibles sur l'accueil.",
  "1": "C'est fait.",
};

export default function Flash({ erreur, ok }: { erreur?: string; ok?: string }) {
  if (erreur)
    return (
      <div role="alert" className="mb-5 rounded-[10px] border border-alert/30 bg-alert/10 px-4 py-3 font-bold text-alert">
        {erreur}
      </div>
    );
  if (ok && OK[ok])
    return (
      <div role="status" className="mb-5 rounded-[10px] border border-jade/30 bg-jade/10 px-4 py-3 font-bold text-jade">
        {OK[ok]}
      </div>
    );
  return null;
}
