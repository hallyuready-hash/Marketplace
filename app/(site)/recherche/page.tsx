import type { Metadata } from "next";
import { searchListings } from "@/lib/queries";
import Grid from "@/components/Grid";
import Filters from "@/components/Filters";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Recherche" };

type SP = Promise<Record<string, string | undefined>>;

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const items = await searchListings(sp);
  return (
    <div>
      <form action="/recherche" className="mb-4 flex gap-2">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Groupe, membre, album…" className="field" aria-label="Recherche" />
        <button className="btn-ink">Chercher</button>
      </form>
      <h1 className="stamp mb-4 text-[22px]">
        {sp.q ? <>Résultats pour « {sp.q} »</> : "Toutes les annonces"}
      </h1>
      <Filters action="/recherche" params={sp} hidden={{ q: sp.q }} />
      <Grid items={items} empty="Aucun résultat. Essaie un autre mot, ou ajoute la carte à ta wishlist." />
    </div>
  );
}
