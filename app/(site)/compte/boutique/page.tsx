import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { updateShipZip, updateShop } from "@/app/actions";
import ShopForm from "@/components/ShopForm";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ma boutique" };
type SP = Promise<Record<string, string | undefined>>;

export default async function MyShopPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/compte/boutique");
  const sp = await searchParams;
  return (
    <div className="max-w-2xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.04em]">Ma boutique</h1>
          <p className="text-[14px] text-stone">Ta vitrine publique : photo, bannière, @pseudo et couleur. C&apos;est ce que voient les fans.</p>
        </div>
        <Link href={`/@${user.pseudo}`} className="btn-ghost px-4 py-2 text-[14px]">Voir ma boutique</Link>
      </div>
      <Flash erreur={sp.erreur} ok={sp.ok} />
      <ShopForm
        action={updateShop}
        maxMb={process.env.BLOB_READ_WRITE_TOKEN ? 8 : 1.5}
        init={{
          pseudo: user.pseudo,
          shopName: user.shopName ?? "",
          bio: user.bio ?? "",
          accent: user.accent ?? "#111111",
          avatar: user.avatar,
          banner: user.banner,
        }}
      />
      <form action={updateShipZip} className="mt-8 rounded-[12px] border border-line p-5">
        <input type="hidden" name="retour" value="/compte/boutique" />
        <p className="font-bold">Expédition</p>
        <p className="text-[13px] text-stone">Ton code postal sert uniquement à calculer les frais de port exacts pour tes acheteurs. Il n&apos;est jamais affiché.</p>
        <div className="mt-3 flex max-w-sm gap-2">
          <input name="shipZip" defaultValue={user.shipZip ?? ""} inputMode="numeric" maxLength={5} placeholder="59000" aria-label="Code postal d'expédition" className="field" />
          <button className="btn shrink-0">Enregistrer</button>
        </div>
      </form>
    </div>
  );
}
