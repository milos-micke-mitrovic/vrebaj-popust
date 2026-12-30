"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Check, Eye, Info, Pencil, Plus, Trash2, X } from "lucide-react";
import Image from "next/image";
import { ConfirmDialog } from "./confirm-dialog";
import { DealAlertsHelp } from "./deal-alerts-help";
import { fetchRetry } from "@/lib/fetch-retry";
import { CATEGORY_PATH_NAMES } from "@/lib/display-constants";
import {
  PUSH_CATEGORIES,
  PUSH_DISCOUNTS,
  itemsToUrl,
  parsePushPrefs,
  sizeOptions,
  type PushGender,
  type PushItem,
} from "@/lib/push-match";

export const VAPID_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const STORAGE_KEY = "dealAlertPrefs";

export type Support = "yes" | "ios-install" | "no";

export function loadSaved(): PushItem[] | null {
  try {
    return parsePushPrefs(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"))?.items ?? null;
  } catch {
    return null;
  }
}

function urlBase64ToUint8Array(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

const GENDERS: [PushGender, string][] = [["muski", "Muškarci"], ["zenski", "Žene"], ["deciji", "Deca"]];
const GENDER_LABEL = Object.fromEntries(GENDERS);
const CATEGORY_GROUPS = [["obuca/", "Obuća"], ["odeca/", "Odeća"], ["oprema/", "Oprema"]] as const;
const NEW_ITEM: PushItem = { gender: "muski", category: "", brands: [], sizes: [], minDiscount: 50 };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const BODY = "flex-1 overflow-y-auto overscroll-contain px-5 py-6";
const FOOTER = "border-t border-gray-200 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-gray-800";
const LABEL = "mb-2.5 font-bold text-gray-900 dark:text-white";
const PRIMARY =
  "w-full rounded-full bg-red-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-red-700 disabled:bg-gray-200 disabled:text-gray-600 dark:disabled:bg-gray-800 dark:disabled:text-gray-400 disabled:cursor-not-allowed cursor-pointer";
const ICON_BUTTON =
  "rounded-full p-2.5 text-gray-700 transition-colors hover:bg-gray-200 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white cursor-pointer";

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-3.5 py-2 text-sm transition-colors cursor-pointer ${
        on
          ? "border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900"
          : "border-gray-300 text-gray-900 hover:border-gray-900 dark:border-gray-700 dark:text-gray-300 dark:hover:border-gray-400"
      }`}
    >
      {children}
    </button>
  );
}

/** One row of the list: what is followed, plus show / edit / remove. */
function ItemCard({ item, onEdit, onRemove }: { item: PushItem; onEdit: () => void; onRemove: () => void }) {
  const name = CATEGORY_PATH_NAMES[item.category];
  const badges = [GENDER_LABEL[item.gender], ...item.brands, ...item.sizes, `${item.minDiscount}%+`];
  return (
    <li aria-label={name} className="flex items-center gap-2 rounded-2xl bg-gray-100 py-3 pl-4 pr-2 dark:bg-gray-800/60">
      <div className="min-w-0 flex-1">
        <p className="font-bold text-gray-900 dark:text-white">{name}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <span key={b} className="rounded-full bg-white px-2.5 py-0.5 text-sm font-medium text-gray-900 dark:bg-gray-700 dark:text-white">
              {b}
            </span>
          ))}
        </div>
      </div>
      <div className="flex shrink-0">
        {/* New tab, so unsaved changes in the list are not lost. */}
        <a href={itemsToUrl([item])} target="_blank" className={ICON_BUTTON} title="Pogledaj ponude" aria-label={`Pogledaj ponude: ${name}`}>
          <Eye className="h-5 w-5" />
        </a>
        <button type="button" onClick={onEdit} className={ICON_BUTTON} title="Izmeni" aria-label={`Izmeni: ${name}`}>
          <Pencil className="h-5 w-5" />
        </button>
        <button type="button" onClick={onRemove} className={`${ICON_BUTTON} hover:text-red-600 dark:hover:text-red-400`} title="Ukloni" aria-label={`Ukloni: ${name}`}>
          <Trash2 className="h-5 w-5" />
        </button>
      </div>
    </li>
  );
}

let brandNames: Promise<string[]> | null = null;
/** All brands on the site, the ones with most deals first. */
function loadBrands() {
  brandNames ??= fetchRetry("/api/deals?limit=1")
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
    .then((data: { filters: { brands: { name: string }[] } }) => data.filters.brands.map((b) => b.name))
    .catch(() => {
      brandNames = null; // try again next time
      return [];
    });
  return brandNames;
}

function BrandPicker({ picked, onChange }: { picked: string[]; onChange: (brands: string[]) => void }) {
  const [brands, setBrands] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  useEffect(() => {
    let active = true;
    loadBrands().then((list) => active && setBrands(list));
    return () => {
      active = false;
    };
  }, []);

  const query = search.trim().toLowerCase();
  const found = brands.filter((b) => !picked.includes(b) && b.toLowerCase().includes(query)).slice(0, 10);
  return (
    <div>
      <p className={LABEL}>
        Brend <span className="text-sm font-normal text-gray-600 dark:text-gray-400">(ako ti je važan)</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Chip on={picked.length === 0} onClick={() => onChange([])}>Svi brendovi</Chip>
        {picked.map((b) => (
          <Chip key={b} on onClick={() => onChange(picked.filter((x) => x !== b))}>{b}</Chip>
        ))}
        {found.map((b) => (
          <Chip
            key={b}
            on={false}
            onClick={() => {
              onChange([...picked, b]);
              setSearch("");
            }}
          >
            {b}
          </Chip>
        ))}
      </div>
      {query && found.length === 0 && <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Nema brenda sa tim imenom.</p>}
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Pronađi drugi brend"
        aria-label="Pronađi drugi brend"
        className="mt-3 h-11 w-full rounded-xl border border-gray-300 bg-white px-4 text-base text-gray-900 placeholder:text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:placeholder:text-gray-400"
      />
    </div>
  );
}

function ItemForm({ item, onChange }: { item: PushItem; onChange: (item: PushItem) => void }) {
  const options = sizeOptions(item.category);
  return (
    <div className={`${BODY} space-y-6`}>
      <div>
        <p className={LABEL}>Za koga?</p>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map(([g, name]) => (
            <Chip key={g} on={item.gender === g} onClick={() => onChange({ ...item, gender: g })}>{name}</Chip>
          ))}
        </div>
      </div>
      <div>
        <p className={LABEL}>Šta tražiš?</p>
        <div className="space-y-3">
          {CATEGORY_GROUPS.map(([group, name]) => (
            <div key={group}>
              <p className="mb-1.5 text-sm text-gray-600 dark:text-gray-400">{name}</p>
              <div className="flex flex-wrap gap-2">
                {PUSH_CATEGORIES.filter((c) => c.startsWith(group)).map((c) => (
                  <Chip
                    key={c}
                    on={item.category === c}
                    onClick={() => onChange({ ...item, category: c, sizes: sizeOptions(c) === options ? item.sizes : [] })}
                  >
                    {CATEGORY_PATH_NAMES[c]}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {options && (
        <div>
          <p className={LABEL}>
            {item.category.startsWith("obuca/") ? "Broj" : "Veličina"}{" "}
            <span className="text-sm font-normal text-gray-600 dark:text-gray-400">(možeš više)</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {options.filter((s) => s !== "XXL").map((s) => (
              <Chip
                key={s}
                on={item.sizes.includes(s)}
                onClick={() => onChange({ ...item, sizes: options.filter((o) => (o === s) !== item.sizes.includes(o)) })}
              >
                {s}
              </Chip>
            ))}
          </div>
        </div>
      )}
      {item.category && <BrandPicker picked={item.brands} onChange={(brands) => onChange({ ...item, brands })} />}
      <div>
        <p className={LABEL}>Minimalni popust</p>
        <div className="flex flex-wrap gap-2">
          {PUSH_DISCOUNTS.map((d) => (
            <Chip key={d} on={item.minDiscount === d} onClick={() => onChange({ ...item, minDiscount: d })}>{d}%+</Chip>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The subscriber's list. Everything is a draft until it is saved at the bottom. */
export function DealAlertsDrawer({ support, onClose, onChange }: { support: Support; onClose: () => void; onChange: () => void }) {
  const [saved, setSaved] = useState<PushItem[]>(() => loadSaved() ?? []);
  const [items, setItems] = useState<PushItem[]>(saved);
  // The add/edit screen; index null = new item. A first-time visitor starts there, not on an empty list.
  const [form, setForm] = useState<{ index: number | null; start: PushItem; item: PushItem } | null>(() =>
    saved.length === 0 && support === "yes" ? { index: null, start: NEW_ITEM, item: NEW_ITEM } : null,
  );
  const [help, setHelp] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "done" | "error" | "denied" | "blocked">("idle");

  const dirty = !same(items, saved);

  const requestClose = () => {
    if (dirty || (form && !same(form.item, form.start))) setConfirmClose(true);
    else onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !confirmClose) requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const openForm = (index: number | null) => {
    const last = items.at(-1);
    // A new item keeps the person and discount of the previous one.
    const start = index !== null ? items[index] : last ? { ...NEW_ITEM, gender: last.gender, minDiscount: last.minDiscount } : NEW_ITEM;
    setForm({ index, start, item: start });
  };

  const applyForm = () => {
    if (!form) return;
    setItems(form.index === null ? [...items, form.item] : items.map((it, i) => (i === form.index ? form.item : it)));
    setForm(null);
    setStatus("idle");
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
    setStatus("idle");
  };

  async function save() {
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
        body: JSON.stringify({ subscription: sub.toJSON(), prefs: { items } }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ items }));
      setSaved(items);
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
    onChange();
    onClose();
  }

  const missing = !form
    ? null
    : !form.item.category
      ? "Izaberi šta tražiš"
      : sizeOptions(form.item.category) && form.item.sizes.length === 0
        ? form.item.category.startsWith("obuca/") ? "Izaberi broj" : "Izaberi veličinu"
        : null;

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="deal-alerts-title">
      <div className="absolute inset-0 bg-black/40 animate-[fadeIn_0.15s_ease-out]" onClick={requestClose} />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-xl animate-[slideInRight_0.2s_ease-out] dark:bg-gray-900">
        <div className="flex items-center gap-2 border-b border-gray-200 px-5 py-3 dark:border-gray-800">
          {(help || (form && items.length > 0)) && (
            <button type="button" onClick={() => (help ? setHelp(false) : setForm(null))} className={`${ICON_BUTTON} -ml-2.5`} aria-label="Nazad">
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <h2 id="deal-alerts-title" className="flex-1 text-xl font-extrabold sm:text-2xl tracking-tight text-gray-900 dark:text-white">
            {help ? "Kako da uključim?" : form && items.length > 0 ? (form.index === null ? "Dodaj artikal" : "Izmeni artikal") : "Obavesti me o popustima"}
          </h2>
          {!help && support === "yes" && (
            <button type="button" onClick={() => setHelp(true)} className={ICON_BUTTON} title="Kako da uključim obaveštenja?" aria-label="Kako da uključim obaveštenja?">
              <Info className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            onClick={requestClose}
            className="rounded-full bg-gray-100 p-2 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 cursor-pointer"
            aria-label="Zatvori"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {support === "ios-install" ? (
          <div className={BODY}>
            <p className="mb-4 text-gray-600 dark:text-gray-400">Pre nego što napraviš listu, dodaj VrebajPopust na početni ekran.</p>
            <DealAlertsHelp />
          </div>
        ) : help ? (
          <div className={BODY}>
            <DealAlertsHelp />
          </div>
        ) : form ? (
          <>
            <ItemForm item={form.item} onChange={(item) => setForm({ ...form, item })} />
            <div className={FOOTER}>
              <button type="button" onClick={applyForm} disabled={!!missing} className={PRIMARY}>
                {missing ?? (form.index === null ? "Dodaj na listu" : "Primeni izmenu")}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className={BODY}>
              {items.length === 0 ? (
                <div className="mb-6 text-center">
                  <Image src="/logos/vrebajpopust.png" alt="" width={96} height={96} className="mx-auto h-24 w-24" />
                  <p className="mt-3 text-lg font-bold text-gray-900 dark:text-white">Lista je prazna</p>
                  <p className="mt-1 text-gray-600 dark:text-gray-400">Dodaj šta tražiš, a mi ćemo vrebati popuste.</p>
                </div>
              ) : (
                <>
                  <p className="mb-4 text-gray-600 dark:text-gray-400">Javljamo najviše jednom dnevno, samo za nove popuste sa tvoje liste.</p>
                  <ul className="mb-3 space-y-3">
                    {items.map((item, i) => (
                      <ItemCard key={`${i}-${JSON.stringify(item)}`} item={item} onEdit={() => openForm(i)} onRemove={() => removeItem(i)} />
                    ))}
                  </ul>
                </>
              )}
              <button
                type="button"
                onClick={() => openForm(null)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-gray-300 py-4 font-semibold text-gray-900 transition-colors hover:border-gray-900 dark:border-gray-700 dark:text-white dark:hover:border-gray-400 cursor-pointer"
              >
                <Plus className="h-5 w-5" /> Dodaj artikal
              </button>
            </div>
            {dirty ? (
              <div className={FOOTER}>
                {status === "denied" || status === "blocked" || status === "error" ? (
                  <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">
                    {status === "denied" ? (
                      <>
                        Obaveštenja su blokirana u pregledaču.{" "}
                        <button type="button" onClick={() => setHelp(true)} className="font-semibold underline underline-offset-4 cursor-pointer">
                          Pogledaj kako da ih dozvoliš
                        </button>
                      </>
                    ) : status === "error" ? (
                      "Nešto nije uspelo. Pokušaj ponovo."
                    ) : "brave" in navigator ? (
                      <>
                        Brave podrazumevano blokira obaveštenja. Otvori <strong>brave://settings/privacy</strong>, uključi „Use Google services for push
                        messaging“, ponovo pokreni Brave i pokušaj opet.
                      </>
                    ) : (
                      "Tvoj pregledač ne može da uključi obaveštenja. Pokušaj u drugom pregledaču, na primer Chrome-u, ili nas prati na Telegramu."
                    )}
                  </p>
                ) : (
                  <p className="mb-3 text-center text-sm text-gray-600 dark:text-gray-400">
                    {saved.length > 0 ? "Izmene još nisu sačuvane." : "Pregledač će te pitati za dozvolu: izaberi „Dozvoli“ (Allow)."}
                  </p>
                )}
                <button type="button" onClick={items.length > 0 ? save : unsubscribe} disabled={status === "saving"} className={PRIMARY}>
                  {status === "saving"
                    ? "Čuvanje..."
                    : items.length === 0
                      ? "Isključi obaveštenja"
                      : saved.length > 0
                        ? "Sačuvaj izmene"
                        : "Uključi obaveštenja"}
                </button>
              </div>
            ) : (
              saved.length > 0 && (
                <div className={`${FOOTER} flex items-center justify-between gap-3`}>
                  <p role="status" className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                    <Check className="h-5 w-5 shrink-0" /> {status === "done" ? "Sačuvano!" : "Uključeno"}
                  </p>
                  <button type="button" onClick={unsubscribe} className="text-sm text-gray-600 underline underline-offset-4 hover:text-red-600 dark:text-gray-400 cursor-pointer">
                    Isključi obaveštenja
                  </button>
                </div>
              )
            )}
          </>
        )}
      </div>
      <ConfirmDialog
        isOpen={confirmClose}
        title="Zatvoriti bez čuvanja?"
        message="Tvoje izmene još nisu sačuvane."
        confirmText="Zatvori"
        cancelText="Nastavi"
        onConfirm={onClose}
        onCancel={() => setConfirmClose(false)}
      />
    </div>
  );
}
