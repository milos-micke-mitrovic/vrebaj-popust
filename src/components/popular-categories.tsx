import Link from "next/link";
import Image from "next/image";

const FEATURED_BRANDS = [
  { slug: "nike", label: "Nike", logo: "/logos/nike.svg" },
  { slug: "adidas", label: "Adidas", logo: "/logos/adidas.svg" },
  { slug: "puma", label: "Puma", logo: "/logos/puma.svg" },
  { slug: "new-balance", label: "New Balance", logo: "/logos/new-balance.svg" },
];

const OTHER_BRANDS = [
  { slug: "under-armour", label: "Under Armour" },
  { slug: "the-north-face", label: "The North Face" },
  { slug: "jordan", label: "Jordan" },
  { slug: "joma", label: "Joma" },
  { slug: "sergio-tacchini", label: "Sergio Tacchini" },
  { slug: "reebok", label: "Reebok" },
  { slug: "converse", label: "Converse" },
  { slug: "columbia", label: "Columbia" },
  { slug: "vans", label: "Vans" },
  { slug: "hoka", label: "Hoka" },
];

// Driven by Search Console: these are the queries that actually bring impressions,
// so linking them internally points crawl equity at the pages that already rank.
const POPULAR_SEARCHES = [
  { slug: "la-terra-patike", label: "La Terra patike" },
  { slug: "joma-patike", label: "Joma patike" },
  { slug: "sergio-tacchini-patike", label: "Sergio Tacchini patike" },
  { slug: "rang-patike", label: "Rang patike" },
  { slug: "nike-patike", label: "Nike patike" },
  { slug: "adidas-patike", label: "Adidas patike" },
  { slug: "hoka-patike", label: "Hoka patike" },
  { slug: "patike-muski", label: "Muške patike" },
  { slug: "patike-zenski", label: "Ženske patike" },
  { slug: "patike-deciji", label: "Dečije patike" },
  { slug: "kopacke", label: "Kopačke" },
  { slug: "papuce", label: "Papuče" },
  { slug: "lotto-patike", label: "Lotto patike" },
];

export function PopularCategories() {
  return (
    <section className="bg-gray-950 py-14 text-white sm:py-20 dark:bg-gray-900">
      <div className="mx-auto max-w-7xl px-4">
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Brendovi na popustu</h2>

        <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-white/15 md:grid-cols-4">
          {FEATURED_BRANDS.map((brand) => (
            <Link
              key={brand.slug}
              href={`/ponude/${brand.slug}`} prefetch={false}
              className="flex h-36 items-center justify-center bg-gray-950 transition-colors hover:bg-red-600 md:h-48 dark:bg-gray-900 dark:hover:bg-red-600"
            >
              <Image src={brand.logo} alt={brand.label} width={140} height={70} className="h-auto w-[100px] object-contain md:w-[130px]" />
            </Link>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 sm:gap-x-8">
          {OTHER_BRANDS.map((brand) => (
            <Link
              key={brand.slug}
              href={`/ponude/${brand.slug}`} prefetch={false}
              className="text-xl font-bold tracking-tight text-white transition-colors hover:text-red-400 sm:text-2xl"
            >
              {brand.label}
            </Link>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/15 pt-6 text-sm">
          <span className="text-gray-400">Popularno:</span>
          {POPULAR_SEARCHES.map((search) => (
            <Link key={search.slug} href={`/ponude/${search.slug}`} prefetch={false} className="text-gray-300 transition-colors hover:text-white">
              {search.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
