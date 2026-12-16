import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { POSTS, postBySlug } from "@/lib/blog";

type P = Promise<{ slug: string }>;

export function generateStaticParams() {
  return POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const p = postBySlug((await params).slug);
  return p ? { title: p.title, description: p.excerpt, openGraph: { type: "article" } } : {};
}

export default async function PostPage({ params }: { params: P }) {
  const p = postBySlug((await params).slug);
  if (!p) notFound();
  const others = POSTS.filter((x) => x.slug !== p.slug);
  return (
    <article className="mx-auto max-w-2xl">
      <Link href="/blog" className="text-[13px] font-semibold text-stone hover:text-ink">← Blog</Link>
      <p className="mt-6 text-[13px] font-bold text-seal">{p.tag} · {p.readMin} min de lecture</p>
      <h1 className="mt-1 text-[34px] font-extrabold leading-tight tracking-[-0.04em]">{p.title}</h1>
      <p className="mt-3 text-[17px] text-stone">{p.excerpt}</p>
      <div className="doc mt-8">
        {p.body.map((b, i) => (
          <div key={i}>
            {b.h && <h2>{b.h}</h2>}
            {b.p && <p>{b.p}</p>}
            {b.list && (
              <ul>
                {b.list.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <div className="mt-10 rounded-[14px] bg-muted p-6">
        <p className="text-[18px] font-bold">Prêt à compléter ta collection ?</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/photocards" className="btn">Voir les photocards</Link>
          <Link href="/je-cherche/nouvelle" className="btn-ghost">Publier ce que je cherche</Link>
        </div>
      </div>
      <div className="mt-10 border-t border-line pt-6">
        <p className="mb-3 text-[14px] font-bold">À lire aussi</p>
        {others.map((o) => (
          <Link key={o.slug} href={`/blog/${o.slug}`} className="block py-1.5 text-[15px] font-semibold hover:underline">{o.title}</Link>
        ))}
      </div>
    </article>
  );
}
