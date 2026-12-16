import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: Pool };

function makePool() {
  // Accepte aussi la version « psql '…' » copiée depuis Neon, et les guillemets ou espaces en trop
  const raw = (process.env.DATABASE_URL ?? "").trim();
  const url = raw.match(/postgres(?:ql)?:\/\/[^\s'"]+/)?.[0] ?? "";
  if (!url) {
    // Pas d'erreur à l'import : le build (Vercel) doit pouvoir passer même sans base.
    // Les requêtes échoueront avec ce message tant que DATABASE_URL n'est pas configurée.
    console.error("[db] DATABASE_URL manquant : ajoute-la dans Vercel → Settings → Environment Variables, puis redéploie.");
    return new Pool({ connectionString: "postgresql://DATABASE_URL_manquant@127.0.0.1:1/none", max: 1 });
  }
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  return new Pool({
    connectionString: url,
    max: 5,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
}

const pool = globalForDb.pool ?? makePool();
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema });
export { schema };
