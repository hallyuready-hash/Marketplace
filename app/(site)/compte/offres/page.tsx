/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { euros, timeAgo } from "@/lib/format";
import { expired, finalCents, offerList } from "@/lib/offers";
import { answerOffer } from "@/app/actions";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Offres" };
type SP = Promise<Record<string, string | undefined>>;

const LABEL: Record<string, [string, string]> = {
  pending: ["En attente du vendeur", "bg-muted text-ink"],
  countered: ["Contre-offre envoyée", "bg-ink text-white"],
  accepted: ["Acceptée", "bg-jade/10 text-jade"],
  declined: ["Refusée", "bg-muted text-stone"],
  cancelled: ["Annulée", "bg-muted text-stone"],
  used: ["Achetée", "bg-jade/10 text-jade"],
  expired: ["Expirée", "bg-muted text-stone"],
};

export default async function OffersPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/compte/offres");
  const sp = await searchParams;
  const side = sp.vue === "envoyees" ? "envoyees" : "recues";
  const rows = await offerList(user.id, side);
  const retour = `/compte/offres${side === "envoyees" ? "?vue=envoyees" : ""}`;

  return (
    <div>
      <h1 className="mb-1 text-[28px] font-extrabold tracking-[-0.04em]">Offres</h1>
      <p className="mb-5 text-[14px] text-stone">
        Les offres durent 48 h. Une offre acceptée permet à l&apos;acheteur de payer à ce prix, toujours avec le paiement protégé.
      </p>
      <Flash erreur={sp.erreur} ok={sp.ok} />
      <nav className="mb-4 flex gap-2">
        {[
          ["recues", "Reçues"],
          ["envoyees", "Envoyées"],
        ].map(([k, label]) => (
          <Link
            key={k}
            href={`/compte/offres${k === "envoyees" ? "?vue=envoyees" : ""}`}
            className={`rounded-full border px-4 py-1.5 text-[14px] font-semibold ${side === k ? "border-ink bg-ink text-white" : "border-line"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="rounded-[12px] bg-muted px-4 py-10 text-center">
          <p className="font-bold">{side === "recues" ? "Aucune offre reçue pour l'instant" : "Tu n'as fait aucune offre"}</p>
          <p className="mt-1 text-[14px] text-stone">
            {side === "recues"
              ? "Les fans peuvent te proposer un prix sur tes annonces en vente."
              : "Sur chaque annonce en vente, utilise « Faire une offre » pour proposer ton prix."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-[12px] border border-line">
          {rows.map(({ o, title, images, priceCents, listingStatus, pseudo }) => {
            const status = expired(o) ? "expired" : o.status;
            const [label, cls] =
              side === "recues" && status === "pending"
                ? ["À traiter", "bg-seal text-white"]
                : side === "envoyees" && status === "countered"
                  ? ["Contre-offre reçue", "bg-ink text-white"]
                  : (LABEL[status] ?? [status, "bg-muted"]);
            const live = listingStatus === "active";
            const sellerTurn = side === "recues" && status === "pending" && live;
            const buyerTurn = side === "envoyees" && status === "countered" && live;
            return (
              <li key={o.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <Link href={`/annonce/${o.listingId}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="h-16 w-12 shrink-0 overflow-hidden rounded-[6px] bg-muted">
                    {images[0] && <img src={images[0]} alt="" className="h-full w-full object-cover" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{title}</span>
                    <span className="block text-[13px] text-stone">
                      {side === "recues" ? `de @${pseudo}` : `à @${pseudo}`} · {timeAgo(o.createdAt)} · prix affiché {priceCents ? euros(priceCents) : "—"}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-[17px] font-extrabold">{euros(o.amountCents)}</span>
                      {o.counterCents && <span className="text-[13px]">→ contre-offre {euros(o.counterCents)}</span>}
                      <span className={`rounded-[4px] px-1.5 py-0.5 text-[11px] font-bold ${cls}`}>{label}</span>
                      {!live && <span className="text-[11px] text-stone">Annonce plus disponible</span>}
                    </span>
                  </span>
                </Link>

                {sellerTurn && (
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Act id={o.id} d="accept" retour={retour} cls="btn px-4 py-2 text-[14px]">Accepter</Act>
                    <form action={answerOffer} className="flex items-center gap-1">
                      <input type="hidden" name="offerId" value={o.id} />
                      <input type="hidden" name="decision" value="counter" />
                      <input type="hidden" name="retour" value={retour} />
                      <input name="contre" inputMode="decimal" required placeholder="Contre €" aria-label="Montant de la contre-offre" className="field w-24 px-2.5 py-2 text-[14px]" />
                      <button className="btn-ghost px-3 py-2 text-[14px]">Proposer</button>
                    </form>
                    <Act id={o.id} d="decline" retour={retour} cls="px-2 py-2 text-[13px] font-semibold text-stone underline">Refuser</Act>
                  </div>
                )}
                {buyerTurn && (
                  <div className="flex gap-2 sm:justify-end">
                    <Act id={o.id} d="accept" retour={retour} cls="btn px-4 py-2 text-[14px]">Accepter {euros(o.counterCents!)}</Act>
                    <Act id={o.id} d="decline" retour={retour} cls="btn-ghost px-4 py-2 text-[14px]">Refuser</Act>
                  </div>
                )}
                {side === "envoyees" && status === "accepted" && live && (
                  <Link href={`/annonce/${o.listingId}`} className="btn bg-seal px-4 py-2 text-[14px] hover:bg-seal/90">
                    Acheter à {euros(finalCents(o))}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Act({ id, d, retour, cls, children }: { id: number; d: string; retour: string; cls: string; children: React.ReactNode }) {
  return (
    <form action={answerOffer}>
      <input type="hidden" name="offerId" value={id} />
      <input type="hidden" name="decision" value={d} />
      <input type="hidden" name="retour" value={retour} />
      <button className={cls}>{children}</button>
    </form>
  );
}
