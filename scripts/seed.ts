/**
 * Catalogue de départ (groupes, membres, albums).
 *   npm run db:seed         → catalogue seul (production)
 *   npm run db:seed:demo    → catalogue + comptes et annonces de démo (test local uniquement)
 * Les couleurs sont des choix graphiques du site, pas des couleurs officielles.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "../lib/db";
import { albums, follows, groups, listings, members, requests, users, wishes } from "../lib/schema";

type Seed = {
  slug: string;
  name: string;
  hangul: string;
  color: string;
  textColor: string;
  members: string[];
  albums: [string, number][];
};

const CATALOG: Seed[] = [
  { slug: "stray-kids", name: "Stray Kids", hangul: "스트레이 키즈", color: "#D7263D", textColor: "#FFFFFF",
    members: ["Bang Chan", "Lee Know", "Changbin", "Hyunjin", "Han", "Felix", "Seungmin", "I.N"],
    albums: [["★★★★★ (5-STAR)", 2023], ["ROCK-STAR", 2023], ["ATE", 2024], ["HOP", 2024]] },
  { slug: "seventeen", name: "SEVENTEEN", hangul: "세븐틴", color: "#F7CAC9", textColor: "#1B2A4A",
    members: ["S.Coups", "Jeonghan", "Joshua", "Jun", "Hoshi", "Wonwoo", "Woozi", "DK", "Mingyu", "The8", "Seungkwan", "Vernon", "Dino"],
    albums: [["FML", 2023], ["SEVENTEENTH HEAVEN", 2023], ["SPILL THE FEELS", 2024]] },
  { slug: "bts", name: "BTS", hangul: "방탄소년단", color: "#6B3FA0", textColor: "#FFFFFF",
    members: ["RM", "Jin", "SUGA", "j-hope", "Jimin", "V", "Jung Kook"],
    albums: [["Map of the Soul: 7", 2020], ["BE", 2020], ["Proof", 2022]] },
  { slug: "enhypen", name: "ENHYPEN", hangul: "엔하이픈", color: "#7A0E1E", textColor: "#FFFFFF",
    members: ["Jungwon", "Heeseung", "Jay", "Jake", "Sunghoon", "Sunoo", "Ni-ki"],
    albums: [["DARK BLOOD", 2023], ["ORANGE BLOOD", 2023], ["ROMANCE : UNTOLD", 2024]] },
  { slug: "aespa", name: "aespa", hangul: "에스파", color: "#C7C2F6", textColor: "#111114",
    members: ["Karina", "Giselle", "Winter", "Ningning"],
    albums: [["MY WORLD", 2023], ["Armageddon", 2024], ["Whiplash", 2024]] },
  { slug: "newjeans", name: "NewJeans", hangul: "뉴진스", color: "#2F80ED", textColor: "#FFFFFF",
    members: ["Minji", "Hanni", "Danielle", "Haerin", "Hyein"],
    albums: [["New Jeans", 2022], ["Get Up", 2023], ["How Sweet", 2024]] },
  { slug: "twice", name: "TWICE", hangul: "트와이스", color: "#FF9A5A", textColor: "#111114",
    members: ["Nayeon", "Jeongyeon", "Momo", "Sana", "Jihyo", "Mina", "Dahyun", "Chaeyoung", "Tzuyu"],
    albums: [["READY TO BE", 2023], ["With YOU-th", 2024], ["STRATEGY", 2024]] },
  { slug: "ateez", name: "ATEEZ", hangul: "에이티즈", color: "#F2A900", textColor: "#111114",
    members: ["Hongjoong", "Seonghwa", "Yunho", "Yeosang", "San", "Mingi", "Wooyoung", "Jongho"],
    albums: [["THE WORLD EP.FIN : WILL", 2023], ["GOLDEN HOUR : Part.1", 2024], ["GOLDEN HOUR : Part.2", 2024]] },
  { slug: "le-sserafim", name: "LE SSERAFIM", hangul: "르세라핌", color: "#2B2B2B", textColor: "#E8E1D3",
    members: ["Kim Chaewon", "Sakura", "Huh Yunjin", "Kazuha", "Hong Eunchae"],
    albums: [["UNFORGIVEN", 2023], ["EASY", 2024], ["CRAZY", 2024]] },
  { slug: "txt", name: "TXT", hangul: "투모로우바이투게더", color: "#A0D8EF", textColor: "#111114",
    members: ["Soobin", "Yeonjun", "Beomgyu", "Taehyun", "Hueningkai"],
    albums: [["The Name Chapter: TEMPTATION", 2023], ["minisode 3: TOMORROW", 2024], ["The Star Chapter: SANCTUARY", 2024]] },
  { slug: "ive", name: "IVE", hangul: "아이브", color: "#FF2E63", textColor: "#FFFFFF",
    members: ["Yujin", "Gaeul", "Rei", "Wonyoung", "Liz", "Leeseo"],
    albums: [["I've IVE", 2023], ["IVE SWITCH", 2024], ["IVE EMPATHY", 2025]] },
  { slug: "blackpink", name: "BLACKPINK", hangul: "블랙핑크", color: "#111114", textColor: "#F7A8C4",
    members: ["Jisoo", "Jennie", "Rosé", "Lisa"],
    albums: [["THE ALBUM", 2020], ["BORN PINK", 2022]] },
];

async function seedCatalog() {
  for (const [i, g] of CATALOG.entries()) {
    let row = await db.query.groups.findFirst({ where: eq(groups.slug, g.slug) });
    if (!row) {
      [row] = await db
        .insert(groups)
        .values({ slug: g.slug, name: g.name, hangul: g.hangul, color: g.color, textColor: g.textColor, sort: i })
        .returning();
    }
    const hasMembers = await db.select({ id: members.id }).from(members).where(eq(members.groupId, row.id)).limit(1);
    if (!hasMembers.length)
      await db.insert(members).values(g.members.map((name, j) => ({ groupId: row!.id, name, sort: j })));
    const hasAlbums = await db.select({ id: albums.id }).from(albums).where(eq(albums.groupId, row.id)).limit(1);
    if (!hasAlbums.length)
      await db.insert(albums).values(g.albums.map(([title, year], j) => ({ groupId: row!.id, title, year, sort: j })));
  }
  console.log(`✓ Catalogue : ${CATALOG.length} groupes`);
}

async function seedDemo() {
  const hash = await bcrypt.hash("demo1234", 10);
  const pseudos = ["minji_collect", "skz.binder", "carat_lille"];
  const ids: number[] = [];
  for (const p of pseudos) {
    const email = `${p.replace(/[^a-z]/g, "")}@demo.local`;
    let u = await db.query.users.findFirst({ where: eq(users.email, email) });
    const shop: Record<string, { shopName: string; accent: string; bio: string }> = {
      minji_collect: { shopName: "Le binder de Minji", accent: "#C2457A", bio: "Collectionneuse aespa et NewJeans. Envoi en sleeve + toploader sous 48 h." },
      "skz.binder": { shopName: "SKZ Binder", accent: "#E3001B", bio: "Tout Stray Kids, de 5-STAR à HOP. Échanges bienvenus." },
      carat_lille: { shopName: "Carat Lille", accent: "#2D4FA3", bio: "SEVENTEEN et merch de concert. Main propre à Lille." },
    };
    const zip: Record<string, string> = { minji_collect: "75011", "skz.binder": "33000", carat_lille: "59000" };
    if (!u) [u] = await db.insert(users).values({ email, pseudo: p, passwordHash: hash, isAdult: true, shipZip: zip[p], ...shop[p] }).returning();
    ids.push(u.id);
  }
  const existing = await db.select({ id: listings.id }).from(listings).limit(1);
  if (existing.length) return console.log("• Démo déjà présente");

  const all = await db.select().from(groups);
  const allMembers = await db.select().from(members);
  const allAlbums = await db.select().from(albums);
  const versions = ["Album", "POB (précommande)", "Lucky draw", "Concert / tournée"];
  const conditions = ["Neuf / scellé", "Comme neuf", "Très bon état"];
  let k = 0;
  for (const g of all) {
    const ms = allMembers.filter((m) => m.groupId === g.id);
    const as = allAlbums.filter((a) => a.groupId === g.id);
    const n = g.slug === "stray-kids" ? 6 : 3;
    for (let i = 0; i < n; i++) {
      const m = ms[(i * 3 + k) % ms.length];
      const a = as[(i + k) % as.length];
      const v = versions[(i + k) % versions.length];
      const mode = ["vente", "vente", "both", "echange"][(i + k) % 4];
      await db.insert(listings).values({
        sellerId: ids[(i + k) % ids.length],
        title: `PC ${m.name} · ${a.title}`,
        universe: "kpop",
        subcategory: "Photocards",
        groupId: g.id,
        memberId: m.id,
        albumId: a.id,
        version: v,
        condition: conditions[(i + k) % conditions.length],
        mode,
        priceCents: mode === "echange" ? null : [400, 650, 900, 1500, 2200][(i + k) % 5],
        city: ["lille", "paris", null, "marseille", "bordeaux", "lille", "montpellier", "dijon"][(i + k) % 8],
        parcel: "S",
      });
      k++;
    }
  }
  const extras: [string, string, string, number, string][] = [
    ["kpop", "Albums", "Album scellé ★★★★★ (5-STAR)", 1800, "Neuf / scellé"],
    ["kpop", "Lightsticks", "Lightstick officiel ver. 2", 3500, "Très bon état"],
    ["kdrama", "OST", "OST coffret 2 CD", 2200, "Comme neuf"],
    ["kdrama", "Posters", "Poster officiel drama, roulé", 900, "Très bon état"],
    ["mode", "Streetwear", "Hoodie oversize Séoul", 3000, "Très bon état"],
    ["mode", "Accessoires", "Bob brodé hangeul", 1200, "Comme neuf"],
    ["beaute", "Coffrets", "Coffret soin visage, scellé", 2500, "Neuf / scellé"],
    ["livres", "Manhwa & webtoons", "Manhwa tomes 1 à 3", 1500, "Bon état"],
    ["livres", "Apprendre le coréen", "Méthode de coréen + cahier", 1400, "Très bon état"],
    ["lifestyle", "Papeterie", "Lot de stickers et carnet", 600, "Neuf / scellé"],
    ["creations", "Crochet & peluches", "Mini peluche crochet faite main", 1800, "Neuf / scellé"],
    ["creations", "Bijoux & accessoires", "Boucles d'oreilles perles, fait main", 1200, "Neuf / scellé"],
    ["creations", "Customisation de toploaders", "Toploader décoré à la main (x3)", 900, "Neuf / scellé"],
    ["creations", "Fanart & illustrations", "Illustration originale A5, signée", 1500, "Neuf / scellé"],
  ];
  for (const [i, [universe, subcategory, title, priceCents, condition]] of extras.entries()) {
    await db.insert(listings).values({
      sellerId: ids[i % ids.length],
      title,
      universe,
      subcategory,
      groupId: subcategory === "Albums" || subcategory === "Lightsticks" ? all.find((g) => g.slug === "stray-kids")!.id : null,
      condition,
      mode: "vente",
      priceCents,
      official: universe !== "creations",
    });
  }
  const skz = all.find((g) => g.slug === "stray-kids")!;
  await db
    .update(groups)
    .set({ comebackUntil: new Date(Date.now() + 14 * 86400000), comebackLabel: "Nouvel album" })
    .where(eq(groups.id, skz.id));
  const felix = allMembers.find((m) => m.name === "Felix")!;
  await db.insert(wishes).values([
    { userId: ids[0], groupId: skz.id, memberId: felix.id },
    { userId: ids[2], groupId: skz.id, memberId: felix.id },
    { userId: ids[1], groupId: all.find((g) => g.slug === "aespa")!.id, memberId: allMembers.find((m) => m.name === "Winter")!.id },
  ]);
  await db.insert(follows).values({ userId: ids[0], groupId: skz.id }).onConflictDoNothing();
  const g = (slug: string) => all.find((x) => x.slug === slug)!;
  const m = (name: string) => allMembers.find((x) => x.name === name)!;
  const a = (title: string) => allAlbums.find((x) => x.title === title)!;
  await db.insert(requests).values([
    { userId: ids[2], title: "PC Felix · ATE · Lucky draw", universe: "kpop", subcategory: "Photocards", groupId: skz.id, memberId: m("Felix").id, albumId: a("ATE").id, version: "Lucky draw", mode: "both", budgetCents: 2500, description: "Je peux proposer une PC Han ATE en échange." },
    { userId: ids[0], title: "PC Winter · Whiplash", universe: "kpop", subcategory: "Photocards", groupId: g("aespa").id, memberId: m("Winter").id, albumId: a("Whiplash").id, mode: "achat", budgetCents: 1200 },
    { userId: ids[1], title: "Lightstick SEVENTEEN ver. 3", universe: "kpop", subcategory: "Lightsticks", groupId: g("seventeen").id, mode: "achat", budgetCents: 4500 },
    { userId: ids[2], title: "Hoodie taille M, style Séoul", universe: "mode", subcategory: "Streetwear", mode: "achat", budgetCents: 3000 },
  ]);
  console.log(`✓ Démo : ${k} annonces, comptes ${pseudos.join(", ")} (mot de passe demo1234)`);
}

(async () => {
  await seedCatalog();
  if (process.argv.includes("--demo")) await seedDemo();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
