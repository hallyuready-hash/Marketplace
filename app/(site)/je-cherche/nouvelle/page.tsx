import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getCatalog } from "@/lib/queries";
import { createRequest } from "@/app/actions";
import RequestForm from "@/components/RequestForm";
import Flash from "@/components/Flash";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Publier ce que je cherche" };
type SP = Promise<Record<string, string | undefined>>;

export default async function NewRequestPage({ searchParams }: { searchParams: SP }) {
  await requireUser("/je-cherche/nouvelle");
  const sp = await searchParams;
  const catalog = await getCatalog();
  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-[13px] font-semibold text-seal">Recherche inversée</p>
      <h1 className="text-[28px] font-extrabold tracking-[-0.04em]">Qu&apos;est-ce que tu cherches ?</h1>
      <p className="mb-6 mt-1 text-[14px] text-stone">Les vendeurs qui l&apos;ont seront prévenus et pourront te faire une offre.</p>
      <Flash erreur={sp.erreur} />
      <RequestForm catalog={catalog} action={createRequest} />
    </div>
  );
}
