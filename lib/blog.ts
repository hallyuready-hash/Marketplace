export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  readMin: number;
  tag: string;
  body: { h?: string; p?: string; list?: string[] }[];
};

/** Articles du blog (contenu éditorial durable, utile pour le référencement) */
export const POSTS: Post[] = [
  {
    slug: "eviter-arnaques-photocards",
    title: "Photocards K-pop : 7 réflexes pour éviter les arnaques",
    excerpt: "Paiement entre amis, photos volées, fausses lucky draw : les pièges les plus courants et comment s'en protéger.",
    date: "2026-12-16",
    readMin: 4,
    tag: "Sécurité",
    body: [
      { p: "Les ventes de photocards se font encore beaucoup sur les réseaux sociaux, sans protection. Voici les réflexes qui évitent la plupart des mauvaises surprises." },
      { h: "1. Ne paie jamais « entre amis »", p: "Un paiement entre proches n'offre aucun recours. Si le vendeur insiste pour ce mode, c'est un signal d'alerte." },
      { h: "2. Demande une photo avec ton pseudo", p: "Une photo de la carte posée à côté d'un papier portant ton pseudo et la date prouve que le vendeur l'a vraiment entre les mains." },
      { h: "3. Vérifie la version exacte", p: "Album, POB, lucky draw, fansign : le prix varie beaucoup selon la version. Compare le dos de la carte et les finitions avec des références fiables." },
      { h: "4. Méfie-toi des prix trop bas", p: "Une lucky draw rare à moitié prix est souvent une copie ou un faux compte." },
      { h: "5. Regarde l'historique du vendeur", p: "Des avis récents et détaillés valent mieux qu'un compte créé la veille." },
      { h: "6. Exige un envoi suivi", p: "Une lettre simple ne laisse aucune trace. Pour une carte de valeur, l'envoi suivi est indispensable." },
      { h: "7. Utilise un paiement bloqué", p: "Sur Hallyu Ready, le vendeur n'est payé qu'une fois que tu as confirmé la réception. C'est la protection la plus simple." },
    ],
  },
  {
    slug: "versions-photocards-pob-lucky-draw",
    title: "Album, POB, lucky draw : comprendre les versions des photocards",
    excerpt: "Pourquoi deux PC du même membre n'ont pas le même prix, et comment bien décrire la tienne.",
    date: "2026-12-16",
    readMin: 3,
    tag: "Guide",
    body: [
      { p: "Dans une même ère, un membre peut avoir des dizaines de photocards différentes. Leur rareté dépend surtout de la façon dont elles ont été distribuées." },
      { h: "PC d'album", p: "Glissée au hasard dans l'album. C'est la plus courante, donc en général la moins chère." },
      { h: "POB (pre-order benefit)", p: "Offerte par une boutique précise pour une précommande. Chaque boutique a sa propre série, ce qui les rend plus recherchées." },
      { h: "Lucky draw", p: "Tirée au sort lors d'un événement de vente. Produites en petite quantité, elles sont souvent les plus chères." },
      { h: "Fansign, concert, fanmeeting", p: "Liées à un événement. Leur valeur dépend de l'événement et de la popularité du membre." },
      { h: "Bien décrire ta carte", list: ["Le groupe, le membre et l'album (l'ère)", "La version exacte et, si possible, la boutique", "L'état : coins, rayures, traces"] },
    ],
  },
  {
    slug: "conserver-photocards",
    title: "Toploader, sleeve, binder : bien conserver ses photocards",
    excerpt: "Le matériel et les gestes simples pour garder tes cartes comme neuves, et mieux les revendre.",
    date: "2026-12-16",
    readMin: 3,
    tag: "Collection",
    body: [
      { p: "Une carte bien conservée garde sa valeur. Quelques euros de matériel suffisent." },
      { h: "La sleeve", p: "Une pochette souple et ajustée protège des rayures. C'est la première couche, à mettre dès l'ouverture de l'album." },
      { h: "Le toploader", p: "Un étui rigide qui empêche la carte de se plier. Indispensable pour l'envoi et pour les cartes de valeur." },
      { h: "Le binder", p: "Un classeur à pochettes pour ranger et montrer sa collection. Choisis des pochettes sans PVC pour éviter que les cartes collent." },
      { h: "À éviter", list: ["La lumière directe du soleil", "L'humidité", "Les élastiques et trombones"] },
      { p: "Astuce : sur Hallyu Ready, ton binder en ligne garde la trace de toute ta collection et te montre les cartes qui te manquent." },
    ],
  },
];

export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug);
