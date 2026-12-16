import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Only the four stable pages. Individual dunks are deliberately left out:
 * each one is a private result someone generated, not a page worth indexing,
 * and a sitemap that grows by one URL per visitor is noise.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/play`, lastModified: now, changeFrequency: "weekly", priority: 0.95 },
    { url: `${SITE_URL}/physics`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/witness`, lastModified: now, changeFrequency: "hourly", priority: 0.6 },
  ];
}
