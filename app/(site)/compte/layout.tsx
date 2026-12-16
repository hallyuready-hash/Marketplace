import { requireUser } from "@/lib/auth";
import { stripeEnabled } from "@/lib/stripe";
import AccountNav from "@/components/AccountNav";

/** Espace vendeur / acheteur : menu à gauche (en onglets sur mobile) */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/compte");
  return (
    <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-10">
      <aside className="lg:sticky lg:top-48 lg:self-start">
        <p className="mb-1 hidden text-[12px] font-semibold text-stone lg:block">Mon espace</p>
        <p className="mb-3 hidden text-[18px] font-extrabold tracking-[-0.03em] lg:block">@{user.pseudo}</p>
        <AccountNav alert={stripeEnabled() && !user.stripeOnboarded} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
