import "server-only";
import { put } from "@vercel/blob";
import { db } from "./db";
import { uploads } from "./schema";

export const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;
export const MAX_FALLBACK = 1.5 * 1024 * 1024;

/**
 * Enregistre une image et renvoie son URL publique.
 * Vercel Blob si configuré (8 Mo max), sinon stockage en base (1,5 Mo max) servi par /api/media/[id].
 */
export async function storeImage(f: File, folder: string, userId?: number): Promise<string> {
  if (!f.type.startsWith("image/")) throw new Error("Ce fichier n'est pas une image.");
  if (blobEnabled()) {
    if (f.size > 8 * 1024 * 1024) throw new Error("Image trop lourde (8 Mo maximum).");
    const blob = await put(`${folder}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9.]/g, "")}`, f, {
      access: "public",
      addRandomSuffix: true,
    });
    return blob.url;
  }
  if (f.size > MAX_FALLBACK) throw new Error("Image trop lourde (1,5 Mo maximum sans Vercel Blob).");
  const data = Buffer.from(await f.arrayBuffer()).toString("base64");
  const [row] = await db.insert(uploads).values({ userId, mime: f.type, data }).returning({ id: uploads.id });
  return `/api/media/${row.id}`;
}
