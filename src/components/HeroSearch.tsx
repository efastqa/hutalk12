import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  MapPin,
  RotateCcw,
  Home,
  Car,
  ShoppingBag,
  Wrench,
  Briefcase,
  Layers,
  MessageSquarePlus,
  SlidersHorizontal,
} from 'lucide-react';
import { HeroAd, HeroAdSettings, Listing } from '../types';
import { HeroAdBanner } from './HeroAdBanner';
import { SmartSearchTypeahead } from './SmartSearchTypeahead';
import heroLightVehiclesImg from '../assets/images/hero_light_vehicles_1794777151964.jpg';
import heroLightPropertyImg from '../assets/images/hero_light_property_1794777152485.jpg';
import heroLightElectronicsImg from '../assets/images/hero_light_electronics_1794777153011.jpg';
import heroLightLifestyleImg from '../assets/images/hero_light_lifestyle_1794777153777.jpg';

export const PRICE_PRESETS = [
  { label: 'All Prices', min: '', max: '' },
  { label: 'Under 50K', min: '', max: '50000' },
  { label: '50K - 250K', min: '50000', max: '250000' },
  { label: '250K - 1M', min: '250000', max: '1000000' },
  { label: '1M - 5M', min: '1000000', max: '5000000' },
  { label: '5M+', min: '5000000', max: '' },
];

interface HeroSearchProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedLocation: string;
  onLocationChange: (value: string) => void;
  minPrice: string;
  onMinPriceChange: (value: string) => void;
  maxPrice: string;
  onMaxPriceChange: (value: string) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
  selectedCategory?: string;
  onSelectCategory?: (category: string) => void;
  heroAds?: HeroAd[];
  heroSettings?: HeroAdSettings;
  onOpenPostAd?: () => void;
  isAdminLoggedIn?: boolean;
  onAdminManage?: () => void;
  listings?: Listing[];
  onSelectListing?: (listing: Listing) => void;
  verifiedOnly?: boolean;
  onToggleVerifiedOnly?: () => void;
  onOpenBuyerRequests?: () => void;
  openBuyerRequestsCount?: number;
  onOpenEStore?: () => void;
  onOpenHutaIn?: (focus?: 'all' | 'travel' | 'society' | 'events') => void;
  onOpenDonate?: () => void;
  onOpenHotNews?: () => void;
}

const DISTRICTS = [
  'All Sri Lanka',
  'Colombo',
  'Gampaha',
  'Kalutara',
  'Kandy',
  'Matale',
  'Nuwara Eliya',
  'Galle',
  'Matara',
  'Hambantota',
  'Jaffna',
  'Kilinochchi',
  'Mannar',
  'Vavuniya',
  'Mullaitivu',
  'Batticaloa',
  'Ampara',
  'Trincomalee',
  'Kurunegala',
  'Puttalam',
  'Anuradhapura',
  'Polonnaruwa',
  'Badulla',
  'Monaragala',
  'Ratnapura',
  'Kegalle',
];

const SEARCH_TABS = [
  { id: 'All', label: 'All', icon: Layers },
  { id: 'Property', label: 'Properties', icon: Home },
  { id: 'Vehicles', label: 'Vehicles', icon: Car },
  { id: 'Electronics', label: 'Classifieds', icon: ShoppingBag },
  { id: 'Services', label: 'Services', icon: Wrench },
  { id: 'Jobs', label: 'Jobs', icon: Briefcase },
];

export interface LightBackgroundItem {
  id: string;
  name: string;
  tag: string;
  imageUrl: string;
  badgeText: string;
  isPanoramic?: boolean;
  mobileObjectPosition?: string;
}

export const DEFAULT_LIGHT_BACKGROUNDS: LightBackgroundItem[] = [
  {
    id: 'colombo_skyline',
    name: 'Colombo Skyline & Island-Wide',
    tag: 'Colombo & Sri Lanka Marketplace',
    imageUrl: '/assets/aistudio/Gemini_Generated_Image_6ymi9x6ymi9x6ymi_ebb724c0.jpeg',
    badgeText: 'Colombo & Island-Wide Marketplace',
    isPanoramic: true,
    mobileObjectPosition: 'object-[44%_40%] sm:object-center',
  },
  {
    id: 'all_marketplace',
    name: 'Sri Lanka Marketplace',
    tag: 'All Sri Lanka Marketplace',
    imageUrl: '/assets/hero_light_bg.jpg',
    badgeText: 'All Sri Lanka Marketplace',
    mobileObjectPosition: 'object-[18%_center] sm:object-center',
  },
  {
    id: 'vehicles_motors',
    name: 'Vehicles & Motors',
    tag: 'Automotive & Motors',
    imageUrl: heroLightVehiclesImg,
    badgeText: 'Vehicles & Motors',
    mobileObjectPosition: 'object-[14%_center] sm:object-center',
  },
  {
    id: 'property_villas',
    name: 'Property & Holiday Homes',
    tag: 'Properties & Villas',
    imageUrl: heroLightPropertyImg,
    badgeText: 'Property & Holiday Homes',
    mobileObjectPosition: 'object-[12%_center] sm:object-center',
  },
  {
    id: 'electronics',
    name: 'Electronics & Tech',
    tag: 'Electronics & Tech',
    imageUrl: heroLightElectronicsImg,
    badgeText: 'Electronics & Tech',
    mobileObjectPosition: 'object-[14%_center] sm:object-center',
  },
  {
    id: 'marketplace_lifestyle',
    name: 'Services, Lifestyle & E-Stores',
    tag: 'Lifestyle & E-Stores',
    imageUrl: heroLightLifestyleImg,
    badgeText: 'Lifestyle & E-Stores',
    mobileObjectPosition: 'object-[84%_center] sm:object-center',
  },
];

export const HeroSearch: React.FC<HeroSearchProps> = ({
  searchTerm,
  onSearchChange,
  selectedLocation,
  onLocationChange,
  minPrice,
  onMinPriceChange,
  maxPrice,
  onMaxPriceChange,
  onResetFilters,
  hasActiveFilters,
  selectedCategory = 'All',
  onSelectCategory,
  heroAds = [],
  heroSettings = { mode: 'default', rotationIntervalSeconds: 6 },
  onOpenPostAd,
  isAdminLoggedIn,
  onAdminManage,
  listings = [],
  onSelectListing,
  verifiedOnly = false,
  onToggleVerifiedOnly,
  onOpenBuyerRequests,
  openBuyerRequestsCount = 0,
  onOpenEStore,
  onOpenHutaIn,
  onOpenDonate,
  onOpenHotNews,
}) => {
  // Changing Background Light Images state (only mount active + previous for instant first paint)
  const [activeBgIndex, setActiveBgIndex] = useState<number>(0);
  const [prevBgIndex, setPrevBgIndex] = useState<number | null>(null);
  const [isAutoRotatePaused, setIsAutoRotatePaused] = useState<boolean>(false);
  const [showPriceFilters, setShowPriceFilters] = useState<boolean>(() => Boolean(minPrice || maxPrice));

  // Auto-rotate backgrounds every 7 seconds
  useEffect(() => {
    if (isAutoRotatePaused) return;
    const interval = setInterval(() => {
      setActiveBgIndex((prev) => {
        setPrevBgIndex(prev);
        return (prev + 1) % DEFAULT_LIGHT_BACKGROUNDS.length;
      });
    }, 7000);
    return () => clearInterval(interval);
  }, [isAutoRotatePaused]);

  // Sync background theme with selected category tab
  useEffect(() => {
    if (selectedCategory === 'All') {
      setActiveBgIndex(0);
    } else if (
      selectedCategory === 'Vehicles' ||
      selectedCategory === 'Auto Parts' ||
      selectedCategory === 'Cars for Rent' ||
      selectedCategory === 'Motorcycles'
    ) {
      setActiveBgIndex(2);
    } else if (
      selectedCategory === 'Property' ||
      selectedCategory === 'Boardings & Annexes' ||
      selectedCategory === 'Holiday Homes'
    ) {
      setActiveBgIndex(3);
    } else if (
      selectedCategory === 'Electronics' ||
      selectedCategory === 'Phones' ||
      selectedCategory === 'Computers'
    ) {
      setActiveBgIndex(4);
    } else {
      setActiveBgIndex(5);
    }
  }, [selectedCategory]);

  const handleTabClick = (catId: string) => {
    if (onSelectCategory) {
      onSelectCategory(catId);
    }
  };

  const currentBg = DEFAULT_LIGHT_BACKGROUNDS[activeBgIndex] || DEFAULT_LIGHT_BACKGROUNDS[0];
  const prevBg = prevBgIndex !== null ? DEFAULT_LIGHT_BACKGROUNDS[prevBgIndex] : null;
  const activeObjectPos = currentBg.mobileObjectPosition || 'object-center';
  const prevObjectPos = prevBg?.mobileObjectPosition || 'object-center';

  const scrollToListings = () => {
    const el = document.getElementById('marketplace-listings');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      onMouseEnter={() => setIsAutoRotatePaused(true)}
      onMouseLeave={() => setIsAutoRotatePaused(false)}
      className="relative bg-white dark:bg-[#0D1017] text-slate-900 dark:text-white border-b border-slate-200/80 dark:border-white/10 overflow-hidden w-full max-w-full transition-colors duration-200"
    >
      {/* Desktop Full-Bleed Background (Hidden on Phone — Mobile uses Top Banner Band below for exact 2:1 framing) */}
      <div className="hidden sm:block absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        {prevBg && prevBg.id !== currentBg.id && (
          <img
            src={prevBg.imageUrl}
            alt=""
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover ${prevObjectPos}`}
          />
        )}
        <motion.img
          key={`desktop-${currentBg.id}`}
          src={currentBg.imageUrl}
          alt={currentBg.name}
          referrerPolicy="no-referrer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className={`absolute inset-0 w-full h-full object-cover ${activeObjectPos}`}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-white/30 to-white/65 dark:from-[#0B0D14]/70 dark:via-[#0B0D14]/58 dark:to-[#0B0D14]/82" />
      </div>

      {/* Top Photo Band on Phone (Headline + Flush Rounded-Top Tabs) — merges seamlessly on Desktop */}
      <div className="relative w-full">
        {/* Mobile-Only Panoramic Background Band (~2:1 proportion matching attached screenshot) */}
        <div className="sm:hidden absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
          {prevBg && prevBg.id !== currentBg.id && (
            <img
              src={prevBg.imageUrl}
              alt=""
              referrerPolicy="no-referrer"
              className={`absolute inset-0 w-full h-full object-cover ${prevObjectPos}`}
            />
          )}
          <motion.img
            key={`mobile-${currentBg.id}`}
            src={currentBg.imageUrl}
            alt={currentBg.name}
            referrerPolicy="no-referrer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className={`absolute inset-0 w-full h-full object-cover ${activeObjectPos}`}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white/25 via-white/20 to-white/55 dark:from-[#0B0D14]/58 dark:via-[#0B0D14]/45 dark:to-[#0B0D14]/78" />
        </div>

        <div className="relative max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 pt-7 sm:pt-12 flex flex-col items-center text-center">
          {/* Default DualToneHeading ("Sri Lanka's Trusted Hub for Direct E-Stores") + Admin Hero Ads */}
          <div className="w-full mb-5 sm:mb-7">
            <HeroAdBanner
              heroAds={heroAds}
              heroSettings={heroSettings}
              onSelectCategory={onSelectCategory}
              onOpenPostAd={onOpenPostAd}
              onOpenEStore={onOpenEStore}
              onOpenHutaIn={onOpenHutaIn}
              onOpenBuyerRequests={onOpenBuyerRequests}
              onOpenDonate={onOpenDonate}
              onOpenHotNews={onOpenHotNews}
              isAdminLoggedIn={isAdminLoggedIn}
              onAdminManage={onAdminManage}
            />
          </div>

          {/* Folder-Style White Rounded-Top Category Tabs Flush At Bottom Edge of Banner */}
          <div className="w-full max-w-4xl flex items-end gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none px-0.5 sm:px-2 -mb-px relative z-10">
            {SEARCH_TABS.map((tab) => {
              const TabIcon = tab.icon;
              const isActive = selectedCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabClick(tab.id)}
                  className={`flex items-center gap-1.5 px-4 sm:px-5 py-2.5 sm:py-3 rounded-t-2xl text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white dark:bg-[#131722] text-[#FF5A36] font-bold border-t-2 border-t-[#FF5A36] shadow-[0_-2px_10px_rgba(15,23,42,0.08)] dark:shadow-none'
                      : 'bg-white/92 dark:bg-[#1A2030]/90 text-slate-700 dark:text-slate-200 font-semibold hover:bg-white dark:hover:bg-[#22293D] border-t-2 border-t-transparent'
                  }`}
                >
                  <TabIcon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FF5A36]' : 'text-slate-500 dark:text-slate-400'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
            {onOpenBuyerRequests && (
              <button
                type="button"
                id="hero-looking-for-tab-btn"
                onClick={onOpenBuyerRequests}
                className="flex items-center gap-1.5 px-4 sm:px-5 py-2.5 sm:py-3 rounded-t-2xl text-xs sm:text-sm font-semibold text-[#FF5A36] bg-white/92 dark:bg-[#1A2030]/90 hover:bg-white dark:hover:bg-[#22293D] border-t-2 border-t-transparent transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <MessageSquarePlus className="w-4 h-4 shrink-0" />
                <span>
                  Looking For{openBuyerRequestsCount > 0 ? ` (${openBuyerRequestsCount})` : ''}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* White Search Box & Shortcuts (Clean solid surface on mobile, floating cleanly over desktop backdrop) */}
      <div className="relative max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 pb-4 sm:pb-8 flex flex-col items-center">
        <div className="w-full max-w-4xl bg-white dark:bg-[#131722] ring-1 ring-slate-200/90 dark:ring-white/12 p-2.5 sm:p-3 rounded-b-2xl rounded-tr-none sm:rounded-tr-2xl shadow-[0_14px_38px_-18px_rgba(15,23,42,0.22)] dark:shadow-[0_22px_52px_-20px_rgba(0,0,0,0.85)] flex flex-col gap-2 text-left relative z-0">
          <div className="flex flex-col sm:flex-row items-stretch gap-2">
            <SmartSearchTypeahead
              searchTerm={searchTerm}
              onSearchChange={onSearchChange}
              listings={listings}
              onSelectListing={onSelectListing}
              onSelectCategory={onSelectCategory}
              onSelectLocation={onLocationChange}
              onSubmitSearch={scrollToListings}
            />

            <div className="hidden sm:block w-px bg-slate-200 dark:bg-white/10 my-2 shrink-0" aria-hidden="true" />

            <div className="flex items-center gap-2 bg-slate-50 sm:bg-transparent dark:bg-[#1A2030] sm:dark:bg-transparent px-3 py-2.5 rounded-xl sm:w-44 shrink-0">
              <MapPin className="w-4 h-4 text-[#FF5A36] shrink-0" />
              <select
                value={selectedLocation}
                onChange={(e) => onLocationChange(e.target.value)}
                aria-label="Filter by district"
                className="bg-transparent border-none outline-none text-slate-800 dark:text-white text-xs sm:text-sm w-full cursor-pointer font-medium"
              >
                {DISTRICTS.map((d) => (
                  <option key={d} value={d} className="bg-white dark:bg-[#151822] text-slate-900 dark:text-white">
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* Price Filter Toggle (hidden on phone view) */}
            <button
              type="button"
              onClick={() => setShowPriceFilters((prev) => !prev)}
              aria-expanded={showPriceFilters}
              className={`hidden md:inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                showPriceFilters || minPrice || maxPrice
                  ? 'bg-[#FF5A36]/12 text-[#FF5A36]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>Price</span>
            </button>

            <button
              type="button"
              onClick={scrollToListings}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#FF5A36] hover:bg-[#E04826] text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap active:scale-[0.98]"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span>Search</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                title="Reset Search Filters"
                className="inline-flex items-center justify-center gap-1 px-3 py-2.5 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Reset</span>
              </button>
            )}
          </div>

          {/* Expandable Price Range (desktop/tablet) */}
          {showPriceFilters && (
            <div className="hidden md:flex pt-2 border-t border-slate-200/80 dark:border-white/8 items-center justify-between gap-3 px-2 pb-0.5">
              <div className="flex items-center gap-2 w-60 shrink-0">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold shrink-0">Rs</span>
                <input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => onMinPriceChange(e.target.value)}
                  className="bg-slate-50 dark:bg-[#1A2030] border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white text-xs w-full outline-none focus:border-[#FF5A36] tabular-nums"
                />
                <span className="text-slate-400 text-xs">–</span>
                <input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => onMaxPriceChange(e.target.value)}
                  className="bg-slate-50 dark:bg-[#1A2030] border border-slate-200 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white text-xs w-full outline-none focus:border-[#FF5A36] tabular-nums"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {PRICE_PRESETS.map((p) => {
                  const isSelected = minPrice === p.min && maxPrice === p.max;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        if (isSelected) {
                          onMinPriceChange('');
                          onMaxPriceChange('');
                        } else {
                          onMinPriceChange(p.min);
                          onMaxPriceChange(p.max);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                        isSelected
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-white/8 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/14'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Popular Shortcuts & Background Slide Dots */}
        <div className="mt-3 sm:mt-4 flex flex-col items-center gap-2.5">
          <div className="hidden sm:flex items-center justify-center flex-wrap gap-x-3 gap-y-1 text-xs text-slate-700 dark:text-slate-200">
            <span className="font-semibold text-slate-600 dark:text-slate-400">Popular:</span>
            {['Vehicles', 'Property', 'Phones', 'Cars for Rent', 'Holiday Homes', 'Jobs'].map((label, idx) => (
              <React.Fragment key={label}>
                {idx > 0 && (
                  <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">·</span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleTabClick(label);
                    scrollToListings();
                  }}
                  className="font-semibold text-slate-900 dark:text-white hover:text-[#FF5A36] dark:hover:text-[#FF7A59] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {label}
                </button>
              </React.Fragment>
            ))}
          </div>

          <div className="flex items-center gap-1.5" aria-label="Background theme slides">
            {DEFAULT_LIGHT_BACKGROUNDS.map((bg, idx) => (
              <button
                key={bg.id}
                type="button"
                aria-label={`Show ${bg.name} backdrop`}
                onClick={() => {
                  setPrevBgIndex(activeBgIndex);
                  setActiveBgIndex(idx);
                }}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeBgIndex
                    ? 'w-5 bg-[#FF5A36]'
                    : 'w-1.5 bg-slate-400/50 dark:bg-white/30 hover:bg-slate-600 dark:hover:bg-white/55'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
