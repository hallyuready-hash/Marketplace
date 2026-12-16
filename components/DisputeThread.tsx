/* eslint-disable @next/next/no-img-element */
import { timeAgo } from "@/lib/format";
import { postDisputeMessage } from "@/app/actions";
import { DISPUTE_REASONS } from "@/lib/safety";

type Msg = { id: number; role: string; body: string; images: string[]; createdAt: Date; pseudo: string };
const ROLE: Record<string, [string, string]> = {
  acheteur: ["Acheteur", "bg-muted"],
  vendeur: ["Vendeur", "bg-white border border-line"],
  hallyu: ["Hallyu Ready", "bg-ink text-white"],
};
export const DISPUTE_STATUS: Record<string, string> = {
  open: "En cours d'examen",
  resolved_refund: "Résolu : remboursement",
  resolved_release: "Résolu : vendeur payé",
  closed: "Clos",
};

/** Fil d'un litige (acheteur, vendeur, Hallyu Ready) */
export default function DisputeThread({
  dispute,
  messages,
  retour,
  canPost,
  asAdmin = false,
}: {
  dispute: { id: number; reason: string; status: string; resolution: string | null };
  messages: Msg[];
  retour: string;
  canPost: boolean;
  asAdmin?: boolean;
}) {
  return (
    <section className="rounded-[12px] border border-ink">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <p className="font-extrabold">Litige · {DISPUTE_REASONS[dispute.reason] ?? dispute.reason}</p>
        <span className={`rounded-[4px] px-2 py-0.5 text-[12px] font-bold ${dispute.status === "open" ? "bg-seal text-white" : "bg-muted"}`}>
          {DISPUTE_STATUS[dispute.status] ?? dispute.status}
        </span>
      </div>
      <ul className="space-y-3 p-4">
        {messages.map((m) => {
          const [label, cls] = ROLE[m.role] ?? [m.role, "bg-muted"];
          return (
            <li key={m.id} className={`rounded-[10px] p-3 text-[14px] ${cls}`}>
              <p className="mb-1 text-[12px] font-bold opacity-80">
                {label}
                {m.role !== "hallyu" ? ` · @${m.pseudo}` : ""} · {timeAgo(m.createdAt)}
              </p>
              <p className="whitespace-pre-line">{m.body}</p>
              {m.images.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.images.map((src) => (
                    <a key={src} href={src} target="_blank" rel="noreferrer" className="block h-20 w-20 overflow-hidden rounded-[6px] bg-muted">
                      <img src={src} alt="Photo jointe" className="h-full w-full object-cover" />
                    </a>
                  ))}
                </div>
              )}
            </li>
          );
        })}
        {dispute.resolution && dispute.status !== "open" && (
          <li className="rounded-[10px] border border-line p-3 text-[14px]">
            <span className="font-bold">Décision :</span> {dispute.resolution}
          </li>
        )}
      </ul>
      {canPost && dispute.status === "open" && (
        <form action={postDisputeMessage} className="space-y-2 border-t border-line p-4">
          <input type="hidden" name="disputeId" value={dispute.id} />
          <input type="hidden" name="retour" value={retour} />
          {asAdmin && <input type="hidden" name="asAdmin" value="1" />}
          <textarea name="body" required rows={3} placeholder={asAdmin ? "Message aux deux parties…" : "Ta réponse, avec tous les détails utiles…"} className="field" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input type="file" name="photos" accept="image/*" multiple className="text-[13px]" aria-label="Photos" />
            <button className="btn">Envoyer</button>
          </div>
        </form>
      )}
    </section>
  );
}
