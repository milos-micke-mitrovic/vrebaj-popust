"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Deal, Store } from "@/types/deal";
import { formatPrice, getProxiedImageUrl } from "@/lib/utils";
import { WishlistButton } from "@/components/wishlist-button";
import { Tooltip } from "@/components/ui/tooltip";
import { useDragScroll } from "@/hooks/use-drag-scroll";

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

function isNewDeal(createdAt: Date | string): boolean {
  const created = new Date(createdAt).getTime();
  const now = Date.now();
  return now - created < TWENTY_FOUR_HOURS;
}

interface TopDealsCarouselProps {
  deals: Deal[];
}

const STORE_INFO: Record<Store, { name: string; logo: string; fallbackColor: string }> = {
  djaksport: { name: "Djak Sport", logo: "/logos/djaksport.png", fallbackColor: "bg-red-600" },
  sportvision: { name: "Sport Vision", logo: "/logos/sportvision.png", fallbackColor: "bg-orange-600" },
  nsport: { name: "N Sport", logo: "/logos/nsport.jpg", fallbackColor: "bg-green-600" },
  buzz: { name: "Buzz", logo: "/logos/buzz.png", fallbackColor: "bg-yellow-500" },
  intersport: { name: "Intersport", logo: "/logos/intersport.jpg", fallbackColor: "bg-blue-700" },
  trefsport: { name: "Tref Sport", logo: "/logos/trefsport.png", fallbackColor: "bg-teal-600" },
};

function CarouselCard({ deal, shouldPreventClick }: { deal: Deal; shouldPreventClick: () => boolean }) {
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const storeInfo = STORE_INFO[deal.store];

  const handleClick = (e: React.MouseEvent) => {
    if (shouldPreventClick()) {
      e.preventDefault();
      return;
    }
    sessionStorage.setItem("dealsReturnUrl", "/#top-deals");
  };

  return (
    <Link
      href={`/ponuda/${deal.id}`}
      className="flex-shrink-0 w-[180px] sm:w-[200px] md:w-[220px]"
      draggable={false}
      onClick={handleClick}
    >
      <Card className="group h-full !gap-0 overflow-hidden rounded-2xl border-gray-200/80 bg-white !py-0 shadow-none transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-gray-900/[0.06] dark:border-gray-800 dark:bg-gray-900">
        <div className="relative aspect-square overflow-hidden bg-gray-100">
          <Image
            src={!imgError ? getProxiedImageUrl(deal.imageUrl) : "/images/placeholder.png"}
            alt={deal.name}
            fill
            sizes="220px"
            className={`object-contain p-3 mix-blend-multiply transition-all duration-500 group-hover:scale-[1.04] ${imgLoaded ? "opacity-100" : "opacity-0"}`}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            draggable={false}
          />
          <span className="absolute left-2.5 top-2.5 rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold tabular-nums text-white shadow-sm">
            −{deal.discountPercent}%
          </span>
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
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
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
          <h3 className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug text-gray-900 dark:text-gray-100">{deal.name}</h3>
          <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2.5">
            <span className="text-lg font-bold tracking-tight text-red-600 dark:text-red-500">
              {formatPrice(deal.salePrice)}
            </span>
            <span className="text-xs text-gray-400 line-through dark:text-gray-500">
              {formatPrice(deal.originalPrice)}
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export function TopDealsCarousel({ deals }: TopDealsCarouselProps) {
  const { containerRef, shouldPreventClick } = useDragScroll({ speed: 0.7 });

  // Duplicate deals for infinite scroll
  const duplicatedDeals = [...deals, ...deals];

  if (deals.length === 0) return null;

  return (
    <section id="top-deals" className="py-12 sm:py-16 bg-gray-50 dark:bg-gray-950 overflow-hidden scroll-mt-16">
      <div className="mx-auto max-w-7xl px-4">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-red-600 dark:text-red-500">Danas</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
              Najveći popusti danas
            </h2>
          </div>
          <Link
            href="/ponude?sortBy=discount"
            className="inline-flex shrink-0 items-center text-sm font-semibold text-gray-900 hover:text-red-600 dark:text-white dark:hover:text-red-400"
          >
            Vidi sve
            <ChevronRight className="ml-0.5 h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Carousel container */}
      <div className="relative">
        {/* Gradient masks */}
        <div className="absolute left-0 top-0 bottom-0 w-8 sm:w-16 bg-gradient-to-r from-gray-50 dark:from-gray-950 to-transparent z-10 pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-8 sm:w-16 bg-gradient-to-l from-gray-50 dark:from-gray-950 to-transparent z-10 pointer-events-none" />

        {/* Scrolling track */}
        <div className="overflow-hidden">
          <div
            ref={containerRef}
            className="flex gap-4 w-max select-none"
          >
            {duplicatedDeals.map((deal, index) => (
              <CarouselCard key={`${deal.id}-${index}`} deal={deal} shouldPreventClick={shouldPreventClick} />
            ))}
          </div>
        </div>
      </div>

    </section>
  );
}
