import Image from "next/image";
import Link from "next/link";
import { Search } from "lucide-react";
import type { Deal } from "@/types/deal";
import { formatPrice, getProxiedImageUrl } from "@/lib/utils";

interface HeroBannerProps {
  totalDeals: number;
  storeCount: number;
  topDeals: Deal[];
}

const QUICK_LINKS = [
  { href: "/ponude/patike", label: "Patike" },
  { href: "/ponude/jakne", label: "Jakne" },
  { href: "/ponude/duksevi", label: "Duksevi" },
  { href: "/ponude/muski", label: "Muškarci" },
  { href: "/ponude/zenski", label: "Žene" },
  { href: "/ponude/deciji", label: "Deca" },
];

// Typographic hero with live numbers and a collage of today's biggest discounts —
// real products sell the site better than a stock photo, and there's no big LCP image.
export function HeroBanner({ totalDeals, storeCount, topDeals }: HeroBannerProps) {
  const maxDiscount = topDeals.reduce((m, d) => Math.max(m, d.discountPercent), 0);
  const collage = topDeals.filter((d) => d.imageUrl).slice(0, 3);

  return (
    <section className="relative overflow-hidden border-b border-gray-200/70 bg-white dark:border-gray-800 dark:bg-gray-950">
      {/* Soft brand glow + dot grid */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-red-500/10 blur-3xl dark:bg-red-500/15" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgb(0_0_0/0.06)_1px,transparent_0)] bg-[size:24px_24px] [mask-image:linear-gradient(to_bottom,black,transparent)] dark:bg-[radial-gradient(circle_at_1px_1px,rgb(255_255_255/0.06)_1px,transparent_0)]" />
      </div>

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:py-20 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="text-center lg:text-left">
          <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white/70 px-3 py-1 text-xs font-medium text-gray-600 backdrop-blur dark:border-gray-800 dark:bg-gray-900/70 dark:text-gray-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Ažurirano danas · {storeCount} prodavnica
          </span>

          <h1 className="mt-5 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl lg:text-6xl dark:text-white">
            Sportski popusti{" "}
            <span className="whitespace-nowrap bg-gradient-to-r from-red-600 to-orange-500 bg-clip-text text-transparent">preko 50%</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-gray-600 lg:mx-0 dark:text-gray-400">
            Svaki dan pretražujemo najveće sportske prodavnice u Srbiji i izdvajamo samo najveća sniženja. Uštedi vreme i novac.
          </p>

          <form action="/ponude" method="get" role="search" className="mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-2xl border border-gray-200 bg-white p-2 shadow-lg shadow-gray-900/5 lg:mx-0 dark:border-gray-800 dark:bg-gray-900">
            <Search className="ml-2 h-5 w-5 shrink-0 text-gray-400" aria-hidden />
            <input
              type="search"
              name="q"
              placeholder="Nike Air Max, jakna, kopačke…"
              aria-label="Pretraži ponude"
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-base text-gray-900 placeholder:text-gray-400 focus:outline-none dark:text-white"
            />
            <button type="submit" className="shrink-0 cursor-pointer rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700">
              Traži
            </button>
          </form>

          <div className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start">
            {QUICK_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-full border border-gray-200 px-3.5 py-1.5 text-sm text-gray-700 transition-colors hover:border-red-300 hover:text-red-600 dark:border-gray-800 dark:text-gray-300 dark:hover:border-red-800 dark:hover:text-red-400"
              >
                {l.label}
              </Link>
            ))}
          </div>

          <dl className="mx-auto mt-10 grid max-w-md grid-cols-3 gap-6 lg:mx-0">
            {[
              [totalDeals.toLocaleString("sr-RS"), "aktivnih ponuda"],
              [String(storeCount), "prodavnica"],
              [`−${maxDiscount}%`, "najveći popust"],
            ].map(([value, label]) => (
              <div key={label}>
                <dt className="sr-only">{label}</dt>
                <dd className="text-2xl font-bold tracking-tight text-gray-900 tabular-nums sm:text-3xl dark:text-white">{value}</dd>
                <dd className="text-xs text-gray-500 dark:text-gray-400">{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Collage of today's top discounts (desktop) */}
        {collage.length === 3 && (
          <div className="relative hidden h-[440px] lg:block" aria-hidden>
            {collage.map((d, i) => (
              <Link
                key={d.id}
                href={`/ponuda/${d.id}`}
                tabIndex={-1}
                className={`absolute w-60 overflow-hidden rounded-3xl border border-gray-200/80 bg-white shadow-2xl shadow-gray-900/10 transition-transform duration-500 hover:z-20 hover:scale-105 dark:border-gray-800 dark:bg-gray-900 ${
                  ["left-4 top-10 -rotate-6 z-10", "left-1/2 top-0 -translate-x-1/2 rotate-2 z-[11]", "right-2 top-24 rotate-6 z-10"][i]
                }`}
              >
                <div className="relative aspect-square bg-gray-100">
                  <Image src={getProxiedImageUrl(d.imageUrl)} alt="" fill sizes="240px" className="object-contain p-4 mix-blend-multiply" priority={i === 1} />
                  <span className="absolute left-3 top-3 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white">−{d.discountPercent}%</span>
                </div>
                <div className="p-3">
                  <p className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">{d.name}</p>
                  <p className="mt-0.5 text-base font-bold text-red-600 dark:text-red-500">
                    {formatPrice(d.salePrice)}{" "}
                    <span className="text-xs font-normal text-gray-400 line-through">{formatPrice(d.originalPrice)}</span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
