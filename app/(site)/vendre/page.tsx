import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getCatalog } from "@/lib/queries";
import { createListing } from "@/app/actions";
import ListingForm from "@/components/ListingForm";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vendre ou échanger" };

type SP = Promise<Record<string, string | undefined>>;

export default async function SellPage({ searchParams }: { searchParams: SP }) {
  await requireUser("/vendre");
  const sp = await searchParams;
  const catalog = await getCatalog();
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="stamp text-[26px]">Glisse une carte</h1>
      <p className="mb-6 mt-1 text-sm text-stone">Les fans qui l&apos;ont dans leur wishlist seront prévenus dès la publication.</p>
      <Flash erreur={sp.erreur} />
      {sp.demande && (
        <p className="mb-5 rounded-[10px] bg-muted px-4 py-3 text-[14px] font-semibold">
          Cette annonce sera proposée directement au fan qui la cherche.
        </p>
      )}
      <ListingForm
        catalog={catalog}
        action={createListing}
        uploads={!!process.env.BLOB_READ_WRITE_TOKEN}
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
