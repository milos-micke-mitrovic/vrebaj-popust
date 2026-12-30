"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { CATEGORY_PATH_NAMES } from "@/lib/display-constants";
import { PUSH_CATEGORIES, PUSH_DISCOUNTS, parsePushPrefs, prefLabels, prefsToUrl, sizeOptions, type PushGender, type PushPrefs } from "@/lib/push-match";

// Targeted deal alerts (web push): the visitor picks gender, categories and sizes, and
// gets one notification a night only about new deals that fit. The bell lives in the
// header; any page can open the dialog with `openDealAlerts()`.

const VAPID_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const OPEN_EVENT = "open-deal-alerts";
const STORAGE_KEY = "dealAlertPrefs";

export function openDealAlerts() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

type Support = "yes" | "ios-install" | "no";

function detectSupport(): Support {
  if (!VAPID_KEY) return "no";
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return "yes";
  // iOS only supports web push for sites added to the home screen.
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ? "ios-install" : "no";
}

// Browser capability never changes after load; read it without a setState-in-effect.
const noSubscribe = () => () => {};
const useSupport = () => useSyncExternalStore(noSubscribe, detectSupport, () => "no" as Support);

function urlBase64ToUint8Array(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

function loadSaved(): PushPrefs | null {
  try {
    return parsePushPrefs(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
  } catch {
    return null;
  }
}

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
      className="relative p-2 rounded-full transition-colors text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white cursor-pointer"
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
    <DealAlertsDialog support={support} onClose={() => setOpen(false)} onChange={() => window.dispatchEvent(new Event(CHANGE_EVENT))} />,
    document.body,
  );
}

const CATEGORY_GROUPS = [["obuca/", "Obuća"], ["odeca/", "Odeća"], ["oprema/", "Oprema"]] as const;

const EMPTY: PushPrefs = { gender: "muski", categories: ["obuca/patike"], sizes: {}, minDiscount: 50 };

/** `removable` chips show an × while selected, so it is clear a second click takes the choice back. */
function Chip({ on, onClick, removable, children }: { on: boolean; onClick: () => void; removable?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm transition-colors cursor-pointer ${
        on
          ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900"
          : "border-gray-300 text-gray-900 hover:border-gray-900 dark:border-gray-700 dark:text-gray-300"
      }`}
    >
      {children}
      {removable && on && <X className="-mr-1 h-3.5 w-3.5" aria-hidden="true" />}
    </button>
  );
}

function DealAlertsDialog({ support, onClose, onChange }: { support: Support; onClose: () => void; onChange: () => void }) {
  const [saved, setSaved] = useState<PushPrefs | null>(loadSaved);
  const [prefs, setPrefs] = useState<PushPrefs>(() => loadSaved() ?? EMPTY);
  const [editing, setEditing] = useState(!saved);
  const [status, setStatus] = useState<"idle" | "saving" | "done" | "error" | "denied" | "blocked">("idle");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const toggleCategory = (c: string) =>
    setPrefs((p) => {
      // Start from the size already picked for a similar item; most people wear the same one.
      const similar = p.categories.find((o) => o !== c && sizeOptions(o) === sizeOptions(c) && p.sizes[o]?.length);
      const removing = p.categories.includes(c);
      const sizes = { ...p.sizes, [c]: !removing && similar ? p.sizes[similar] : [] };
      return { ...p, categories: flip(p.categories, c), sizes };
    });

  const toggleSize = (c: string, size: string) =>
    setPrefs((p) => ({ ...p, sizes: { ...p.sizes, [c]: flip(p.sizes[c] ?? [], size) } }));

  const clean = parsePushPrefs(prefs);
  const missingSize = prefs.categories.find((c) => sizeOptions(c) && !prefs.sizes[c]?.length);

  async function save() {
    if (!clean) return;
    setStatus("saving");
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setStatus("denied");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_KEY!) }));
      const res = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON(), prefs: clean }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      setSaved(clean);
      setEditing(false);
      onChange();
      setStatus("done");
    } catch (err) {
      console.error("deal alerts subscribe failed:", err);
      // AbortError: the browser could not reach its push service (Brave turns it off by default).
      setStatus(err instanceof DOMException && err.name === "AbortError" ? "blocked" : "error");
    }
  }

  async function unsubscribe() {
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
    } catch (err) {
      console.error("deal alerts unsubscribe failed:", err);
    }
    localStorage.removeItem(STORAGE_KEY);
    setSaved(null);
    onChange();
    onClose();
  }

  const summary = editing ? null : saved;
  const section = "mt-6";
  const body = "flex-1 overflow-y-auto overscroll-contain px-5 py-6";
  const footer = "border-t border-gray-200 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-gray-800";
  const label = "mb-2.5 font-bold text-gray-900 dark:text-white";

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="deal-alerts-title">
      <div className="absolute inset-0 bg-black/40 animate-[fadeIn_0.15s_ease-out]" onClick={onClose} />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-xl animate-[slideInRight_0.2s_ease-out] dark:bg-gray-900">
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-3 dark:border-gray-800">
          <h2 id="deal-alerts-title" className="text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            {summary ? "Tvoja obaveštenja" : "Obavesti me o popustima"}
          </h2>
          <button onClick={onClose} className="rounded-full bg-gray-100 p-2 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 cursor-pointer" aria-label="Zatvori">
            <X className="h-5 w-5" />
          </button>
        </div>
        {summary ? (
          <>
            <div className={`${body} text-center`}>
              <Image src="/logos/vrebajpopust.png" alt="" width={96} height={96} className="mx-auto h-24 w-24" />
              <h3 className="mt-3 text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">
                {status === "done" ? "Sačuvano!" : "Vrebamo popuste za tebe"}
              </h3>
              <p className="mt-1 text-gray-600 dark:text-gray-400">Javićemo ti kad se pojave novi popusti za:</p>
              <ul className="mt-5 flex flex-wrap justify-center gap-2">
                {prefLabels(summary).map((l) => (
                  <li key={l} className="rounded-full bg-gray-200/80 px-3.5 py-1.5 text-sm font-semibold text-gray-900 dark:bg-gray-800 dark:text-white">
                    {l}
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-sm text-gray-600 dark:text-gray-400">Najviše jedno obaveštenje dnevno.</p>
              <button onClick={unsubscribe} className="mt-4 text-sm text-gray-600 underline underline-offset-4 hover:text-red-600 dark:text-gray-400 cursor-pointer">
                Isključi obaveštenja
              </button>
            </div>
            <div className={`${footer} flex gap-2 text-center`}>
              <Link
                href={prefsToUrl(summary)}
                onClick={onClose}
                className="flex-1 rounded-full bg-red-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-red-700"
              >
                Pogledaj ponude
              </Link>
              <button
                onClick={() => {
                  setStatus("idle");
                  setEditing(true);
                }}
                className="flex-1 rounded-full border border-gray-300 px-4 py-3 font-semibold text-gray-900 transition-colors hover:border-gray-900 dark:border-gray-700 dark:text-white dark:hover:border-gray-400 cursor-pointer"
              >
                Izmeni izbor
              </button>
            </div>
          </>
        ) : (
          <>
            <div className={body}>
              <p className="text-gray-600 dark:text-gray-400">
                Jednom dnevno, samo za nove ponude koje odgovaraju tvom izboru i tvojoj veličini.
              </p>

              {support === "ios-install" ? (
                <p className="mt-5 rounded-2xl bg-gray-100 dark:bg-gray-800 p-4 text-sm text-gray-700 dark:text-gray-300">
                  Na iPhone-u obaveštenja rade kada sajt dodaš na početni ekran: dodirni <strong>Podeli</strong> →{" "}
                  <strong>Dodaj na početni ekran</strong>, otvori VrebajPopust odatle i ponovo dodirni zvonce.
                </p>
              ) : (
                <>
                  <div className={section}>
                    <p className={label}>Za koga?</p>
                    <div className="flex flex-wrap gap-2">
                      {([["muski", "Muškarci"], ["zenski", "Žene"], ["deciji", "Deca"]] as [PushGender, string][]).map(([g, l]) => (
                        <Chip key={g} on={prefs.gender === g} onClick={() => setPrefs((p) => ({ ...p, gender: g }))}>{l}</Chip>
                      ))}
                    </div>
                  </div>
                  <div className={section}>
                    <div className="flex items-baseline justify-between">
                      <p className={label}>Šta te zanima?</p>
                      {prefs.categories.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setPrefs((p) => ({ ...p, categories: [], sizes: {} }))}
                          className="text-sm text-gray-600 underline underline-offset-4 hover:text-red-600 dark:text-gray-400 cursor-pointer"
                        >
                          Poništi sve
                        </button>
                      )}
                    </div>
                    {CATEGORY_GROUPS.map(([group, name]) => (
                      <div key={group} className="mt-3 first-of-type:mt-0">
                        <p className="mb-1.5 text-sm text-gray-600 dark:text-gray-400">{name}</p>
                        <div className="flex flex-wrap gap-2">
                          {PUSH_CATEGORIES.filter((c) => c.startsWith(group)).map((c) => (
                            <Chip key={c} removable on={prefs.categories.includes(c)} onClick={() => toggleCategory(c)}>{CATEGORY_PATH_NAMES[c]}</Chip>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  {prefs.categories.length > 0 && (
                    <div className={section}>
                      <p className={label}>Tvoj izbor</p>
                      <ul className="space-y-3">
                        {prefs.categories.map((c) => {
                          const options = sizeOptions(c);
                          const name = CATEGORY_PATH_NAMES[c];
                          const picked = prefs.sizes[c] ?? [];
                          return (
                            <li key={c} aria-label={name} className="rounded-2xl bg-gray-100 p-4 dark:bg-gray-800/60">
                              <div className="flex items-center justify-between gap-3">
                                <p className="font-bold text-gray-900 dark:text-white">
                                  {name}
                                  <span className={`ml-2 text-sm font-normal ${options && !picked.length ? "text-red-600 dark:text-red-400" : "text-gray-600 dark:text-gray-400"}`}>
                                    {!options ? "bez veličine" : picked.length ? picked.join(", ") : "izaberi veličinu"}
                                  </span>
                                </p>
                                <button
                                  type="button"
                                  onClick={() => toggleCategory(c)}
                                  aria-label={`Ukloni: ${name}`}
                                  className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 cursor-pointer"
                                >
                                  Ukloni <X className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                              {options && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {options.filter((s) => s !== "XXL").map((s) => (
                                    <Chip key={s} removable on={picked.includes(s)} onClick={() => toggleSize(c, s)}>{s}</Chip>
                                  ))}
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                  <div className={section}>
                    <p className={label}>Minimalni popust</p>
                    <div className="flex flex-wrap gap-2">
                      {PUSH_DISCOUNTS.map((d) => (
                        <Chip key={d} on={prefs.minDiscount === d} onClick={() => setPrefs((p) => ({ ...p, minDiscount: d }))}>{d}%+</Chip>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
            {support === "yes" && (
              <div className={footer}>
                {status === "denied" && (
                  <p className="mb-3 text-sm text-red-600 dark:text-red-400">Obaveštenja su blokirana u pregledaču. Dozvoli ih u podešavanjima sajta pa pokušaj ponovo.</p>
                )}
                {status === "blocked" && (
                  <p className="mb-3 text-sm text-red-600 dark:text-red-400">
                    {"brave" in navigator ? (
                      <>
                        Brave podrazumevano blokira obaveštenja. Otvori <strong>brave://settings/privacy</strong>, uključi „Use Google services for push
                        messaging“, ponovo pokreni Brave i pokušaj opet.
                      </>
                    ) : (
                      <>Tvoj pregledač ne može da uključi obaveštenja. Pokušaj u drugom pregledaču, na primer Chrome-u, ili nas prati na Telegramu.</>
                    )}
                  </p>
                )}
                {status === "error" && <p className="mb-3 text-sm text-red-600 dark:text-red-400">Nešto nije uspelo. Pokušaj ponovo.</p>}
                <button
                  onClick={save}
                  disabled={!clean || status === "saving"}
                  className="w-full rounded-full bg-red-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-red-700 disabled:bg-gray-200 disabled:text-gray-600 dark:disabled:bg-gray-800 dark:disabled:text-gray-400 disabled:cursor-not-allowed cursor-pointer"
                >
                  {status === "saving"
                    ? "Čuvanje..."
                    : prefs.categories.length === 0
                      ? "Izaberi bar jednu kategoriju"
                      : missingSize
                        ? `Izaberi veličinu: ${CATEGORY_PATH_NAMES[missingSize]}`
                        : saved
                          ? "Sačuvaj izmene"
                          : "Uključi obaveštenja"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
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
