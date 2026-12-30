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

const CATEGORIES = [
  { slug: "patike", label: "Patike", image: "/images/categories/sneakers.png" },
  { slug: "jakne", label: "Jakne", image: "/images/categories/jacket.png" },
  { slug: "duksevi", label: "Duksevi", image: "/images/categories/hoodie.png" },
  { slug: "trenerke", label: "Trenerke", image: "/images/categories/tracksuit.png" },
  { slug: "majice", label: "Majice", image: "/images/categories/tshirt.png" },
  { slug: "cizme", label: "Čizme", image: "/images/categories/boots.png" },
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
    <section className="bg-gray-50 py-14 sm:py-16 dark:bg-gray-950">
      <div className="mx-auto max-w-7xl px-4">
        {/* Section Header */}
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-red-600 dark:text-red-500">Istraži</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl dark:text-white">
            Pronađi po brendu ili kategoriji
          </h2>
        </div>

        {/* Featured Brands - Large Cards with Logos */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {FEATURED_BRANDS.map((brand) => (
            <Link
              key={brand.slug}
              href={`/ponude/${brand.slug}`}
              className="group relative overflow-hidden rounded-2xl bg-gray-900 p-6 ring-1 ring-white/5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-gray-900/20 md:p-8 dark:bg-gray-900"
            >
              {/* Logo */}
              <div className="flex items-center justify-center h-16 md:h-20 mb-4">
                <Image
                  src={brand.logo}
                  alt={brand.label}
                  width={140}
                  height={70}
                  className="object-contain w-[100px] md:w-[120px] h-auto opacity-90 group-hover:opacity-100 transition-opacity"
                />
              </div>
              {/* CTA */}
              <div className="text-center">
                <span className="text-sm text-white/70 group-hover:text-white transition-colors">
                  Pogledaj ponude →
                </span>
              </div>
              <div className="absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-red-500/0 to-transparent transition-all duration-300 group-hover:via-red-500/80" />
            </Link>
          ))}
        </div>

        {/* Other Brands - Smaller Grid */}
        <div className="mb-10 flex flex-wrap gap-2">
          {OTHER_BRANDS.map((brand) => (
            <Link
              key={brand.slug}
              href={`/ponude/${brand.slug}`}
              className="rounded-full border border-gray-200 bg-white px-4 py-2.5 text-center text-sm font-medium text-gray-700 transition-colors hover:border-gray-900 hover:text-gray-900 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300 dark:hover:border-gray-500 dark:hover:text-white"
            >
              {brand.label}
            </Link>
          ))}
        </div>

        {/* Categories - Image Cards */}
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3 mb-10">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.slug}
              href={`/ponude/${cat.slug}`}
              className="group relative aspect-[4/5] overflow-hidden rounded-2xl transition-all duration-300 hover:shadow-xl"
            >
              <Image
                src={cat.image}
                alt={cat.label}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between p-3">
                <span className="text-sm font-semibold text-white md:text-base">{cat.label}</span>
                <span className="text-white/70 transition-transform duration-300 group-hover:translate-x-0.5">→</span>
              </div>
            </Link>
          ))}
        </div>

        {/* Popular Searches - Subtle Links */}
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 pt-6 border-t border-gray-200 dark:border-gray-800">
          <span className="text-sm text-gray-500 dark:text-gray-500">Popularno:</span>
          {POPULAR_SEARCHES.map((search) => (
            <Link
              key={search.slug}
              href={`/ponude/${search.slug}`}
              className="text-sm text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
            >
              {search.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
