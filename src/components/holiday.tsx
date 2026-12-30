"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import { holidayYear } from "@/lib/holiday";

// Decided in the browser: some pages are built once, so a server-side date check would leave
// the decorations on them after the season.
const subscribe = () => () => {};
const useHoliday = () => useSyncExternalStore(subscribe, () => holidayYear() !== null, () => false);

const INK = "#1b1b1f";

/** Santa hat laid over the mascot; shares the logo image's coordinate system. */
export function SantaHat({ viewBox = "-16 -12 416 416" }: { viewBox?: string }) {
  if (!useHoliday()) return null;
  return (
    <svg viewBox={viewBox} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
      <g transform="translate(118 146) rotate(-14)" stroke={INK} strokeWidth="10" strokeLinejoin="round">
        <path d="M-54-76C-50-128-14-158 34-152C62-148 82-128 88-104C70-114 58-114 50-110L54-76Z" fill="#c03130" />
        <circle cx="90" cy="-98" r="17" fill="#fff" />
        <rect x="-68" y="-92" width="136" height="32" rx="16" fill="#fff" />
      </g>
    </svg>
  );
}

/** Falling snow for a `relative overflow-hidden` parent. Positions are fixed so server and client match. */
export function Snowfall() {
  return (
    <div className="pointer-events-none absolute inset-0 motion-reduce:hidden" aria-hidden>
      {Array.from({ length: 28 }, (_, i) => {
        const size = 5 + ((i * 7) % 4) * 2;
        return (
          <span
            key={i}
            className="absolute -top-4 rounded-full bg-[#c3d3e0] dark:bg-white/60"
            style={{
              left: `${(i * i * 17 + i * 41 + 3) % 100}%`,
              width: size,
              height: size,
              animation: `snowfall ${11 + ((i * 5) % 9)}s linear -${(i * i * 7.3 + i * 2.9) % 20}s infinite`,
            }}
          />
        );
      })}
    </div>
  );
}

function Tree({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 100 140" className={`absolute ${className}`}>
      <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M42 112h16v24H42z" fill="#7a4a32" />
        <path d="M50 52 92 114H8Z" fill="#2f7d5b" />
        <path d="M50 28 82 80H18Z" fill="#38906a" />
        <path d="M50 8 72 48H28Z" fill="#43a47a" />
      </g>
      <g fill="#fff">
        <path d="M50 11 60 29 54 26 50 31 45 26 40 29Z" />
        <circle cx="32" cy="100" r="4.5" fill="#f3c74f" />
        <circle cx="56" cy="104" r="4.5" fill="#e5484d" />
        <circle cx="74" cy="100" r="4.5" fill="#f3c74f" />
        <circle cx="42" cy="68" r="4.5" fill="#e5484d" />
        <circle cx="62" cy="68" r="4.5" fill="#f3c74f" />
      </g>
    </svg>
  );
}

function Snowman({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 120 150" className={`absolute ${className}`}>
      <g stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M30 84 8 66M90 84 112 66" fill="none" />
        <circle cx="60" cy="108" r="37" fill="#fff" />
        <circle cx="60" cy="55" r="26" fill="#fff" />
        <path d="M38 76Q60 90 82 76L84 86Q60 100 36 86Z" fill="#c03130" />
        <path d="M70 90 80 114 92 108 82 84Z" fill="#c03130" />
        <path d="M42 8H78V30H42Z" fill="#3a3a42" />
        <path d="M32 31H88" />
      </g>
      <circle cx="51" cy="50" r="3.6" fill={INK} />
      <circle cx="69" cy="50" r="3.6" fill={INK} />
      <path d="M59 56 80 61 59 64Z" fill="#ee8a4a" />
      <circle cx="58" cy="108" r="3.6" fill={INK} />
      <circle cx="58" cy="124" r="3.6" fill={INK} />
    </svg>
  );
}

/** Snowy strip that sits on top of the footer; the ground has the footer's own color. */
export function HolidayScene() {
  if (!useHoliday()) return null;
  return (
    <div className="relative h-40 overflow-hidden bg-[#dce6ee] sm:h-52 dark:bg-[#1a2431]" aria-hidden>
      <Snowfall />
      <svg viewBox="0 0 1200 100" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-20 w-full fill-[#eef3f7] sm:h-28 dark:fill-[#111922]">
        <path d="M0 50Q200 0 430 44T860 30T1200 46V100H0Z" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 mx-auto h-full max-w-7xl">
        <Tree className="bottom-8 left-[3%] h-24 sm:bottom-10 sm:h-36" />
        <Tree className="bottom-6 left-[20%] h-16 sm:left-[13%] sm:h-24" />
        <Snowman className="bottom-5 right-[6%] h-24 sm:right-[16%] sm:h-32" />
        <Tree className="bottom-9 right-[3%] hidden h-36 sm:block" />
        <div className="absolute bottom-4 left-1/2 h-24 w-24 -translate-x-1/2 sm:h-32 sm:w-32">
          <Image src="/logos/vrebajpopust.svg" alt="" width={128} height={128} unoptimized className="h-full w-full" />
          <SantaHat viewBox="0 0 400 400" />
        </div>
      </div>
      <svg viewBox="0 0 1200 40" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-px h-7 w-full fill-white sm:h-9 dark:fill-gray-950">
        <path d="M0 22Q300 0 620 18T1200 12V40H0Z" />
      </svg>
    </div>
  );
}
