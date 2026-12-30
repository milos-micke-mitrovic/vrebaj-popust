"use client";

import Image from "next/image";
import Link from "next/link";
import { Store } from "@/types/deal";
import { STORE_INFO } from "@/lib/deals";
import { STORES } from "@/lib/stores";

// Store slugs for linking
const STORE_SLUGS = Object.fromEntries(
  Object.entries(STORES).map(([id, s]) => [id, s.slug])
) as Record<Store, string>;

interface StoresCarouselProps {
  stores: Store[];
}

export function StoresCarousel({ stores }: StoresCarouselProps) {
  return (
    <section className="border-y border-gray-200/70 bg-white py-12 dark:border-gray-800 dark:bg-gray-900/40">
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white">Pratimo {stores.length} prodavnica</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">Cene proveravamo svakog dana</p>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3 lg:grid-cols-9">
            {stores.map((store) => {
              const info = STORE_INFO[store];
              return (
                <Link
                  key={store}
                  href={`/ponude/${STORE_SLUGS[store]}`} prefetch={false}
                  title={info.name}
                  className="flex h-16 items-center justify-center rounded-2xl border border-gray-200 bg-white px-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md"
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
    </section>
  );
}
