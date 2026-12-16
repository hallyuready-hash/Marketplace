import Link from "next/link";
import { adminSaveHeroTexts, adminSaveImage } from "@/app/actions";
import { IMAGE_SLOTS, TEXT_SLOTS, getSettings } from "@/lib/settings";
import { AdminTitle, Card } from "@/components/AdminUI";
import Flash from "@/components/Flash";

export const metadata = { title: "Apparence du site" };
type SP = Promise<Record<string, string | undefined>>;

export default async function AdminAppearance({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const st = await getSettings();
  return (
    <div className="space-y-8">
      <AdminTitle title="Apparence du site" sub="Photos du hero, vignettes, photo de fond et textes de l'accueil">
        <Link href="/" target="_blank" className="btn-ghost px-4 py-2 text-[14px]">Voir l&apos;accueil ↗</Link>
      </AdminTitle>
      <Flash erreur={sp.erreur} ok={sp.ok} />
      {!process.env.BLOB_READ_WRITE_TOKEN && (
        <p className="rounded-[10px] bg-white px-4 py-3 text-[14px]">
          Vercel Blob n&apos;est pas encore activé : les images de moins de 1,5 Mo sont enregistrées directement. Active Blob (voir le README) pour des photos plus lourdes.
        </p>
      )}

      <section>
        <h2 className="text-[17px] font-bold">Photos</h2>
        <p className="text-[13px] text-stone">Chaque emplacement accepte un fichier ou un lien d&apos;image. Retire une photo pour revenir à l&apos;affichage par défaut.</p>
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          {IMAGE_SLOTS.map((slot) => {
            const v = st[slot.key];
            return (
              <form key={slot.key} id={slot.key.replace(/\./g, "-")} action={adminSaveImage} className="rounded-[12px] bg-white p-5">
                <input type="hidden" name="key" value={slot.key} />
                <p className="font-bold">{slot.label}</p>
                <p className="text-[12px] text-stone">{slot.hint}</p>
                <div className="mt-3 grid aspect-[16/9] place-items-center overflow-hidden rounded-[8px] bg-muted">
                  {v ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={v} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-[13px] text-stone">Affichage par défaut</span>
                  )}
                </div>
                <input type="file" name="photo" accept="image/*" className="field mt-3 py-2 text-[13px]" aria-label="Fichier image" />
                <input name="url" placeholder="ou colle un lien https://…" className="field mt-2 py-2 text-[13px]" aria-label="Lien de l'image" />
                <div className="mt-3 flex gap-2">
                  <button name="action" value="enregistrer" className="btn px-4 py-2 text-[14px]">Enregistrer</button>
                  {v && <button name="action" value="supprimer" className="btn-ghost px-4 py-2 text-[14px]">Retirer</button>}
                </div>
              </form>
            );
          })}
        </div>
      </section>

      <Card>
        <h2 className="text-[17px] font-bold">Textes du hero et photo de fond</h2>
        <p className="text-[13px] text-stone">Laisse le titre vide pour afficher automatiquement le comeback en cours.</p>
        <form action={adminSaveHeroTexts} className="mt-4 grid gap-3 md:grid-cols-2">
          {TEXT_SLOTS.map((x) => (
            <div key={x.key} className={x.key === "hero.subtitle" ? "md:col-span-2" : ""}>
              <label className="label" htmlFor={x.key}>{x.label}</label>
              <input id={x.key} name={x.key} defaultValue={st[x.key] ?? ""} placeholder={x.placeholder} className="field" />
            </div>
          ))}
          <div className="md:col-span-2">
            <label className="label" htmlFor="hero.overlay">Assombrissement de la photo de fond, pour la lisibilité du texte (0 à 85 %)</label>
            <input id="hero.overlay" name="hero.overlay" type="range" min={0} max={85} step={5} defaultValue={st["hero.overlay"] ?? "40"} className="w-full accent-[#E3001B]" />
          </div>
          <div className="md:col-span-2">
            <button className="btn">Enregistrer les textes</button>
          </div>
        </form>
      </Card>
    </div>
  );
}
