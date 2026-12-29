import { Deal } from "@/types/deal";
import { cn, isLowStock } from "@/lib/utils";

/** "Poslednji komadi" pill; renders nothing unless the store reports only a few pieces left. */
export function LowStockBadge({ deal, className }: { deal: Pick<Deal, "stockLeft">; className?: string }) {
  if (!isLowStock(deal.stockLeft)) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900 shadow-sm",
        className
      )}
    >
      {deal.stockLeft === 1 ? "Poslednji komad" : "Poslednji komadi"}
    </span>
  );
}
