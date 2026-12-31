"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Heart, Menu, Moon, Search, Sun, X } from "lucide-react";
import { useWishlistContext } from "@/context/wishlist-context";
import { SantaHat } from "@/components/holiday";
import { useTheme } from "@/context/theme-context";
import { DealAlertsBell, DealAlertsHost } from "@/components/deal-alerts";

const NAV_LINKS = [
  { href: "/ponude", label: "Sve ponude" },
  { href: "/ponude/muski", label: "Muškarci" },
  { href: "/ponude/zenski", label: "Žene" },
  { href: "/ponude/deciji", label: "Deca" },
  { href: "/ponude/patike", label: "Patike" },
];
const MOBILE_EXTRA_LINKS = [
  { href: "/ponude/kopacke", label: "Kopačke" },
  { href: "/ponude/jakne", label: "Jakne" },
  { href: "/o-nama", label: "O nama" },
];

const ICON_BUTTON =
  "relative cursor-pointer rounded-full p-[min(0.5rem,2vw)] text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white";
// Header sizes are capped in vw so the row fits 320px phones and enlarged browser text.
const ICON = "size-[min(1.5rem,6vw)] sm:size-5";

/**
 * Slides the header away while scrolling down and back on the first scroll up. The state lives on
 * <html> so sticky elements below the header can follow it through `--header-h` (globals.css).
 */
function useHideOnScroll() {
  useEffect(() => {
    const root = document.documentElement;
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 80) delete root.dataset.header;
      else if (Math.abs(y - last) < 8) return;
      else if (y > last) root.dataset.header = "hidden";
      else delete root.dataset.header;
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      delete root.dataset.header;
    };
  }, []);
}

// Plain GET form: works before hydration and lands on /ponude?q=…
function SearchForm({ className = "" }: { className?: string }) {
  return (
    <form
      action="/ponude"
      method="get"
      role="search"
      className={`flex items-center gap-2 rounded-full bg-gray-100 px-4 ring-1 ring-gray-200 transition focus-within:bg-white focus-within:ring-gray-500 dark:bg-gray-900 dark:ring-gray-800 dark:focus-within:bg-gray-900 dark:focus-within:ring-gray-700 ${className}`}
    >
      <Search className="h-4 w-4 shrink-0 text-gray-600 dark:text-gray-400" aria-hidden />
      <input
        type="search"
        name="q"
        placeholder="Pretraži ponude…"
        aria-label="Pretraži ponude"
        className="min-w-0 flex-1 bg-transparent py-2 text-base text-gray-900 placeholder:text-gray-600 dark:placeholder:text-gray-400 focus:outline-none sm:text-sm dark:text-white"
      />
    </form>
  );
}

export function Header() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { wishlistCount, isLoaded, openDrawer } = useWishlistContext();
  const { theme, toggleTheme } = useTheme();
  useHideOnScroll();

  // The home hero and the deals filters already have their own search box.
  const showSearch = pathname !== "/" && !pathname.startsWith("/ponude");

  return (
    <header
      className={`sticky top-0 z-50 transition-transform duration-300 has-focus-visible:translate-y-0 motion-reduce:transition-none ${
        mobileMenuOpen ? "" : "in-data-[header=hidden]:-translate-y-full"
      } border-b border-gray-200/70 bg-white/80 backdrop-blur-xl backdrop-saturate-150 dark:border-gray-800/80 dark:bg-gray-950/75`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-1 px-[min(1rem,3vw)] sm:gap-4 sm:px-4">
        <Link href="/" className="flex shrink-0 items-center gap-1.5">
          <span className="relative">
            <Image src="/logos/vrebajpopust.png" alt="" width={64} height={64} className="size-[min(2.75rem,11vw)]" priority />
            <SantaHat />
          </span>
          <span className="text-[min(1.25rem,5vw)] font-bold tracking-tight">
            <span className="text-gray-900 dark:text-white">Vrebaj</span>
            <span className="text-red-600 dark:text-red-500">Popust</span>
          </span>
        </Link>

        <nav aria-label="Glavna navigacija" className="ml-2 hidden items-center gap-0.5 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium transition-colors ${
                pathname === link.href
                  ? "bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white"
                  : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center sm:gap-1">
          {showSearch && <SearchForm className="mr-2 hidden w-56 lg:flex xl:w-72" />}
          <button
            onClick={toggleTheme}
            className={ICON_BUTTON}
            title={theme === "light" ? "Tamna tema" : "Svetla tema"}
            aria-label={theme === "light" ? "Tamna tema" : "Svetla tema"}
          >
            {theme === "light" ? <Moon className={ICON} /> : <Sun className={ICON} />}
          </button>
          <DealAlertsBell size={ICON} />
          <button onClick={() => openDrawer()} className={ICON_BUTTON} title="Omiljene ponude" aria-label="Omiljene ponude">
            <Heart className={ICON} />
            {isLoaded && wishlistCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                {wishlistCount > 9 ? "9+" : wishlistCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className={`${ICON_BUTTON} md:hidden`}
            aria-label="Meni"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className={ICON} /> : <Menu className={ICON} />}
          </button>
        </div>
      </div>

      <DealAlertsHost />

      {mobileMenuOpen && (
        // Sized from the header, not the viewport: the header's backdrop-filter makes it the containing block.
        <div className="absolute inset-x-0 top-full h-[calc(100dvh-65px)] md:hidden">
          <div className="absolute inset-0 animate-[fadeIn_0.15s_ease-out] bg-black/40" onClick={() => setMobileMenuOpen(false)} />
          <nav
            aria-label="Meni"
            className="relative animate-[slideDown_0.2s_ease-out] rounded-b-3xl bg-white p-4 shadow-xl dark:bg-gray-900"
          >
            <SearchForm className="mb-3 dark:!bg-gray-800" />
            <div className="grid grid-cols-2 gap-2">
              {[...NAV_LINKS, ...MOBILE_EXTRA_LINKS].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-2xl px-4 py-3.5 text-base font-medium transition-colors ${
                    pathname === link.href
                      ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                      : "bg-gray-50 text-gray-800 hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-200"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
