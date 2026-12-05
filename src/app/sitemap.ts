import { MetadataRoute } from "next";
import { getPrisma } from "@/lib/db";
import { getAbsoluteImageUrl } from "@/lib/utils";
import { SEO_FILTER_PAGES } from "@/lib/filter-parser";

// Always regenerate so lastmod reflects current DB state and removed deals
// disappear immediately. Without this, Next.js statically generates the sitemap
// at build time and freezes it — Google then sees the catalog as unchanged
// even when scrapers run and clean up daily. Cost is one DB query per Googlebot
// hit, which is negligible.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://www.vrebajpopust.rs";
  const now = new Date();

  // Main pages
  const mainPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/ponude`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/o-nama`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/privatnost`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${baseUrl}/uslovi`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];

  // Filter pages (categories, brands, genders) - permanent SEO pages
  const filterPages: MetadataRoute.Sitemap = SEO_FILTER_PAGES.map((filter) => ({
    url: `${baseUrl}/ponude/${filter}`,
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));

  // Product pages - all active deals for long-tail SEO
  // These capture searches like "Nike Air Max 90 popust" etc.
  // Select only the fields the sitemap needs — this route is force-dynamic, so
  // loading and mapping all ~6000 full deal objects on every Googlebot hit is wasteful.
  const prisma = await getPrisma();
  const deals = await prisma.deal.findMany({
    select: { id: true, scrapedAt: true, imageUrl: true },
  });
  const productPages: MetadataRoute.Sitemap = deals.map((deal) => ({
      url: `${baseUrl}/ponuda/${deal.id}`,
      lastModified: deal.scrapedAt ? new Date(deal.scrapedAt) : now,
      changeFrequency: "daily" as const,
      priority: 0.6,
      // Declare the product image for Google Images via the <image:image>
      // sitemap extension — without this the catalog's images go undiscovered.
      ...(deal.imageUrl ? { images: [getAbsoluteImageUrl(deal.imageUrl)] } : {}),
    }));

  return [...mainPages, ...filterPages, ...productPages];
}
