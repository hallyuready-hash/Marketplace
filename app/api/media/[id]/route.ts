import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { uploads } from "@/lib/schema";

/** Sert une image stockée en base (utilisé tant que Vercel Blob n'est pas activé) */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!id) return new Response("Introuvable", { status: 404 });
  const row = await db.query.uploads.findFirst({ where: eq(uploads.id, id) });
  if (!row) return new Response("Introuvable", { status: 404 });
  return new Response(Buffer.from(row.data, "base64"), {
    headers: { "Content-Type": row.mime, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
