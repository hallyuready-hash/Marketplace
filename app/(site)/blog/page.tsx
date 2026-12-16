import Link from "next/link";
import type { Metadata } from "next";
import { POSTS } from "@/lib/blog";

export const metadata: Metadata = {
  title: "Blog : guides pour collectionneurs K-pop",
  description: "Éviter les arnaques, comprendre les versions des photocards, bien conserver sa collection.",
};

export default function BlogIndex() {
  const [first, ...rest] = POSTS;
  return (
    <div>
      <p className="text-[13px] font-bold text-seal">Blog</p>
      <h1 className="text-[34px] font-extrabold tracking-[-0.04em]">Le guide du collectionneur</h1>
      <p className="mt-1 text-[15px] text-stone">Conseils de fans pour acheter, vendre et conserver sans stress.</p>

      <Link href={`/blog/${first.slug}`} className="mt-8 grid gap-6 rounded-[16px] bg-ink p-6 text-white sm:grid-cols-[1fr_1.2fr] sm:p-10">
        <div className="grid aspect-[4/3] place-items-center rounded-[12px] bg-seal font-hangul text-[64px]">팁</div>
        <div className="flex flex-col justify-center">
          <span className="text-[12px] font-bold text-white/60">{first.tag} · {first.readMin} min</span>
          <h2 className="mt-2 text-[28px] font-extrabold leading-tight tracking-[-0.04em]">{first.title}</h2>
          <p className="mt-2 text-white/75">{first.excerpt}</p>
          <span className="mt-4 text-[14px] font-bold underline underline-offset-4">Lire l&apos;article</span>
        </div>
      </Link>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {rest.map((p) => (
          <Link key={p.slug} href={`/blog/${p.slug}`} className="rounded-[14px] border border-line p-6 hover:border-ink">
            <span className="text-[12px] font-bold text-stone">{p.tag} · {p.readMin} min</span>
            <h2 className="mt-2 text-[20px] font-bold leading-snug tracking-[-0.03em]">{p.title}</h2>
            <p className="mt-2 text-[14px] text-stone">{p.excerpt}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
