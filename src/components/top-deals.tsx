"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Deal, Store } from "@/types/deal";
import { formatPrice, formatProductName, getProxiedImageUrl } from "@/lib/utils";
import { WishlistButton } from "@/components/wishlist-button";
import { Tooltip } from "@/components/ui/tooltip";
import { STORES } from "@/lib/stores";
import { LowStockBadge } from "@/components/low-stock-badge";

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

function isNewDeal(createdAt: Date | string): boolean {
  const created = new Date(createdAt).getTime();
  const now = Date.now();
  return now - created < TWENTY_FOUR_HOURS;
}

interface TopDealsProps {
  deals: Deal[];
}

const STORE_INFO = Object.fromEntries(
  Object.entries(STORES).map(([id, s]) => [id, { name: s.cardName, logo: s.logo, fallbackColor: s.color }])
) as Record<Store, { name: string; logo: string; fallbackColor: string }>;

function TopDealCard({ deal }: { deal: Deal }) {
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const storeInfo = STORE_INFO[deal.store];

  const handleClick = () => sessionStorage.setItem("dealsReturnUrl", "/#top-deals");

  return (
    <Link
      href={`/ponuda/${deal.id}`} prefetch={false}
      className="w-[44vw] shrink-0 snap-start sm:w-auto"
      onClick={handleClick}
    >
      <Card className="group h-full !gap-0 overflow-hidden rounded-2xl border-gray-200/80 bg-white !py-0 shadow-none transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-gray-900/[0.06] dark:border-gray-800 dark:bg-gray-900">
        <div className="relative aspect-square overflow-hidden bg-gray-100">
          <Image
            src={!imgError ? getProxiedImageUrl(deal.imageUrl) : "/images/placeholder.png"}
            alt={deal.name}
            fill
            sizes="(max-width: 640px) 44vw, (max-width: 1024px) 33vw, 240px"
            className={`object-contain p-3 mix-blend-multiply transition-all duration-500 group-hover:scale-[1.04] ${imgLoaded ? "opacity-100" : "opacity-0"}`}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
          />
          <span className="absolute left-2.5 top-2.5 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold tabular-nums text-white shadow-sm">
            −{deal.discountPercent}%
          </span>
          <LowStockBadge deal={deal} className="absolute left-2.5 top-10" />
          <div className="absolute right-2.5 top-2.5">
            {!logoError ? (
              <Image
                src={storeInfo.logo}
                alt={storeInfo.name}
                width={60}
                height={20}
                className="h-6 w-auto rounded-md bg-white px-1 py-0.5 shadow-sm ring-1 ring-black/5"
                onError={() => setLogoError(true)}
              />
            ) : (
              <div className={`${storeInfo.fallbackColor} rounded-md px-2 py-1 text-[10px] font-bold text-white`}>
                {storeInfo.name}
              </div>
            )}
          </div>
          <div
            className="absolute right-2.5 bottom-2.5"
            onClick={(e) => e.preventDefault()}
          >
            <WishlistButton deal={deal} size="sm" />
          </div>
          {isNewDeal(deal.createdAt) && (
            <div className="absolute left-2.5 bottom-2.5">
              <Tooltip content="Dodato u poslednjih 24h">
                <span className="inline-flex cursor-help items-center gap-1 rounded-full bg-gray-900/85 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Novo
                </span>
              </Tooltip>
            </div>
          )}
        </div>
        <CardContent className="flex flex-1 flex-col p-3 sm:p-3.5">
          {deal.brand && (
            <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {deal.brand}
            </p>
          )}
          <h3 className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug text-gray-900 dark:text-gray-100">{formatProductName(deal.name)}</h3>
          <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2.5">
            <span className="text-lg font-bold tracking-tight text-red-600 dark:text-red-500">
              {formatPrice(deal.salePrice)}
            </span>
            <span className="text-xs text-gray-500 line-through dark:text-gray-400">
              {formatPrice(deal.originalPrice)}
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export function TopDeals({ deals }: TopDealsProps) {
  if (deals.length === 0) return null;

  return (
    <section id="top-deals" className="mx-auto w-full max-w-7xl scroll-mt-16 py-14 sm:px-4 sm:py-20">
      <div className="mb-6 flex items-end justify-between gap-4 px-4 sm:px-0">
        <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl dark:text-white">Najveći popusti danas</h2>
        <Link
          href="/ponude?sortBy=discount"
          className="inline-flex shrink-0 items-center text-sm font-semibold text-gray-900 hover:text-red-600 dark:text-white dark:hover:text-red-400"
        >
          Vidi sve
          <ChevronRight className="ml-0.5 h-4 w-4" />
        </Link>
      </div>

      {/* Swipeable row on phones, grid from tablets up */}
      <div className="flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-5">
        {deals.map((deal) => (
          <TopDealCard key={deal.id} deal={deal} />
        ))}
      </div>
    </section>
  );
}
