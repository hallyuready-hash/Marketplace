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
  offre_envoyee: "Offre envoyée ! Le vendeur a 48 h pour répondre, tu seras prévenu·e.",
  offre_acceptee: "Offre acceptée. L'acheteur a 48 h pour payer à ce prix.",
  offre_ok: "C'est noté ! Tu peux acheter au prix convenu pendant 48 h.",
  offre_contre: "Contre-offre envoyée à l'acheteur.",
  offre_refusee: "Offre refusée.",
  offre_annulee: "Offre annulée.",
  verification: "Annonce envoyée ! Elle est relue par notre équipe avant publication, en général en moins de 24 h.",
  litige: "Problème signalé. Le paiement au vendeur est suspendu et notre équipe va étudier ta demande.",
  message: "Message envoyé.",
  libere: "Fonds libérés au vendeur.",
  rembourse: "Remboursement effectué.",
  publiee: "Annonce approuvée et publiée.",
  refusee: "Annonce refusée, le vendeur a été prévenu.",
  remise: "Remise confirmée ! Le vendeur est payé sur son wallet.",
  retrait: "Retrait lancé : l'argent arrive sur ton compte bancaire sous 2 à 5 jours ouvrés.",
  livraison: "Informations de livraison enregistrées.",
  newsletter_on: "C'est noté, tu recevras la newsletter Hallyu Ready.",
  newsletter_off: "Tu ne recevras plus la newsletter.",
  expedition: "Adresse d'expédition enregistrée. Tes étiquettes en attente sont en cours d'édition.",
  etiquette: "Étiquette d'envoi éditée.",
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
