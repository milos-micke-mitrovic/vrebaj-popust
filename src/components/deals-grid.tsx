"use client";

import { useState, useMemo, useEffect, useRef, useSyncExternalStore } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Store, Gender, Category, CategoryPath, MainCategory, Subcategory } from "@/types/deal";
import { DealCard, DealCardSkeleton } from "./deal-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bookmark, ChevronDown, SearchX, SlidersHorizontal, X } from "lucide-react";
import { useDealsApi } from "@/hooks/use-deals-api";
import { useWishlistContext } from "@/context/wishlist-context";
import { useSavedFilters } from "@/hooks/use-saved-filters";
import { filtersToParams, savedFilterKey } from "@/lib/deal-filters";
import { DealsFilterSidebar, type FilterSectionId } from "./filters/deals-filter-sidebar";
import {
  ITEMS_PER_PAGE,
  STORE_NAMES,
  GENDER_NAMES,
  CATEGORY_NAMES,
  SUBCATEGORY_NAMES,
} from "@/lib/display-constants";

interface DealsGridProps {
  initialSearch?: string;
  initialStores?: Store[];
  initialBrands?: string[];
  initialGenders?: Gender[];
  initialCategories?: Category[];
  initialCategoryPaths?: CategoryPath[];
  seoTitle?: string;
  seoSubtitle?: string;
  filterPageSlug?: string;
}

type SortOption = "discount" | "price-low" | "price-high" | "newest";

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4";

const noSubscribe = () => () => {};

function GridTitle({ title = "Sve ponude", subtitle }: { title?: string; subtitle?: string }) {
  return (
    <div className="mb-6 sm:mb-10 sm:pt-4">
      <h1 className="text-balance font-black uppercase leading-none tracking-[-0.03em] text-gray-900 dark:text-white text-[clamp(2.25rem,10vw,5rem)] lg:text-[clamp(3.5rem,6vw,5rem)]">
        {title}
      </h1>
      {subtitle && <p className="mt-4 max-w-2xl text-gray-600 sm:text-lg dark:text-gray-400">{subtitle}</p>}
    </div>
  );
}

/**
 * Browser-only: the grid's first render reads localStorage (saved sort, collapsed sections)
 * and its deals come from /api/deals, so rendering it on the server would only cause
 * hydration mismatches. The placeholder keeps the content below from jumping; on /ponude it also carries
 * the title, so Google gets an <h1> (landing pages render their own).
 */
export function DealsGrid(props: DealsGridProps) {
  const isBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  if (!isBrowser) {
    return (
      <div className="min-h-screen">
        {!props.filterPageSlug && <GridTitle />}
        <p className="py-12 text-center text-gray-500 dark:text-gray-400">Učitavanje...</p>
      </div>
    );
  }
  return <DealsGridClient {...props} />;
}

function DealsGridClient({
  initialSearch = "",
  initialStores = [],
  initialBrands = [],
  initialGenders = [],
  initialCategories = [],
  initialCategoryPaths = [],
  seoTitle,
  seoSubtitle,
  filterPageSlug,
}: DealsGridProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // ── State ──
  const [search, setSearch] = useState(searchParams.get("q") || initialSearch);
  const [selectedStores, setSelectedStores] = useState<Store[]>(
    (searchParams.get("stores")?.split(",").filter(Boolean) as Store[]) || initialStores
  );
  const [selectedBrands, setSelectedBrands] = useState<string[]>(
    searchParams.get("brands")?.split(",").filter(Boolean) || initialBrands
  );
  const [selectedGenders, setSelectedGenders] = useState<Gender[]>(
    (searchParams.get("genders")?.split(",").filter(Boolean) as Gender[]) || initialGenders
  );
  const [selectedCategories, setSelectedCategories] = useState<Category[]>(
    (searchParams.get("categories")?.split(",").filter(Boolean) as Category[]) || initialCategories
  );
  const [selectedCategoryPaths, setSelectedCategoryPaths] = useState<CategoryPath[]>(
    (searchParams.get("catPaths")?.split(",").filter(Boolean) as CategoryPath[]) || initialCategoryPaths
  );
  const [expandedCategories, setExpandedCategories] = useState<MainCategory[]>([]);
  const [minDiscount, setMinDiscount] = useState(
    Number(searchParams.get("minDiscount")) || 50
  );
  const [minPrice, setMinPrice] = useState<number | null>(
    searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : null
  );
  const [maxPrice, setMaxPrice] = useState<number | null>(
    searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : null
  );
  const [brandSearch, setBrandSearch] = useState("");
  const [selectedSizes, setSelectedSizes] = useState<string[]>(
    searchParams.get("sizes")?.split(",").filter(Boolean) || []
  );
  const [sortBy, setSortBy] = useState<SortOption>(() => {
    const urlSort = searchParams.get("sort") as SortOption;
    if (urlSort) return urlSort;
    if (typeof window !== "undefined") {
      const savedSort = localStorage.getItem("sortPreference") as SortOption;
      if (savedSort && ["discount", "price-low", "price-high", "newest"].includes(savedSort)) {
        return savedSort;
      }
    }
    return "discount";
  });
  const [currentPage, setCurrentPage] = useState(
    Number(searchParams.get("page")) || 1
  );
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Collapsible filter sections - persist to localStorage
  const [collapsedSections, setCollapsedSections] = useState<FilterSectionId[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("collapsedFilterSections");
      if (saved) {
        try { return JSON.parse(saved); } catch { return []; }
      }
    }
    return [];
  });

  const toggleSection = (section: FilterSectionId) => {
    setCollapsedSections((prev) => {
      const newState = prev.includes(section)
        ? prev.filter((s) => s !== section)
        : [...prev, section];
      localStorage.setItem("collapsedFilterSections", JSON.stringify(newState));
      return newState;
    });
  };

  // ── Data fetching ──
  const {
    deals, total, totalPages, isLoading, isInitialLoad, error, refetch,
    availableBrands: apiBrands,
  } = useDealsApi({
    search, stores: selectedStores, brands: selectedBrands,
    genders: selectedGenders, categories: selectedCategories,
    categoryPaths: selectedCategoryPaths, sizes: selectedSizes,
    minDiscount, minPrice, maxPrice, sortBy, page: currentPage,
  });

  // ── Side effects ──
  useEffect(() => {
    if (showMobileFilters) { document.body.style.overflow = "hidden"; }
    else { document.body.style.overflow = ""; }
    return () => { document.body.style.overflow = ""; };
  }, [showMobileFilters]);

  const scrollRestored = useRef(false);
  useEffect(() => {
    if (scrollRestored.current || isLoading || isInitialLoad) return;
    const savedScrollPosition = sessionStorage.getItem("dealsScrollPosition");
    const clickedProductId = sessionStorage.getItem("dealsClickedProductId");
    sessionStorage.removeItem("dealsScrollPosition");
    sessionStorage.removeItem("dealsClickedProductId");
    if (savedScrollPosition || clickedProductId) {
      scrollRestored.current = true;
      const timer = setTimeout(() => {
        if (clickedProductId) {
          const productCard = document.querySelector(`[href="/ponuda/${clickedProductId}"]`);
          if (productCard) {
            productCard.scrollIntoView({ behavior: "instant", block: "center" });
            const cardElement = productCard.querySelector('.group');
            if (cardElement) {
              cardElement.classList.add('highlight-glow');
              setTimeout(() => cardElement.classList.remove('highlight-glow'), 2000);
            }
          } else {
            window.scrollTo({ top: parseInt(savedScrollPosition || "0", 10), behavior: "instant" });
          }
        } else {
          window.scrollTo({ top: parseInt(savedScrollPosition || "0", 10), behavior: "instant" });
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isLoading, isInitialLoad, deals.length]);

  useEffect(() => {
    localStorage.setItem("sortPreference", sortBy);
  }, [sortBy]);

  // ── URL sync ──
  const filters = useMemo(
    () => ({
      search, stores: selectedStores, brands: selectedBrands, genders: selectedGenders,
      categories: selectedCategories, categoryPaths: selectedCategoryPaths, sizes: selectedSizes,
      minDiscount, minPrice, maxPrice,
    }),
    [search, selectedStores, selectedBrands, selectedGenders, selectedCategories, selectedCategoryPaths, selectedSizes, minDiscount, minPrice, maxPrice],
  );
  const isUpdatingFromUrl = useRef(false);
  const urlUpdateTimeout = useRef<NodeJS.Timeout | null>(null);
  const isFirstSyncMount = useRef(true);
  const hasUserInteracted = useRef(false);

  useEffect(() => {
    if (isFirstSyncMount.current) { isFirstSyncMount.current = false; return; }
    if (filterPageSlug) return;
    const currentParams = filtersToParams(filters);
    if (sortBy !== "discount") currentParams.set("sort", sortBy);
    if (currentPage > 1) currentParams.set("page", String(currentPage));
    if (currentParams.toString() !== searchParams.toString()) {
      isUpdatingFromUrl.current = true;
      setSearch(searchParams.get("q") || "");
      setSelectedStores((searchParams.get("stores")?.split(",").filter(Boolean) as Store[]) || []);
      setSelectedBrands(searchParams.get("brands")?.split(",").filter(Boolean) || []);
      setSelectedGenders((searchParams.get("genders")?.split(",").filter(Boolean) as Gender[]) || []);
      setSelectedCategories((searchParams.get("categories")?.split(",").filter(Boolean) as Category[]) || []);
      setSelectedCategoryPaths((searchParams.get("catPaths")?.split(",").filter(Boolean) as CategoryPath[]) || []);
      setSelectedSizes(searchParams.get("sizes")?.split(",").filter(Boolean) || []);
      setMinDiscount(Number(searchParams.get("minDiscount")) || 50);
      setMinPrice(searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : null);
      setMaxPrice(searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : null);
      setSortBy((searchParams.get("sort") as SortOption) || "discount");
      setCurrentPage(Number(searchParams.get("page")) || 1);
      setTimeout(() => { isUpdatingFromUrl.current = false; }, 50);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, filterPageSlug]);

  useEffect(() => {
    if (isUpdatingFromUrl.current) return;
    if (filterPageSlug && !hasUserInteracted.current) return;
    // Leaving a landing page remounts this component, which would close the open filter sheet.
    if (filterPageSlug && showMobileFilters) return;
    if (urlUpdateTimeout.current) clearTimeout(urlUpdateTimeout.current);
    urlUpdateTimeout.current = setTimeout(() => {
      const params = filtersToParams(filters);
      if (sortBy !== "discount") params.set("sort", sortBy);
      if (currentPage > 1) params.set("page", String(currentPage));
      const basePath = filterPageSlug ? "/ponude" : pathname;
      const newUrl = params.toString() ? `${basePath}?${params}` : basePath;
      router.replace(newUrl, { scroll: false });
    }, 300);
    return () => { if (urlUpdateTimeout.current) clearTimeout(urlUpdateTimeout.current); };
  }, [filters, sortBy, currentPage, pathname, router, filterPageSlug, showMobileFilters]);

  // ── Derived values ──
  const filteredBrands = useMemo(() => {
    const sorted = [...apiBrands].sort((a, b) => a.localeCompare(b, "sr"));
    if (!brandSearch) return sorted;
    return sorted.filter((b) => b.toLowerCase().includes(brandSearch.toLowerCase()));
  }, [apiBrands, brandSearch]);

  // ── Handlers ──
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
  const onInteraction = () => { hasUserInteracted.current = true; };

  const resetFilters = () => {
    onInteraction();
    setSelectedStores([]); setSelectedBrands([]); setSelectedGenders([]);
    setSelectedCategories([]); setSelectedCategoryPaths([]); setSelectedSizes([]);
    setMinDiscount(50); setMinPrice(null); setMaxPrice(null);
    setSearch(""); setBrandSearch(""); setCurrentPage(1);
    scrollToTop();
  };

  // Toggle handlers for active filter badges
  const toggleStore = (store: Store) => {
    onInteraction();
    setSelectedStores((prev) => prev.includes(store) ? prev.filter((s) => s !== store) : [...prev, store]);
    setCurrentPage(1); scrollToTop();
  };
  const toggleGender = (gender: Gender) => {
    onInteraction();
    setSelectedGenders((prev) => prev.includes(gender) ? prev.filter((g) => g !== gender) : [...prev, gender]);
    setCurrentPage(1); scrollToTop();
  };
  const toggleCategory = (category: Category) => {
    onInteraction();
    setSelectedCategories((prev) => prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]);
    setCurrentPage(1); scrollToTop();
  };
  const toggleBrand = (brand: string) => {
    onInteraction();
    setSelectedBrands((prev) => prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]);
    setCurrentPage(1); scrollToTop();
  };
  const toggleSize = (size: string) => {
    onInteraction();
    setSelectedSizes((prev) => prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]);
    setCurrentPage(1); scrollToTop();
  };
  const toggleCategoryPath = (path: CategoryPath) => {
    onInteraction();
    setSelectedCategoryPaths((prev) => prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]);
    setCurrentPage(1); scrollToTop();
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hasActiveFilters =
    search.length > 0 || selectedStores.length > 0 || selectedGenders.length > 0 ||
    selectedCategories.length > 0 || selectedCategoryPaths.length > 0 ||
    selectedBrands.length > 0 || selectedSizes.length > 0 ||
    minDiscount > 50 || minPrice !== null || maxPrice !== null;

  const activeFilterCount =
    (search.length > 0 ? 1 : 0) + selectedStores.length + selectedGenders.length +
    selectedCategories.length + selectedCategoryPaths.length + selectedBrands.length +
    selectedSizes.length + (minDiscount > 50 ? 1 : 0) +
    (minPrice !== null ? 1 : 0) + (maxPrice !== null ? 1 : 0);

  const { openDrawer } = useWishlistContext();
  const { savedFilters, toggleFilter } = useSavedFilters();
  const filterKey = savedFilterKey(filters);
  const isFilterSaved = savedFilters.includes(filterKey);

  // ── Shared sidebar props ──
  const filterSidebarProps = {
    search, selectedStores, selectedBrands, selectedGenders,
    selectedCategories, selectedCategoryPaths, selectedSizes, minDiscount, minPrice, maxPrice,
    brandSearch, expandedCategories, filteredBrands,
    setSearch, setSelectedStores, setSelectedBrands, setSelectedGenders,
    setSelectedCategories, setSelectedCategoryPaths, setSelectedSizes, setMinDiscount, setMinPrice,
    setMaxPrice, setBrandSearch, setCurrentPage, setExpandedCategories,
    collapsedSections, toggleSection, onInteraction, scrollToTop,
  };

  const countLabel = `${total.toLocaleString("sr-RS")} ${total % 10 === 1 && total % 100 !== 11 ? "proizvod" : "proizvoda"}`;

  // Shown next to the badges and wherever filters are chosen (sidebar, phone filter sheet).
  const saveFilterButton = (className: string) => (
    <button
      onClick={() => toggleFilter(filterKey)}
      aria-pressed={isFilterSaved}
      title={isFilterSaved ? "Klikni da ukloniš iz sačuvanih" : "Sačuvaj ovaj izbor za sledeći put"}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-gray-900 text-sm font-semibold transition-colors dark:border-white ${className} ${
        isFilterSaved
          ? "text-gray-900 dark:text-white"
          : "bg-gray-900 text-white hover:bg-gray-700 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
      }`}
    >
      <Bookmark className={`h-4 w-4 ${isFilterSaved ? "fill-current" : ""}`} aria-hidden />
      {isFilterSaved ? "Filter je sačuvan" : "Sačuvaj filter"}
    </button>
  );

  // ── Render ──
  return (
    <div>
      {/* Mobile filter sheet */}
      {showMobileFilters && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filteri">
          <div className="absolute inset-0 bg-black/50 animate-[fadeIn_0.2s_ease-out]" onClick={() => setShowMobileFilters(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl animate-[slideUp_0.25s_ease-out] sm:mx-auto sm:max-w-lg dark:bg-gray-900">
            <div className="flex shrink-0 items-center justify-between px-5 pb-2 pt-5">
              <h2 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white">Filteri</h2>
              <button
                onClick={() => setShowMobileFilters(false)}
                aria-label="Zatvori filtere"
                className="cursor-pointer rounded-full bg-gray-100 p-2 text-gray-700 dark:bg-gray-800 dark:text-gray-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-2">
              <DealsFilterSidebar {...filterSidebarProps} />
            </div>
            <div className="flex shrink-0 flex-wrap gap-3 border-t border-gray-200 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 dark:border-gray-800">
              {hasActiveFilters && saveFilterButton("w-full px-5 py-2.5")}
              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="cursor-pointer rounded-xl border border-gray-200 px-5 py-3 font-semibold text-gray-900 dark:border-gray-700 dark:text-white"
                >
                  Resetuj
                </button>
              )}
              <button
                onClick={() => setShowMobileFilters(false)}
                className="flex-1 cursor-pointer rounded-xl bg-gray-900 px-5 py-3 font-semibold text-white dark:bg-white dark:text-gray-900"
              >
                {isLoading || isInitialLoad ? "Učitavanje…" : `Prikaži ${countLabel}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {(!filterPageSlug || (seoTitle && searchParams.toString() === "")) && (
        <GridTitle title={seoTitle} subtitle={seoSubtitle} />
      )}

      {/* Desktop Layout */}
      <div className="lg:grid lg:grid-cols-[260px_1fr] lg:gap-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-[calc(var(--header-h)+1.5rem)] transition-[top] duration-300 rounded-2xl bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-800 flex flex-col max-h-[calc(100vh-6.5rem)]">
            <div className="flex-1 overflow-y-auto scrollbar-thin p-3">
              <DealsFilterSidebar {...filterSidebarProps} />
            </div>
            {hasActiveFilters && (
              <div className="flex-shrink-0 space-y-2 p-4 border-t border-gray-200 dark:border-gray-700">
                {saveFilterButton("w-full px-3 py-2")}
                <Button variant="outline" size="sm" onClick={resetFilters} className="w-full rounded-xl">
                  Resetuj filtere ✕
                </Button>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <div className="min-w-0">
          {/* Toolbar: stays under the header on phones so filters are always in reach */}
          <div className="sticky top-(--header-h) z-30 transition-[top] duration-300 -mx-4 mb-4 flex items-center gap-2 bg-gray-50/90 px-4 py-2.5 backdrop-blur lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none dark:bg-gray-950/90 dark:lg:bg-transparent">
            <button
              onClick={() => setShowMobileFilters(true)}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-gray-900 px-4 text-sm font-semibold text-white lg:hidden dark:bg-white dark:text-gray-900"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filteri
              {activeFilterCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-xs font-bold text-gray-900 dark:bg-gray-900 dark:text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <p className="hidden whitespace-nowrap text-sm tabular-nums text-gray-600 min-[420px]:block dark:text-gray-400">
              {isLoading || isInitialLoad ? "…" : countLabel}
            </p>
            <button
              onClick={() => openDrawer("filters")}
              aria-label={`Sačuvani filteri (${savedFilters.length})`}
              className="ml-auto inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-gray-300 bg-white px-3 text-sm font-medium text-gray-900 hover:border-gray-900 sm:px-4 dark:border-gray-800 dark:bg-gray-900 dark:text-white dark:hover:border-gray-500"
            >
              <Bookmark className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Sačuvani filteri</span>
              {savedFilters.length > 0 && <span className="tabular-nums">{savedFilters.length}</span>}
            </button>
            <div className="relative min-w-0">
              <select
                value={sortBy}
                aria-label="Sortiraj"
                onChange={(e) => { onInteraction(); setSortBy(e.target.value as SortOption); setCurrentPage(1); scrollToTop(); }}
                className="h-10 w-full cursor-pointer appearance-none text-ellipsis rounded-full border border-gray-300 bg-white pl-4 pr-9 text-sm font-medium text-gray-900 dark:border-gray-800 dark:bg-gray-900 dark:text-white"
              >
                <option value="discount">Najveći popust</option>
                <option value="price-low">Cena: niža</option>
                <option value="price-high">Cena: viša</option>
                <option value="newest">Najnovije</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden />
            </div>
          </div>

          {/* Says how saving works in the spot where the button appears, until the first filter is saved */}
          {!hasActiveFilters && savedFilters.length === 0 && (
            <p className="mb-4 flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400">
              <Bookmark className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                Izaberi filtere, pa klikni <b className="font-semibold text-gray-900 dark:text-white">Sačuvaj filter</b> da ti sledeći put budu na jedan klik.
              </span>
            </p>
          )}

          {/* Active Filters Row */}
          {hasActiveFilters && (
            <div className="mb-4 flex flex-wrap gap-2">
              {search && (
                <Badge variant="secondary" className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => { onInteraction(); setSearch(""); setCurrentPage(1); }}>
                  Pretraga: &quot;{search}&quot; ✕
                </Badge>
              )}
              {selectedStores.map((store) => (
                <Badge key={store} variant="secondary" className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => toggleStore(store)}>
                  {STORE_NAMES[store]} ✕
                </Badge>
              ))}
              {selectedGenders.map((gender) => (
                <Badge key={gender} variant="secondary" className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => toggleGender(gender)}>
                  {GENDER_NAMES[gender]} ✕
                </Badge>
              ))}
              {selectedCategories.map((category) => (
                <Badge key={category} variant="secondary" className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => toggleCategory(category)}>
                  {CATEGORY_NAMES[category]} ✕
                </Badge>
              ))}
              {selectedCategoryPaths.map((path) => {
                const [, sub] = path.split("/") as [MainCategory, Subcategory];
                return (
                  <Badge key={path} variant="secondary" className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => toggleCategoryPath(path)}>
                    {SUBCATEGORY_NAMES[sub]} ✕
                  </Badge>
                );
              })}
              {selectedBrands.map((brand) => (
                <Badge key={brand} variant="secondary" className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => toggleBrand(brand)}>
                  {brand} ✕
                </Badge>
              ))}
              {selectedSizes.map((size) => (
                <Badge key={size} variant="secondary" className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => toggleSize(size)}>
                  Vel. {size} ✕
                </Badge>
              ))}
              {minDiscount > 50 && (
                <Badge variant="secondary" className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => { onInteraction(); setMinDiscount(50); setCurrentPage(1); }}>
                  Min {minDiscount}% ✕
                </Badge>
              )}
              {minPrice !== null && (
                <Badge variant="secondary" className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => { onInteraction(); setMinPrice(null); setCurrentPage(1); }}>
                  Od {minPrice.toLocaleString()} RSD ✕
                </Badge>
              )}
              {maxPrice !== null && (
                <Badge variant="secondary" className="cursor-pointer px-3 py-1.5 text-sm" onClick={() => { onInteraction(); setMaxPrice(null); setCurrentPage(1); }}>
                  Do {maxPrice.toLocaleString()} RSD ✕
                </Badge>
              )}
              {saveFilterButton("px-3 py-1")}
            </div>
          )}

          {/* Deals Grid */}
          {isLoading || (isInitialLoad && !error) ? (
            <div className={GRID}>
              {Array.from({ length: 16 }).map((_, i) => (
                <DealCardSkeleton key={i} />
              ))}
            </div>
          ) : error ? (
            <div className="min-h-[400px] flex flex-col items-center justify-center text-center px-4">
              <div className="w-20 h-20 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-4">
                <SearchX className="w-10 h-10 text-red-500" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Greška</h3>
              <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-sm">{error}</p>
              <Button variant="outline" onClick={refetch} className="rounded-xl">
                Pokušaj ponovo
              </Button>
            </div>
          ) : deals.length === 0 ? (
            <div className="min-h-[400px] flex flex-col items-center justify-center text-center px-4">
              <div className="w-20 h-20 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-4">
                <SearchX className="w-10 h-10 text-gray-500 dark:text-gray-400" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Nema rezultata</h3>
              <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-sm">Nismo pronašli proizvode koji odgovaraju tvojim filterima. Probaj da prilagodiš pretragu.</p>
              {hasActiveFilters && (
                <Button variant="outline" onClick={resetFilters} className="rounded-xl">
                  Resetuj filtere
                </Button>
              )}
            </div>
          ) : (
            <div className={GRID}>
              {deals.map((deal) => (
                <DealCard key={deal.id} deal={deal} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {!isLoading && totalPages > 1 && (
            <div className="mt-8 flex flex-col items-center gap-4">
              <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-2">
                <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => handlePageChange(1)} className="hidden sm:inline-flex">
                  ««
                </Button>
                <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => handlePageChange(currentPage - 1)}>
                  ‹ Nazad
                </Button>
                <div className="flex items-center gap-1 mx-2">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum: number;
                    if (totalPages <= 5) pageNum = i + 1;
                    else if (currentPage <= 3) pageNum = i + 1;
                    else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                    else pageNum = currentPage - 2 + i;
                    return (
                      <Button key={pageNum} variant={currentPage === pageNum ? "default" : "outline"} size="sm" onClick={() => handlePageChange(pageNum)} className="w-9 h-9">
                        {pageNum}
                      </Button>
                    );
                  })}
                </div>
                <Button variant="outline" size="sm" disabled={currentPage === totalPages} onClick={() => handlePageChange(currentPage + 1)}>
                  Dalje ›
                </Button>
                <Button variant="outline" size="sm" disabled={currentPage === totalPages} onClick={() => handlePageChange(totalPages)} className="hidden sm:inline-flex">
                  »»
                </Button>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Prikazano {(currentPage - 1) * ITEMS_PER_PAGE + 1}-{Math.min(currentPage * ITEMS_PER_PAGE, total)} od {total} proizvoda
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
