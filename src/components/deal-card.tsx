"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Deal, Store } from "@/types/deal";
import { formatPrice, getProxiedImageUrl, formatProductName } from "@/lib/utils";
import { WishlistButton } from "@/components/wishlist-button";
import { Tooltip } from "@/components/ui/tooltip";
import { useQuickView } from "@/context/quick-view-context";
import { useRecentlyViewedContext } from "@/context/recently-viewed-context";
import { Eye } from "lucide-react";

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

function isNewDeal(createdAt: Date | string): boolean {
  const created = new Date(createdAt).getTime();
  const now = Date.now();
  return now - created < TWENTY_FOUR_HOURS;
}

interface DealCardProps {
  deal: Deal;
}

const STORE_INFO: Record<Store, { name: string; logo: string; fallbackColor: string }> = {
  djaksport: { name: "Djak Sport", logo: "/logos/djaksport.png", fallbackColor: "bg-red-600" },
  sportvision: { name: "Sport Vision", logo: "/logos/sportvision.png", fallbackColor: "bg-orange-600" },
  nsport: { name: "N Sport", logo: "/logos/nsport.jpg", fallbackColor: "bg-green-600" },
  buzz: { name: "Buzz", logo: "/logos/buzz.png", fallbackColor: "bg-yellow-500" },
  intersport: { name: "Intersport", logo: "/logos/intersport.jpg", fallbackColor: "bg-blue-700" },
  trefsport: { name: "Tref Sport", logo: "/logos/trefsport.png", fallbackColor: "bg-teal-600" },
};

export function DealCardSkeleton() {
  return (
    <Card className="h-full !gap-0 overflow-hidden rounded-2xl border-gray-200/80 !py-0 shadow-none dark:border-gray-800 dark:bg-gray-900">
      <div className="relative aspect-square overflow-hidden bg-gray-100 dark:bg-gray-800 animate-pulse">
        {/* Discount badge skeleton */}
        <div className="absolute left-2 top-2 h-5 w-12 rounded-full bg-gray-300 dark:bg-gray-600" />
        {/* Store logo skeleton */}
        <div className="absolute right-2 top-2 h-5 w-14 rounded bg-gray-300 dark:bg-gray-600" />
      </div>
      <CardContent className="p-3 space-y-2">
        {/* Brand skeleton */}
        <div className="h-3 w-16 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
        {/* Name skeleton - 2 lines */}
        <div className="space-y-1">
          <div className="h-4 w-full rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
          <div className="h-4 w-3/4 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
        </div>
        {/* Price skeleton */}
        <div className="flex items-baseline gap-2 pt-1">
          <div className="h-5 w-20 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
          <div className="h-4 w-16 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
        </div>
        {/* Savings skeleton */}
        <div className="h-3 w-24 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
      </CardContent>
    </Card>
  );
}

export function DealCard({ deal }: DealCardProps) {
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const storeInfo = STORE_INFO[deal.store];
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { openQuickView } = useQuickView();
  const { addToRecentlyViewed } = useRecentlyViewedContext();

  // Save current URL with filters and scroll position when clicking a product
  // Only save when on /ponude pages, not on product detail pages
  const handleClick = () => {
    if (pathname.startsWith("/ponude")) {
      const currentUrl = searchParams.toString()
        ? `${pathname}?${searchParams.toString()}`
        : pathname;
      sessionStorage.setItem("dealsReturnUrl", currentUrl);
      sessionStorage.setItem("dealsScrollPosition", String(window.scrollY));
      sessionStorage.setItem("dealsClickedProductId", deal.id);
    }
  };

  return (
    <Link href={`/ponuda/${deal.id}`} onClick={handleClick} scroll={true}>
      <Card className="group h-full !gap-0 overflow-hidden rounded-2xl border-gray-200/80 bg-white !py-0 shadow-none transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-gray-900/[0.06] dark:border-gray-800 dark:bg-gray-900 dark:hover:border-gray-700">
        {/* Light image well in both themes: store photos are shot on white, and
            multiply blends that white into the well so every card looks uniform. */}
        <div className="relative aspect-square overflow-hidden bg-gray-100">
          {!imgLoaded && !imgError && <div className="absolute inset-0 animate-pulse bg-gray-200" />}
          <Image
            src={!imgError ? getProxiedImageUrl(deal.imageUrl) : "/images/placeholder.png"}
            alt={deal.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className={`object-contain p-3 mix-blend-multiply transition-all duration-500 group-hover:scale-[1.04] ${imgLoaded ? "opacity-100" : "opacity-0"}`}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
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
              <div className={`${storeInfo.fallbackColor} rounded-md px-2 py-1 text-[10px] font-bold text-white shadow-sm`}>
                {storeInfo.name}
              </div>
            )}
          </div>
          {/* Quick view + wishlist - appear on hover (desktop) */}
          <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5 opacity-100 transition-opacity duration-200 sm:opacity-0 sm:group-hover:opacity-100">
            <Tooltip content="Brzi pregled">
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  addToRecentlyViewed(deal);
                  openQuickView(deal);
                }}
                className="cursor-pointer rounded-full bg-white p-1.5 shadow-md ring-1 ring-black/5 transition-all hover:scale-105"
              >
                <Eye className="h-5 w-5 text-gray-700" />
              </button>
            </Tooltip>
            <WishlistButton deal={deal} size="sm" />
          </div>
          {isNewDeal(deal.createdAt) && (
            <span className="absolute left-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-gray-900/85 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Novo
            </span>
          )}
        </div>
        <CardContent className="flex flex-1 flex-col p-3 sm:p-3.5">
          {deal.brand && (
            <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {deal.brand}
            </p>
          )}
          <h3 className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug text-gray-900 dark:text-gray-100">
            {formatProductName(deal.name)}
          </h3>
          <div className="mt-auto pt-2.5">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-base font-bold tracking-tight text-red-600 sm:text-lg dark:text-red-500">
                {formatPrice(deal.salePrice)}
              </span>
              <span className="text-xs text-gray-400 line-through dark:text-gray-500">
                {formatPrice(deal.originalPrice)}
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Uštedi {formatPrice(deal.originalPrice - deal.salePrice)}
            </p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
