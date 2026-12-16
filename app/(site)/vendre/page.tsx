import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getCatalog } from "@/lib/queries";
import { createListing } from "@/app/actions";
import SellWizard from "@/components/SellWizard";
import { getProtectConfig, getShippingConfig, packlinkReady } from "@/lib/commerce";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vendre ou échanger" };

type SP = Promise<Record<string, string | undefined>>;

export default async function SellPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser("/vendre");
  const sp = await searchParams;
  const [catalog, protectCfg, shipCfg] = await Promise.all([getCatalog(), getProtectConfig(), getShippingConfig()]);
  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-[13px] font-bold text-seal">0 % de commission · 2 minutes</p>
      <h1 className="text-[30px] font-extrabold tracking-[-0.04em]">Mettre un article en vente</h1>
      <p className="mb-6 mt-1 text-[14px] text-stone">Les fans qui l&apos;ont dans leur wishlist ou dans leurs recherches sont prévenus dès la publication.</p>
      <Flash erreur={sp.erreur} />
      {sp.demande && (
        <p className="mb-5 rounded-[10px] bg-muted px-4 py-3 text-[14px] font-semibold">
          Cette annonce sera proposée directement au fan qui la cherche.
        </p>
      )}
      <SellWizard
        catalog={catalog}
        action={createListing}
        uploads={true}
        maxPhotoMb={process.env.BLOB_READ_WRITE_TOKEN ? 8 : 1.5}
        fees={{ protect: protectCfg, shipping: shipCfg, live: packlinkReady(shipCfg), shipZip: user.shipZip }}
        prefill={{
          demande: sp.demande,
          universe: sp.universe,
          subcategory: sp.subcategory,
          groupId: sp.groupId ? Number(sp.groupId) : undefined,
          memberId: sp.memberId ? Number(sp.memberId) : undefined,
          albumId: sp.albumId ? Number(sp.albumId) : undefined,
        }}
      />
    </div>
  );
}
