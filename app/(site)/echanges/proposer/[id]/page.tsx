import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getListing, searchListings } from "@/lib/queries";
import { proposeTrade } from "@/app/actions";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Proposer un échange" };
type P = Promise<{ id: string }>;
type SP = Promise<Record<string, string | undefined>>;

export default async function ProposeTradePage({ params, searchParams }: { params: P; searchParams: SP }) {
  const id = Number((await params).id);
  const user = await requireUser(`/echanges/proposer/${id}`);
  const sp = await searchParams;
  const target = await getListing(id);
  if (!target) notFound();
  const mine = await searchListings({ vendeur: String(user.id), limit: 100 });
  const offerable = mine;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="stamp text-[26px]">Proposer un échange</h1>
      <p className="mt-1 text-sm text-stone">
        Contre : <strong>{target.title}</strong> de @{target.sellerPseudo}
      </p>
      <div className="my-5">
        <Flash erreur={sp.erreur} />
      </div>

      {offerable.length === 0 ? (
        <div className="panel p-5">
          <p className="font-bold">Pour proposer un échange, mets d&apos;abord en ligne les cartes que tu proposes.</p>
          <Link href="/vendre" className="btn mt-4">Mettre une annonce</Link>
        </div>
      ) : (
        <form action={proposeTrade} className="space-y-5">
          <input type="hidden" name="targetId" value={target.id} />
          <fieldset className="panel p-4">
            <legend className="stamp px-1 text-lg">Ce que tu proposes (5 max)</legend>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {offerable.map((l) => (
                <label key={l.id} className="cursor-pointer">
                  <input type="checkbox" name="offered" value={l.id} className="peer sr-only" />
                  <div className="rounded-[10px] border border-line bg-muted p-1 peer-checked:bg-ink peer-checked:text-white peer-checked:border-ink peer-checked:shadow-glow">
                    <div className="flex aspect-pc flex-col justify-end p-1.5" style={{ background: l.groupColor ?? "#111114", color: l.groupText ?? "#fff" }}>
                      <span className="stamp text-sm leading-none">{l.memberName ?? l.groupName ?? l.title}</span>
                    </div>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs font-bold">{l.title}</p>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label className="label" htmlFor="message">Message (optionnel)</label>
            <textarea id="message" name="message" rows={3} maxLength={500} className="field" placeholder="Envoi en toploader + sleeve, suivi Mondial Relay…" />
          </div>
          <div className="border border-line bg-card p-3 text-sm">
            Une fois acceptée, chacun envoie son colis avec un numéro de suivi. L&apos;échange se valide quand les deux confirment la réception.
          </div>
          <button className="btn-ink w-full py-3">Envoyer la proposition</button>
        </form>
      )}
    </div>
  );
}
