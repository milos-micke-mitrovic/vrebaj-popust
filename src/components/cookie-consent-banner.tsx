"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Cookie } from "lucide-react";
import { useCookieConsent } from "@/context/cookie-consent-context";

export function CookieConsentBanner() {
  const { consentStatus, acceptCookies, rejectCookies } = useCookieConsent();
  const [isVisible, setIsVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  // Show banner after a short delay for better UX
  useEffect(() => {
    if (consentStatus === "pending") {
      const timer = setTimeout(() => setIsVisible(true), 1000);
      return () => clearTimeout(timer);
    }
  }, [consentStatus]);

  const handleAccept = () => {
    setIsClosing(true);
    setTimeout(() => {
      acceptCookies();
      setIsVisible(false);
    }, 300);
  };

  const handleReject = () => {
    setIsClosing(true);
    setTimeout(() => {
      rejectCookies();
      setIsVisible(false);
    }, 300);
  };

  if (consentStatus !== "pending" || !isVisible) return null;

  // Compact corner card (not a full-width bar) so it doesn't cover the deals.
  return (
    <div
      className={`fixed inset-x-3 bottom-3 z-50 transition-all duration-300 sm:inset-x-auto sm:left-4 sm:bottom-4 sm:max-w-sm ${
        isClosing ? "translate-y-4 opacity-0" : "translate-y-0 opacity-100"
      }`}
    >
      <div className="rounded-2xl border border-gray-200 bg-white/95 p-4 shadow-2xl shadow-gray-900/10 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95">
        <div className="flex items-start gap-3">
          <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Koristimo kolačiće za analitiku da bismo poboljšali sajt.{" "}
            <Link href="/privatnost" className="font-medium text-gray-900 underline underline-offset-2 hover:text-red-600 dark:text-white">
              Saznaj više
            </Link>
          </p>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            onClick={handleReject}
            className="flex-1 cursor-pointer rounded-full border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            Odbij
          </button>
          <button
            onClick={handleAccept}
            className="flex-1 cursor-pointer rounded-full bg-gray-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
          >
            Prihvati
          </button>
        </div>
      </div>
    </div>
  );
}
