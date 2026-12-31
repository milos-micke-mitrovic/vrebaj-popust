"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { isIOS } from "./deal-alerts-help";
import { DealAlertsDrawer, VAPID_KEY, loadSaved, type Support } from "./deal-alerts-drawer";

// Targeted deal alerts (web push): the visitor keeps a list of items (person, article,
// sizes, discount) and gets one notification a night only about new deals that fit. The bell lives in the
// header; any page can open the dialog with `openDealAlerts()`.

const OPEN_EVENT = "open-deal-alerts";

export function openDealAlerts() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

function detectSupport(): Support {
  if (!VAPID_KEY) return "no";
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return "yes";
  // iOS only supports web push for sites added to the home screen.
  return isIOS() ? "ios-install" : "no";
}

// Browser capability never changes after load; read it without a setState-in-effect.
const noSubscribe = () => () => {};
const useSupport = () => useSyncExternalStore(noSubscribe, detectSupport, () => "no" as Support);

function BellIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
    </svg>
  );
}

const CHANGE_EVENT = "deal-alerts-changed";

/** Header bell (rendered twice: desktop + mobile nav). Opens the single host dialog. */
export function DealAlertsBell({ size = "w-5 h-5" }: { size?: string }) {
  const support = useSupport();
  const [active, setActive] = useState(() => typeof window !== "undefined" && !!loadSaved());

  useEffect(() => {
    const onChange = () => setActive(!!loadSaved());
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CHANGE_EVENT, onChange);
  }, []);

  if (support === "no") return null;
  return (
    <button
      onClick={openDealAlerts}
      className="relative p-[min(0.5rem,2vw)] rounded-full transition-colors text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white cursor-pointer"
      title="Obaveštenja o popustima"
      aria-label="Obaveštenja o popustima"
    >
      <BellIcon className={size} />
      {active && <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-red-500" />}
    </button>
  );
}

/** Mount once per page (in the header): owns the dialog that bells and banners open. */
export function DealAlertsHost() {
  const support = useSupport();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  if (!open || support === "no") return null;
  // Portal: the sticky header is its own stacking context, so the cookie banner would cover the dialog.
  return createPortal(
    <DealAlertsDrawer support={support} onClose={() => setOpen(false)} onChange={() => window.dispatchEvent(new Event(CHANGE_EVENT))} />,
    document.body,
  );
}

/** Inline banner for listing/home pages that opens the dialog. */
export function DealAlertsCTA() {
  const support = useSupport();
  if (support === "no") return null;
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-4">
      <button
        onClick={openDealAlerts}
        className="group flex w-full flex-col sm:flex-row items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 text-left transition-colors hover:border-gray-300 dark:border-gray-800 dark:bg-gray-900 dark:hover:border-gray-700 cursor-pointer"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-500 text-white">
          <BellIcon className="h-6 w-6" />
        </span>
        <span className="flex-1 text-center sm:text-left">
          <span className="block font-bold text-gray-900 dark:text-white">Popusti u tvojoj veličini, čim se pojave</span>
          <span className="mt-0.5 block text-sm text-gray-600 dark:text-gray-400">
            Izaberi šta nosiš i koji broj — javljamo samo za nove ponude koje ti odgovaraju.
          </span>
        </span>
        <span className="shrink-0 rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white group-hover:bg-red-700">
          Uključi obaveštenja
        </span>
      </button>
    </section>
  );
}
