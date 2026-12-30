import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/header";

export const metadata: Metadata = {
  title: "Stranica nije pronađena",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-950">
      <Header />

      <main className="flex flex-1 flex-col items-center justify-center px-4 text-center">
        <Image src="/logos/vrebajpopust.png" alt="" width={160} height={160} className="mb-6 h-40 w-40" />
        <h1 className="text-balance font-black uppercase leading-[0.92] tracking-[-0.03em] text-gray-900 dark:text-white text-4xl sm:text-6xl">
          Stranica nije pronađena
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Stranica koju tražite ne postoji ili je uklonjena.
        </p>
        <div className="mt-8 flex gap-4">
          <Link
            href="/"
            className="rounded-full bg-red-600 px-6 py-3 font-semibold text-white hover:bg-red-700 transition-colors"
          >
            Početna
          </Link>
          <Link
            href="/ponude"
            className="rounded-full border border-gray-300 dark:border-gray-700 px-6 py-3 font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            Sve ponude
          </Link>
        </div>
      </main>
    </div>
  );
}
