"use client";

import { useEffect } from "react";

// Removes leftovers of an old caching service worker (it served stale pages). The
// push-only /sw.js used for deal alerts is kept.
export function ServiceWorkerCleanup() {
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          const script = (registration.active ?? registration.waiting ?? registration.installing)?.scriptURL ?? "";
          if (!script.endsWith("/sw.js")) registration.unregister();
        }
      });
      // Clear all caches
      if ("caches" in window) {
        caches.keys().then((names) => {
          for (const name of names) {
            caches.delete(name);
          }
        });
      }
    }
  }, []);

  return null;
}
