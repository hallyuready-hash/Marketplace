import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/format";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/api/media/"], disallow: ["/admin", "/compte", "/commandes", "/messages", "/favoris", "/notifications", "/wishlist", "/binder", "/echanges", "/vendre", "/connexion", "/inscription", "/recherche", "/api/"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
