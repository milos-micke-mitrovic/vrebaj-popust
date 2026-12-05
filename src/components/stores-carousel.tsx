"use client";

import Image from "next/image";
import Link from "next/link";
import { Store } from "@/types/deal";
import { STORE_INFO } from "@/lib/deals";

// Store slugs for linking
const STORE_SLUGS: Record<Store, string> = {
  djaksport: "djak-sport",
  sportvision: "sport-vision",
  nsport: "n-sport",
  buzz: "buzz",
  intersport: "intersport",
  trefsport: "tref-sport",
};

interface StoresCarouselProps {
  stores: Store[];
}

export function StoresCarousel({ stores }: StoresCarouselProps) {
  return (
    <section className="border-y border-gray-200/70 bg-white py-12 dark:border-gray-800 dark:bg-gray-900/40">
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex flex-col items-center gap-6 lg:flex-row lg:justify-between">
          <div className="text-center lg:text-left">
            <h2 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white">
              Pratimo {stores.length} prodavnica
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Cene proveravamo svakog dana</p>
          </div>
          <div className="grid w-full grid-cols-3 gap-3 sm:grid-cols-6 lg:w-auto">
            {stores.map((store) => {
              const info = STORE_INFO[store];
              return (
                <Link
                  key={store}
                  href={`/ponude/${STORE_SLUGS[store]}`}
                  title={info.name}
                  className="flex h-16 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md lg:w-32"
                >
                  <Image
                    src={info.logo}
                    alt={info.name}
                    width={100}
                    height={40}
                    className="max-h-8 w-auto object-contain"
                    draggable={false}
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
