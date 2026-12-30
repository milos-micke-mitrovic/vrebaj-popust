"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-950">
      <Header />

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-16 text-center">
        <Image src="/logos/vrebajpopust.png" alt="" width={160} height={160} className="mx-auto mb-6 h-40 w-40" />

        <h1 className="text-balance font-black uppercase leading-none tracking-[-0.03em] text-gray-900 dark:text-white text-4xl sm:text-5xl">
          Ups! Nešto nije u redu
        </h1>
        <p className="mt-4 text-gray-600 dark:text-gray-400">
          Došlo je do greške prilikom učitavanja stranice.
          Molimo pokušajte ponovo.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            onClick={reset}
            className="cursor-pointer rounded-full bg-red-600 px-6 py-3 font-semibold text-white hover:bg-red-700 transition-colors"
          >
            Pokušaj ponovo
          </button>
          <Link
            href="/"
            className="rounded-full border border-gray-300 dark:border-gray-700 px-6 py-3 font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            Početna stranica
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
