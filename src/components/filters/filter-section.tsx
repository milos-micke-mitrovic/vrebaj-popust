import { ReactNode } from "react";

interface FilterSectionProps {
  icon: ReactNode;
  title: string;
  activeCount?: number;
  onClear?: () => void;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export function FilterSection({
  icon,
  title,
  activeCount,
  onClear,
  collapsed,
  onToggle,
  children,
}: FilterSectionProps) {
  return (
    <div className="border-b border-gray-200 py-4 last:border-b-0 dark:border-gray-800">
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between cursor-pointer ${!collapsed ? "mb-3" : ""}`}
      >
        <span className="flex items-center gap-2">
          <span className="w-4 h-4 text-gray-700 dark:text-gray-400">{icon}</span>
          <h3 className="text-base font-bold text-gray-900 dark:text-white">{title}</h3>
          {activeCount !== undefined && activeCount > 0 && (
            <span className="px-1.5 py-0.5 text-xs font-semibold bg-gray-900 text-white dark:bg-white dark:text-gray-900 rounded-full">
              {activeCount}
            </span>
          )}
        </span>
        <span className="flex items-center gap-2">
          {activeCount !== undefined && activeCount > 0 && onClear && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              className="text-xs font-semibold text-red-600 hover:text-red-700 dark:text-red-400"
            >
              Obriši
            </span>
          )}
          <svg
            className={`w-4 h-4 text-gray-700 dark:text-gray-400 transition-transform ${collapsed ? "" : "rotate-180"}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>
      <div className={`grid transition-[grid-template-rows] duration-200 ease-out ${collapsed ? "grid-rows-[0fr]" : "grid-rows-[1fr]"}`}>
        <div className="overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
}
