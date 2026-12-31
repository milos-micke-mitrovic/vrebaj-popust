import Image from "next/image";
import Link from "next/link";
import { Search } from "lucide-react";
import { Snowfall } from "@/components/holiday";
import type { Deal } from "@/types/deal";
import { formatPrice, formatProductName, getProxiedImageUrl } from "@/lib/utils";

interface HeroBannerProps {
  totalDeals: number;
  storeCount: number;
  /** Up to three deals shown next to the headline, the first one large. */
  deals: Deal[];
  /** Year to greet during the New Year season, otherwise null. */
  newYear: number | null;
}

function HeroDeal({ deal, large }: { deal: Deal; large?: boolean }) {
  return (
    <Link
      href={`/ponuda/${deal.id}`} prefetch={false}
      className={`group relative flex flex-col overflow-hidden rounded-3xl bg-gray-100 p-4 text-gray-900 dark:bg-gray-200 ${large ? "col-span-2 lg:p-6" : ""}`}
    >
      <div className={`relative ${large ? "h-44 sm:h-64" : "h-24 sm:h-32"}`}>
        <Image
          src={getProxiedImageUrl(deal.imageUrl)}
          alt={deal.name}
          fill
          sizes={large ? "(max-width: 1024px) 90vw, 560px" : "(max-width: 1024px) 45vw, 270px"}
          className="object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
          priority={large}
        />
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm text-gray-600">{formatProductName(deal.name)}</p>
          <p className={`font-bold tabular-nums tracking-tight ${large ? "text-2xl sm:text-3xl" : "text-lg"}`}>
            {formatPrice(deal.salePrice)}
            {large && (
              <span className="ml-2 text-base font-normal text-gray-500 line-through">{formatPrice(deal.originalPrice)}</span>
            )}
          </p>
        </div>
      </div>
      <span
        className={`absolute right-4 top-4 rounded-full bg-gray-950 font-bold tabular-nums text-white ${
          large ? "px-4 py-2 text-xl sm:text-2xl" : "px-2.5 py-1 text-sm"
        }`}
      >
        −{deal.discountPercent}%
      </span>
    </Link>
  );
}

export function HeroBanner({ totalDeals, storeCount, deals, newYear }: HeroBannerProps) {
  return (
    <section className="relative overflow-hidden border-b border-gray-200/70 bg-white text-gray-900 dark:border-gray-800 dark:bg-gray-950 dark:text-white">
      {newYear && <Snowfall />}
      <div className="relative mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] items-center gap-10 px-4 py-10 sm:py-14 lg:grid-cols-[1.15fr_1fr] lg:gap-14 lg:py-16">
        <div>
          {newYear && (
            <p className="mb-4 inline-flex rounded-full bg-red-600 px-4 py-1.5 font-semibold text-white">Srećna Nova {newYear}!</p>
          )}
          <h1 className="text-[min(12.5vw,6.5rem)] font-black uppercase leading-[0.88] tracking-[-0.035em] lg:text-[clamp(4.5rem,7.6vw,6.5rem)]">
            Sportski popusti <span className="whitespace-nowrap text-red-600 dark:text-red-500">od 50%</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-gray-600 dark:text-gray-400">
            {totalDeals.toLocaleString("sr-RS")} ponuda iz {storeCount} sportskih prodavnica u Srbiji, ažurirano svakog dana.
          </p>

          <form
            action="/ponude"
            method="get"
            role="search"
            className="mt-8 flex max-w-xl items-center gap-2 rounded-full bg-gray-100 p-2 ring-1 ring-gray-300 focus-within:ring-2 focus-within:ring-gray-900 dark:bg-gray-900 dark:ring-gray-800 dark:focus-within:ring-gray-400"
          >
            <Search className="ml-3 h-5 w-5 shrink-0 text-gray-600 dark:text-gray-400" aria-hidden />
            <input
              type="search"
              name="q"
              placeholder="Šta tražiš?"
              aria-label="Pretraži ponude"
              className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-lg text-gray-900 placeholder:text-gray-600 focus:outline-none dark:text-white dark:placeholder:text-gray-400"
            />
            <button
              type="submit"
              className="shrink-0 cursor-pointer rounded-full bg-gray-950 px-6 py-3 font-semibold text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
            >
              Traži
            </button>
          </form>
        </div>

        {deals.length === 3 && (
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {deals.map((deal, i) => (
              <HeroDeal key={deal.id} deal={deal} large={i === 0} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
