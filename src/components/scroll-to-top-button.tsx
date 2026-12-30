"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";

export function ScrollToTopButton() {
  const [isVisible, setIsVisible] = useState(false);
  // Product pages have a buy bar at the bottom on phones — sit above it.
  const aboveBuyBar = usePathname().startsWith("/ponuda/");

  useEffect(() => {
    const toggleVisibility = () => {
      // Show button when scrolled down 400px
      setIsVisible(window.scrollY > 400);
    };

    window.addEventListener("scroll", toggleVisibility, { passive: true });
    return () => window.removeEventListener("scroll", toggleVisibility);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  if (!isVisible) return null;

  return (
    <button
      onClick={scrollToTop}
      className={`fixed right-4 z-40 cursor-pointer rounded-full border border-gray-200 bg-white p-3 text-gray-900 shadow-lg transition-colors hover:bg-gray-100 sm:right-6 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700 ${
        aboveBuyBar ? "bottom-24 md:bottom-6" : "bottom-6"
      }`}
      aria-label="Vrati se na vrh"
    >
      <svg
        className="w-5 h-5"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M5 10l7-7m0 0l7 7m-7-7v18"
        />
      </svg>
    </button>
  );
}
