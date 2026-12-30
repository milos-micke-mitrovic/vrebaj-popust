"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { X, Share2 } from "lucide-react";
import { Deal, Store } from "@/types/deal";
import { formatPrice, getProxiedImageUrl, formatProductName } from "@/lib/utils";
import { LowStockBadge } from "@/components/low-stock-badge";
import { WishlistButton } from "@/components/wishlist-button";
import { STORES } from "@/lib/stores";

const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

function isNewDeal(createdAt: Date | string): boolean {
  const created = new Date(createdAt).getTime();
  const now = Date.now();
  return now - created < TWENTY_FOUR_HOURS;
}

const STORE_INFO = Object.fromEntries(
  Object.entries(STORES).map(([id, s]) => [id, { name: s.cardName, logo: s.logo, url: s.url }])
) as Record<Store, { name: string; logo: string; url: string }>;

interface QuickViewModalProps {
  deal: Deal | null;
  onClose: () => void;
}

export function QuickViewModal({ deal, onClose }: QuickViewModalProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);
  const touchCurrentY = useRef(0);

  // Animated close
  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 200);
  };

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (deal) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [deal]);

  // Reset image loaded state when deal changes
  useEffect(() => {
    setImgLoaded(false);
  }, [deal?.id]);

  // Swipe down to close on mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchCurrentY.current = e.touches[0].clientY;
    const deltaY = touchCurrentY.current - touchStartY.current;

    // Only allow downward swipe when at top of modal
    if (modalRef.current && modalRef.current.scrollTop === 0 && deltaY > 0) {
      modalRef.current.style.transform = `translateY(${Math.min(deltaY, 150)}px)`;
      modalRef.current.style.opacity = `${1 - deltaY / 300}`;
    }
  };

  const handleTouchEnd = () => {
    const deltaY = touchCurrentY.current - touchStartY.current;

    if (modalRef.current) {
      if (deltaY > 100) {
        // Close if swiped down enough
        handleClose();
      } else {
        // Reset position
        modalRef.current.style.transform = "";
        modalRef.current.style.opacity = "";
      }
    }
    touchStartY.current = 0;
    touchCurrentY.current = 0;
  };

  // Share functionality
  const handleShare = async () => {
    const shareUrl = `https://www.vrebajpopust.rs/ponuda/${deal?.id}`;
    const shareTitle = `${deal?.name} - ${deal?.discountPercent}% popust`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          url: shareUrl,
        });
      } catch {
        // User cancelled or share failed
      }
    } else {
      // Fallback: copy to clipboard
      await navigator.clipboard.writeText(shareUrl);
      alert("Link kopiran!");
    }
  };

  if (!deal) return null;

  const storeInfo = STORE_INFO[deal.store];
  const savings = deal.originalPrice - deal.salePrice;

  const productUrl = `${deal.url}${deal.url.includes("?") ? "&" : "?"}utm_source=vrebajpopust&utm_medium=referral`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className={`absolute inset-0 bg-black/60 transition-opacity duration-200 ${isClosing ? "opacity-0" : "animate-[fadeIn_0.2s_ease-out]"}`}
        onClick={handleClose}
      />

      {/* Modal */}
      <div
        ref={modalRef}
        className={`relative w-full max-w-3xl max-h-[90dvh] overflow-y-auto bg-white dark:bg-gray-900 rounded-3xl shadow-2xl transition-all duration-200 ${isClosing ? "opacity-0 scale-95" : "animate-[scaleIn_0.2s_ease-out]"}`}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Swipe indicator for mobile */}
        <div className="md:hidden flex justify-center pt-2 pb-1">
          <div className="w-10 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
        </div>

        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute right-3 top-6 md:top-3 z-10 p-2 rounded-full bg-white/90 dark:bg-gray-800/90 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors cursor-pointer shadow-sm"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid md:grid-cols-2 gap-0">
          {/* Image */}
          <div className="relative aspect-[4/3] bg-gray-100 md:aspect-auto md:min-h-[28rem]">
            {/* Pulsing placeholder while loading */}
            {!imgLoaded && (
              <div className="absolute inset-0 animate-pulse bg-gray-200" />
            )}
            <Image
              src={getProxiedImageUrl(deal.imageUrl)}
              alt={deal.name}
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className={`object-contain p-6 mix-blend-multiply transition-opacity duration-300 ${imgLoaded ? "opacity-100" : "opacity-0"}`}
              onLoad={() => setImgLoaded(true)}
            />
            {/* Discount badge */}
            <div className="absolute left-4 top-4 rounded-full bg-gray-950 px-4 py-2 text-xl font-black tabular-nums tracking-tight text-white">
              −{deal.discountPercent}%
            </div>
            <LowStockBadge deal={deal} className="absolute left-4 top-16 text-xs" />
            {/* Store logo */}
            <div className="absolute bottom-4 right-4">
              <Image
                src={storeInfo.logo}
                alt={storeInfo.name}
                width={70}
                height={24}
                className="h-6 w-auto rounded bg-white/95 p-1 shadow-sm ring-1 ring-black/5"
              />
            </div>
            {/* Novo badge */}
            {isNewDeal(deal.createdAt) && (
              <div className="absolute bottom-4 left-4">
                <span className="inline-flex items-center gap-1 rounded-full bg-gray-900/85 px-2.5 py-1 text-xs font-semibold text-white">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Novo
                </span>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex flex-col p-5 sm:p-7">
            {/* Brand */}
            {deal.brand && (
              <p className="pr-10 font-bold text-red-600 dark:text-red-500">
                {deal.brand}
              </p>
            )}

            {/* Name */}
            <h2 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight text-gray-900 dark:text-white">
              {formatProductName(deal.name)}
            </h2>

            {/* Prices */}
            <div className="mt-4">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-4xl font-black tracking-tight tabular-nums text-gray-900 dark:text-white">
                  {formatPrice(deal.salePrice)}
                </span>
                <span className="text-lg text-gray-500 dark:text-gray-400 line-through">
                  {formatPrice(deal.originalPrice)}
                </span>
              </div>
              <p className="mt-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                Uštedi {formatPrice(savings)}
              </p>
            </div>

            {/* Sizes */}
            {deal.sizes && deal.sizes.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 font-bold text-gray-900 dark:text-white">
                  Dostupne veličine
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {deal.sizes.slice(0, 12).map((size) => (
                    <span
                      key={size}
                      className="inline-flex items-center justify-center h-9 min-w-10 rounded-xl border border-gray-300 px-2 text-sm font-semibold text-gray-900 dark:border-gray-700 dark:text-gray-100 bg-white dark:bg-gray-800"
                    >
                      {size}
                    </span>
                  ))}
                  {deal.sizes.length > 12 && (
                    <span className="text-xs text-gray-500 dark:text-gray-400 self-center ml-1">
                      +{deal.sizes.length - 12}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="mt-auto pt-5 space-y-3">
              <a
                href={productUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-red-600 px-4 py-3.5 font-bold hover:bg-red-700 text-white transition-colors cursor-pointer"
              >
                Kupi na {storeInfo.name}
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>

              <div className="flex gap-2">
                <Link
                  href={`/ponuda/${deal.id}`} prefetch={false}
                  className="flex-1 flex items-center justify-center rounded-full border border-gray-300 dark:border-gray-700 px-4 py-2.5 text-sm font-semibold text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                  onClick={handleClose}
                >
                  Pogledaj detalje
                </Link>
                <button
                  onClick={handleShare}
                  className="p-2.5 rounded-full border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                  title="Podeli"
                >
                  <Share2 className="w-5 h-5" />
                </button>
                <div className="flex items-center">
                  <WishlistButton deal={deal} size="md" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
