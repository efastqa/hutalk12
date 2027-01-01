import React from 'react';
import { X, RotateCcw, ShieldCheck, Tag, MapPin, DollarSign, Search, SlidersHorizontal } from 'lucide-react';

interface ActiveFiltersBarProps {
  totalCount: number;
  searchTerm?: string;
  onClearSearch?: () => void;
  selectedCategory?: string;
  onClearCategory?: () => void;
  selectedLocation?: string;
  onClearLocation?: () => void;
  minPrice?: string;
  maxPrice?: string;
  onClearPrice?: () => void;
  verifiedOnly?: boolean;
  onToggleVerifiedOnly?: () => void;
  onResetAll?: () => void;
  hasActiveFilters?: boolean;
}

export const ActiveFiltersBar: React.FC<ActiveFiltersBarProps> = ({
  totalCount,
  searchTerm,
  onClearSearch,
  selectedCategory,
  onClearCategory,
  selectedLocation,
  onClearLocation,
  minPrice,
  maxPrice,
  onClearPrice,
  verifiedOnly = false,
  onToggleVerifiedOnly,
  onResetAll,
  hasActiveFilters = false,
}) => {
  const isSearchActive = Boolean(searchTerm && searchTerm.trim());
  const isCategoryActive = Boolean(selectedCategory && selectedCategory !== 'All');
  const isLocationActive = Boolean(selectedLocation && selectedLocation !== 'All Sri Lanka');
  const isPriceActive = Boolean(minPrice || maxPrice);

  const anyFilterActive =
    hasActiveFilters || isSearchActive || isCategoryActive || isLocationActive || isPriceActive || verifiedOnly;

  if (!anyFilterActive) {
    return null;
  }

  const formatLKR = (val: string) => {
    const num = Number(val);
    if (isNaN(num)) return val;
    if (num >= 1000000) return `Rs. ${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `Rs. ${(num / 1000).toFixed(0)}K`;
    return `Rs. ${num.toLocaleString()}`;
  };

  return (
    <div className="pb-4 mb-5 border-b border-slate-200/80 dark:border-white/8 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 mr-1 tabular-nums">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF5A36]" />
          <span>{totalCount} {totalCount === 1 ? 'result' : 'results'}</span>
        </span>

        {isSearchActive && onClearSearch && (
          <button
            type="button"
            onClick={onClearSearch}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-medium cursor-pointer hover:opacity-90 transition-opacity"
            title="Remove search query"
          >
            <Search className="w-3 h-3" />
            <span>{searchTerm}</span>
            <X className="w-3 h-3 opacity-75" />
          </button>
        )}

        {isCategoryActive && onClearCategory && (
          <button
            type="button"
            onClick={onClearCategory}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FF5A36]/12 text-[#FF5A36] text-xs font-medium cursor-pointer hover:bg-[#FF5A36]/20 transition-colors"
            title="Clear category"
          >
            <Tag className="w-3 h-3" />
            <span>{selectedCategory}</span>
            <X className="w-3 h-3 opacity-75" />
          </button>
        )}

        {isLocationActive && onClearLocation && (
          <button
            type="button"
            onClick={onClearLocation}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-medium cursor-pointer hover:bg-slate-200 dark:hover:bg-white/15 transition-colors"
            title="Clear location filter"
          >
            <MapPin className="w-3 h-3 text-[#FF5A36]" />
            <span>{selectedLocation}</span>
            <X className="w-3 h-3 opacity-70" />
          </button>
        )}

        {isPriceActive && onClearPrice && (
          <button
            type="button"
            onClick={onClearPrice}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-medium cursor-pointer hover:bg-slate-200 dark:hover:bg-white/15 transition-colors tabular-nums"
            title="Clear price filter"
          >
            <DollarSign className="w-3 h-3 text-slate-500" />
            <span>
              {minPrice && maxPrice
                ? `${formatLKR(minPrice)} – ${formatLKR(maxPrice)}`
                : minPrice
                ? `Min ${formatLKR(minPrice)}`
                : `Max ${formatLKR(maxPrice!)}`}
            </span>
            <X className="w-3 h-3 opacity-70" />
          </button>
        )}

        {onToggleVerifiedOnly && verifiedOnly && (
          <button
            type="button"
            onClick={onToggleVerifiedOnly}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-600/12 text-emerald-700 dark:text-emerald-400 text-xs font-medium cursor-pointer hover:bg-emerald-600/20 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified only</span>
            <X className="w-3 h-3 opacity-75" />
          </button>
        )}
      </div>

      {onResetAll && (
        <button
          type="button"
          onClick={onResetAll}
          className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#FF5A36] dark:hover:text-[#FF7A59] transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset all</span>
        </button>
      )}
    </div>
  );
};
