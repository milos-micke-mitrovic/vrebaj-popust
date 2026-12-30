import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Deal } from "@/types/deal";
import { getProxiedImageUrl } from "@/lib/utils";

export interface CategoryTile {
  slug: string;
  label: string;
  deal?: Deal;
}

/** Big category entry points, each showing a real discounted product. First and last tile are wide. */
export function CategoryTiles({ tiles }: { tiles: CategoryTile[] }) {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-12 sm:pt-16">
      <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl dark:text-white">Kupuj po kategoriji</h2>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {tiles.map(({ slug, label, deal }, i) => (
          <Link
            key={slug}
            href={`/ponude/${slug}`} prefetch={false}
            className={`group relative h-52 overflow-hidden rounded-3xl bg-gray-200/70 text-gray-900 sm:h-72 dark:bg-gray-200 ${
              i === 0 || i === tiles.length - 1 ? "col-span-2" : ""
            }`}
          >
            {deal && (
              <Image
                src={getProxiedImageUrl(deal.imageUrl)}
                alt=""
                fill
                sizes="(max-width: 1024px) 60vw, 480px"
                className={`object-contain px-5 pb-5 mix-blend-multiply transition-transform duration-500 group-hover:scale-105 ${
                  i === 0 || i === tiles.length - 1 ? "pt-5" : "pt-16 sm:pt-20"
                }`}
              />
            )}
            <span className="absolute left-5 top-4 text-2xl font-extrabold tracking-tight sm:text-3xl">{label}</span>
            <span className="absolute bottom-4 right-4 rounded-full bg-gray-950 p-2.5 text-white transition-colors group-hover:bg-red-600">
              <ArrowRight className="h-5 w-5" aria-hidden />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
