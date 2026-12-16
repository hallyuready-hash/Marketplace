/** Petits composants du dashboard admin */
export function AdminTitle({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[26px] font-extrabold tracking-[-0.04em]">{title}</h1>
        {sub && <p className="text-[14px] text-stone">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[12px] bg-white p-5 ${className}`}>{children}</div>;
}

export function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-[12px] bg-white p-5">
      <p className="text-[13px] text-stone">{label}</p>
      <p className="mt-1 text-[30px] font-extrabold leading-none tracking-[-0.04em]">{value}</p>
      {hint && <p className="mt-1 text-[12px] text-stone">{hint}</p>}
    </div>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-[12px] bg-white">
      <table className="w-full min-w-[640px] text-left text-[14px]">
        <thead className="border-b border-line text-[12px] text-stone">
          <tr>{head.map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Status({ value }: { value: string }) {
  const map: Record<string, [string, string]> = {
    active: ["En ligne", "bg-jade/10 text-jade"],
    reserved: ["Réservée", "bg-cobalt/10 text-cobalt"],
    sold: ["Vendue", "bg-muted text-ink"],
    traded: ["Échangée", "bg-muted text-ink"],
    removed: ["Retirée", "bg-seal/10 text-seal"],
    pending: ["Paiement en cours", "bg-muted text-stone"],
    paid: ["Payée", "bg-cobalt/10 text-cobalt"],
    shipped: ["Expédiée", "bg-cobalt/10 text-cobalt"],
    delivered: ["Reçue", "bg-jade/10 text-jade"],
    cancelled: ["Annulée", "bg-muted text-stone"],
    refunded: ["Remboursée", "bg-seal/10 text-seal"],
    rejected: ["Refusée", "bg-seal/10 text-seal"],
    moderation: ["En vérification", "bg-ink text-white"],
    resolved_refund: ["Remboursé", "bg-muted text-ink"],
    resolved_release: ["Vendeur payé", "bg-jade/10 text-jade"],
    open: ["Ouverte", "bg-jade/10 text-jade"],
    fulfilled: ["Trouvée", "bg-muted text-ink"],
    closed: ["Fermée", "bg-muted text-stone"],
  };
  const [label, cls] = map[value] ?? [value, "bg-muted"];
  return <span className={`inline-block rounded-[4px] px-1.5 py-0.5 text-[12px] font-semibold ${cls}`}>{label}</span>;
}
