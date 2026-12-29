import React, { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Listing } from '../types';
import { DualToneHeading } from './DualToneHeading';
import { ActiveFiltersBar } from './ActiveFiltersBar';
import { isImagePixelWatermarked } from '../utils/watermark';
import {
  isSearchAlreadySaved,
  addSavedSearch,
  removeSavedSearchByCriteria,
  NOTIFICATIONS_UPDATED_EVENT,
} from '../services/notifications';

const InteractiveMapDiscovery = lazy(() =>
  import('./InteractiveMapDiscovery').then((m) => ({ default: m.InteractiveMapDiscovery }))
);
import {
  Star,
  Zap,
  Heart,
  MapPin,
  Clock,
  Eye,
  Inbox,
  ArrowUpDown,
  ShieldCheck,
  Wrench,
  PlusCircle,
  Sparkles,
  RotateCcw,
  Images,
  ArrowLeftRight,
  Film,
  Play,
  LayoutGrid,
  Compass,
  Navigation,
  Car,
  Home,
  Smartphone,
  Briefcase,
  Fuel,
  Tag,
  SlidersHorizontal,
  Check,
  Users,
  Waves,
  Wifi,
  Sun,
  BedDouble,
  Sprout,
  GraduationCap,
  PawPrint,
  HeartHandshake,
  Truck,
  Bell,
  BellRing,
} from 'lucide-react';

interface ListingsSectionProps {
  listings: Listing[];
  sortBy: string;
  onSortChange: (sort: string) => void;
  favorites: string[];
  onToggleFavorite: (adId: string) => void;
  onSelectListing: (listing: Listing) => void;
  isLoading: boolean;
  onOpenPostAd?: () => void;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  currentCategory?: string;
  onSelectCategory?: (category: string) => void;
  compareIds?: string[];
  onToggleCompare?: (listing: Listing) => void;
  viewMode?: 'grid' | 'map';
  onViewModeChange?: (mode: 'grid' | 'map') => void;
  selectedDistrict?: string;
  searchTerm?: string;
  onClearSearch?: () => void;
  minPrice?: string;
  maxPrice?: string;
  onClearPrice?: () => void;
  onClearLocation?: () => void;
  verifiedOnly?: boolean;
  onToggleVerifiedOnly?: () => void;
}

export function formatLKR(amount: number): string {
  return 'Rs ' + Number(amount).toLocaleString('en-LK');
}

const listContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.16,
    },
  },
};

const cardItemVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.16,
      ease: 'easeOut' as const,
    },
  },
};

export const ListingsSection: React.FC<ListingsSectionProps> = ({
  listings,
  sortBy,
  onSortChange,
  favorites,
  onToggleFavorite,
  onSelectListing,
  isLoading,
  onOpenPostAd,
  hasActiveFilters,
  onResetFilters,
  currentCategory = 'All',
  onSelectCategory,
  compareIds = [],
  onToggleCompare,
  viewMode,
  onViewModeChange,
  selectedDistrict,
  searchTerm,
  onClearSearch,
  minPrice,
  maxPrice,
  onClearPrice,
  onClearLocation,
  verifiedOnly = false,
  onToggleVerifiedOnly,
}) => {
  const [localViewMode, setLocalViewMode] = useState<'grid' | 'map'>(viewMode || 'grid');
  const currentViewMode = viewMode !== undefined ? viewMode : localViewMode;

  // Small / Compact Grid (Permanently small to show maximum ads visible)
  const gridDensity = 'compact';

  // Category-Specific Local Filters
  const [fuelFilter, setFuelFilter] = useState<string>('all');
  const [transmissionFilter, setTransmissionFilter] = useState<string>('all');
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState<string>('all');
  const [vehiclePurposeFilter, setVehiclePurposeFilter] = useState<string>('all');
  const [driverOptionFilter, setDriverOptionFilter] = useState<string>('all');

  const [propertyTypeFilter, setPropertyTypeFilter] = useState<string>('all');
  const [bedroomsFilter, setBedroomsFilter] = useState<string>('all');
  const [guestFilter, setGuestFilter] = useState<string>('all');
  const [amenityFilter, setAmenityFilter] = useState<string>('all');

  const [electronicsSubcategoryFilter, setElectronicsSubcategoryFilter] = useState<string>('all');
  const [conditionFilter, setConditionFilter] = useState<string>('all');

  const [jobTypeFilter, setJobTypeFilter] = useState<string>('all');
  const [serviceTradeFilter, setServiceTradeFilter] = useState<string>('all');
  const [serviceModeFilter, setServiceModeFilter] = useState<string>('all');
  const [emergencyOnlyFilter, setEmergencyOnlyFilter] = useState<boolean>(false);

  // Filters for 6 new Sri Lanka marketplace categories
  const [boardingAudienceFilter, setBoardingAudienceFilter] = useState<string>('all');
  const [boardingFeatureFilter, setBoardingFeatureFilter] = useState<string>('all');
  const [autoPartTypeFilter, setAutoPartTypeFilter] = useState<string>('all');
  const [autoPartConditionFilter, setAutoPartConditionFilter] = useState<string>('all');
  const [agricultureTypeFilter, setAgricultureTypeFilter] = useState<string>('all');
  const [weddingServiceFilter, setWeddingServiceFilter] = useState<string>('all');
  const [educationLevelFilter, setEducationLevelFilter] = useState<string>('all');
  const [petCategoryFilter, setPetCategoryFilter] = useState<string>('all');

  const INITIAL_VISIBLE_COUNT = 18;
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_VISIBLE_COUNT);
  const [recentlyViewed, setRecentlyViewed] = useState<Listing[]>([]);
  const [isSearchSaved, setIsSearchSaved] = useState<boolean>(false);
  const [activeTrendFilter, setActiveTrendFilter] = useState<'all' | 'verified' | 'featured'>('all');

  useEffect(() => {
    const syncSavedState = () => {
      setIsSearchSaved(
        isSearchAlreadySaved(currentCategory, selectedDistrict || 'All Sri Lanka', searchTerm || '')
      );
    };
    syncSavedState();
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, syncSavedState);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, syncSavedState);
  }, [currentCategory, selectedDistrict, searchTerm]);

  const handleSaveSearchToggle = () => {
    const cat = currentCategory || 'All';
    const dist = selectedDistrict || 'All Sri Lanka';
    const term = searchTerm || '';
    if (isSearchAlreadySaved(cat, dist, term)) {
      removeSavedSearchByCriteria(cat, dist, term);
      setIsSearchSaved(false);
    } else {
      addSavedSearch({ category: cat, district: dist, searchTerm: term });
      setIsSearchSaved(true);
    }
  };

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('huta_recently_viewed') || '[]');
      if (Array.isArray(stored)) {
        setRecentlyViewed(stored);
      }
    } catch {
      // ignore
    }
  }, [listings]);

  // Reset category filters & pagination when switching main category
  useEffect(() => {
    setFuelFilter('all');
    setTransmissionFilter('all');
    setVehicleTypeFilter('all');
    setVehiclePurposeFilter('all');
    setDriverOptionFilter('all');
    setPropertyTypeFilter('all');
    setBedroomsFilter('all');
    setGuestFilter('all');
    setAmenityFilter('all');
    setElectronicsSubcategoryFilter('all');
    setConditionFilter('all');
    setJobTypeFilter('all');
    setServiceTradeFilter('all');
    setServiceModeFilter('all');
    setEmergencyOnlyFilter(false);
    setBoardingAudienceFilter('all');
    setBoardingFeatureFilter('all');
    setAutoPartTypeFilter('all');
    setAutoPartConditionFilter('all');
    setAgricultureTypeFilter('all');
    setWeddingServiceFilter('all');
    setEducationLevelFilter('all');
    setPetCategoryFilter('all');
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  }, [currentCategory]);

  // Reset pagination when global filters or sort change
  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  }, [selectedDistrict, searchTerm, minPrice, maxPrice, verifiedOnly, sortBy]);

  const hasCategoryFilters = useMemo(() => {
    return (
      fuelFilter !== 'all' ||
      transmissionFilter !== 'all' ||
      vehicleTypeFilter !== 'all' ||
      vehiclePurposeFilter !== 'all' ||
      driverOptionFilter !== 'all' ||
      propertyTypeFilter !== 'all' ||
      bedroomsFilter !== 'all' ||
      guestFilter !== 'all' ||
      amenityFilter !== 'all' ||
      electronicsSubcategoryFilter !== 'all' ||
      conditionFilter !== 'all' ||
      jobTypeFilter !== 'all' ||
      serviceTradeFilter !== 'all' ||
      serviceModeFilter !== 'all' ||
      emergencyOnlyFilter ||
      boardingAudienceFilter !== 'all' ||
      boardingFeatureFilter !== 'all' ||
      autoPartTypeFilter !== 'all' ||
      autoPartConditionFilter !== 'all' ||
      agricultureTypeFilter !== 'all' ||
      weddingServiceFilter !== 'all' ||
      educationLevelFilter !== 'all' ||
      petCategoryFilter !== 'all'
    );
  }, [
    fuelFilter,
    transmissionFilter,
    vehicleTypeFilter,
    vehiclePurposeFilter,
    driverOptionFilter,
    propertyTypeFilter,
    bedroomsFilter,
    guestFilter,
    amenityFilter,
    electronicsSubcategoryFilter,
    conditionFilter,
    jobTypeFilter,
    serviceTradeFilter,
    serviceModeFilter,
    emergencyOnlyFilter,
    boardingAudienceFilter,
    boardingFeatureFilter,
    autoPartTypeFilter,
    autoPartConditionFilter,
    agricultureTypeFilter,
    weddingServiceFilter,
    educationLevelFilter,
    petCategoryFilter,
  ]);

  const resetCategoryFilters = () => {
    setFuelFilter('all');
    setTransmissionFilter('all');
    setVehicleTypeFilter('all');
    setVehiclePurposeFilter('all');
    setDriverOptionFilter('all');
    setPropertyTypeFilter('all');
    setBedroomsFilter('all');
    setGuestFilter('all');
    setAmenityFilter('all');
    setElectronicsSubcategoryFilter('all');
    setConditionFilter('all');
    setJobTypeFilter('all');
    setServiceTradeFilter('all');
    setServiceModeFilter('all');
    setEmergencyOnlyFilter(false);
    setBoardingAudienceFilter('all');
    setBoardingFeatureFilter('all');
    setAutoPartTypeFilter('all');
    setAutoPartConditionFilter('all');
    setAgricultureTypeFilter('all');
    setWeddingServiceFilter('all');
    setEducationLevelFilter('all');
    setPetCategoryFilter('all');
  };

  const displayListings = useMemo(() => {
    return listings.filter((item) => {
      // Vehicles / Motorcycles / Cars for Rent
      if (fuelFilter !== 'all' && item.fuelType && item.fuelType.toLowerCase() !== fuelFilter.toLowerCase()) {
        return false;
      }
      if (transmissionFilter !== 'all' && item.transmission && item.transmission.toLowerCase() !== transmissionFilter.toLowerCase()) {
        return false;
      }
      if (vehicleTypeFilter !== 'all' && item.vehicleType && !item.vehicleType.toLowerCase().includes(vehicleTypeFilter.toLowerCase())) {
        return false;
      }
      if (vehiclePurposeFilter !== 'all') {
        const effectivePurpose = item.vehicleListingType || (item.category === 'Cars for Rent' ? 'For Hire' : 'For Sale');
        if (effectivePurpose.toLowerCase() !== vehiclePurposeFilter.toLowerCase()) {
          return false;
        }
      }
      if (driverOptionFilter !== 'all') {
        const driverHay = `${item.rentalDriverOption || ''} ${item.title || ''} ${item.description || ''}`.toLowerCase();
        if (!driverHay.includes(driverOptionFilter.toLowerCase())) {
          return false;
        }
      }

      // Property & Holiday Homes
      if (propertyTypeFilter !== 'all' && item.propertyType && !item.propertyType.toLowerCase().includes(propertyTypeFilter.toLowerCase())) {
        return false;
      }
      if (bedroomsFilter !== 'all') {
        const b = Number(item.bedrooms) || 0;
        if (bedroomsFilter === '4+' ? b < 4 : b !== Number(bedroomsFilter)) {
          return false;
        }
      }
      if (guestFilter !== 'all') {
        const g = parseInt(String(item.maxGuests || '0'), 10) || 0;
        if (g < Number(guestFilter)) {
          return false;
        }
      }
      if (amenityFilter !== 'all') {
        const itemAmenities = Array.isArray(item.amenities) ? item.amenities.map((a) => a.toLowerCase()) : [];
        const hay = `${item.title || ''} ${item.description || ''}`.toLowerCase();
        if (!itemAmenities.includes(amenityFilter.toLowerCase()) && !hay.includes(amenityFilter.toLowerCase())) {
          return false;
        }
      }

      // Electronics
      if (electronicsSubcategoryFilter !== 'all' && item.electronicsSubcategory && !item.electronicsSubcategory.toLowerCase().includes(electronicsSubcategoryFilter.toLowerCase())) {
        return false;
      }
      if (conditionFilter !== 'all') {
        if (conditionFilter === 'Used') {
          if (item.itemCondition && item.itemCondition === 'Brand New') return false;
        } else {
          if ((item.itemCondition || '').toLowerCase() !== conditionFilter.toLowerCase()) return false;
        }
      }

      // Jobs
      if (jobTypeFilter !== 'all' && item.jobType && !item.jobType.toLowerCase().includes(jobTypeFilter.toLowerCase())) {
        return false;
      }

      // Services
      if (serviceTradeFilter !== 'all' && item.serviceTrade && !item.serviceTrade.toLowerCase().includes(serviceTradeFilter.toLowerCase())) {
        return false;
      }
      if (serviceModeFilter !== 'all') {
        const modeHay = `${item.serviceMode || ''} ${(item.serviceFeatures || []).join(' ')} ${item.title || ''} ${item.description || ''}`.toLowerCase();
        if (!modeHay.includes(serviceModeFilter.toLowerCase())) {
          return false;
        }
      }
      if (emergencyOnlyFilter && !item.isEmergency247) {
        return false;
      }

      // Boardings & Annexes
      if (boardingAudienceFilter !== 'all') {
        const bHay = `${item.title || ''} ${item.description || ''} ${item.propertyType || ''}`.toLowerCase();
        if (boardingAudienceFilter === 'boys' && !/(boy|gent|male|men|bachelor)/.test(bHay)) return false;
        if (boardingAudienceFilter === 'girls' && !/(girl|ladi|female|women|working girl)/.test(bHay)) return false;
        if (boardingAudienceFilter === 'family' && !/(family|couple|married)/.test(bHay)) return false;
        if (boardingAudienceFilter === 'annex' && !/(annex|separate|studio|house)/.test(bHay)) return false;
      }
      if (boardingFeatureFilter !== 'all') {
        const bfHay = `${item.title || ''} ${item.description || ''} ${(item.amenities || []).join(' ')}`.toLowerCase();
        if (!bfHay.includes(boardingFeatureFilter.toLowerCase())) return false;
      }

      // Auto Parts
      if (autoPartTypeFilter !== 'all') {
        const apHay = `${item.title || ''} ${item.description || ''}`.toLowerCase();
        if (autoPartTypeFilter === 'wheels' && !/(alloy|wheel|rim|tyre|tire)/.test(apHay)) return false;
        if (autoPartTypeFilter === 'body' && !/(headlight|lamp|bumper|mirror|body kit|spoiler|grille)/.test(apHay)) return false;
        if (autoPartTypeFilter === 'engine' && !/(engine|battery|hybrid|abs|brake|filter|plug|radiator|suspension)/.test(apHay)) return false;
        if (autoPartTypeFilter === 'audio' && !/(dashcam|android|player|subwoofer|speaker|reverse camera|gps)/.test(apHay)) return false;
      }
      if (autoPartConditionFilter !== 'all') {
        const condHay = `${item.itemCondition || ''} ${item.title || ''} ${item.description || ''}`.toLowerCase();
        if (autoPartConditionFilter === 'reconditioned' && !/(recond|japan|imported|used|original)/.test(condHay)) return false;
        if (autoPartConditionFilter === 'brand new' && !/(brand new|new|sealed)/.test(condHay)) return false;
        if (autoPartConditionFilter === 'used' && !/(used|second|original)/.test(condHay)) return false;
      }

      // Agriculture & Farming
      if (agricultureTypeFilter !== 'all') {
        const agHay = `${item.title || ''} ${item.description || ''}`.toLowerCase();
        if (agricultureTypeFilter === 'machinery' && !/(tractor|harvester|pump|mower|machine|sprayer)/.test(agHay)) return false;
        if (agricultureTypeFilter === 'estate' && !/(tea|coconut|paddy|rubber|land|estate|acre)/.test(agHay)) return false;
        if (agricultureTypeFilter === 'produce' && !/(spice|cinnamon|pepper|rice|harvest|vegetable|fruit|seed)/.test(agHay)) return false;
        if (agricultureTypeFilter === 'nursery' && !/(plant|nursery|fertilizer|compost|pot|grafted)/.test(agHay)) return false;
      }

      // Weddings & Events
      if (weddingServiceFilter !== 'all') {
        const wHay = `${item.title || ''} ${item.description || ''}`.toLowerCase();
        if (weddingServiceFilter === 'bridal' && !/(bridal|kandyan|nilame|saree|dress|makeup|salon)/.test(wHay)) return false;
        if (weddingServiceFilter === 'photo' && !/(photo|video|album|drone|cinemat|shoot)/.test(wHay)) return false;
        if (weddingServiceFilter === 'decor' && !/(poruwa|decor|flower|floral|stage|marquee|tent)/.test(wHay)) return false;
        if (weddingServiceFilter === 'catering' && !/(cater|cake|menu|food|buffet|sweet)/.test(wHay)) return false;
        if (weddingServiceFilter === 'music' && !/(dj|band|music|sound|light|ashtaka)/.test(wHay)) return false;
      }

      // Education & Tuition
      if (educationLevelFilter !== 'all') {
        const eHay = `${item.title || ''} ${item.description || ''}`.toLowerCase();
        if (educationLevelFilter === 'al' && !/(a\/l|a-level|advanced level|combined math|physics|chemistry|bio|commerce)/.test(eHay)) return false;
        if (educationLevelFilter === 'ol' && !/(o\/l|o-level|ordinary level|grade )/.test(eHay)) return false;
        if (educationLevelFilter === 'english' && !/(ielts|english|spoken|pte|toefl|language|korean|japanese)/.test(eHay)) return false;
        if (educationLevelFilter === 'it' && !/(it|coding|python|web|degree|diploma|university|accounting|cima)/.test(eHay)) return false;
        if (educationLevelFilter === 'online' && !/(online|zoom|home visit|individual)/.test(eHay)) return false;
      }

      // Pets & Animals
      if (petCategoryFilter !== 'all') {
        const pHay = `${item.title || ''} ${item.description || ''}`.toLowerCase();
        if (petCategoryFilter === 'dogs' && !/(dog|puppy|puppies|labrador|rottweiler|german shepherd|pomeranian|retriever)/.test(pHay)) return false;
        if (petCategoryFilter === 'cats' && !/(cat|kitten|persian|siamese)/.test(pHay)) return false;
        if (petCategoryFilter === 'fish' && !/(fish|aquarium|tank|koi|arowana|guppy|betta)/.test(pHay)) return false;
        if (petCategoryFilter === 'birds' && !/(bird|parrot|lovebird|cockatiel|macaw|pigeon)/.test(pHay)) return false;
        if (petCategoryFilter === 'supplies' && !/(food|cage|leash|collar|kennel|accessory|accessories)/.test(pHay)) return false;
      }

      if (activeTrendFilter === 'verified' && !item.isVerifiedPro) return false;
      if (activeTrendFilter === 'featured' && !item.isFeatured && !item.isVerifiedPro) return false;

      return true;
    });
  }, [
    listings,
    fuelFilter,
    transmissionFilter,
    vehicleTypeFilter,
    vehiclePurposeFilter,
    driverOptionFilter,
    propertyTypeFilter,
    bedroomsFilter,
    guestFilter,
    amenityFilter,
    electronicsSubcategoryFilter,
    conditionFilter,
    jobTypeFilter,
    serviceTradeFilter,
    serviceModeFilter,
    emergencyOnlyFilter,
    boardingAudienceFilter,
    boardingFeatureFilter,
    autoPartTypeFilter,
    autoPartConditionFilter,
    agricultureTypeFilter,
    weddingServiceFilter,
    educationLevelFilter,
    petCategoryFilter,
    activeTrendFilter,
  ]);

  const handleSwitchView = (mode: 'grid' | 'map') => {
    setLocalViewMode(mode);
    if (onViewModeChange) onViewModeChange(mode);
  };

  const isNewAd = (dateStr: string) => {
    try {
      const created = new Date(dateStr).getTime();
      const now = new Date().getTime();
      return (now - created) / (1000 * 60 * 60 * 24) <= 1.5;
    } catch {
      return false;
    }
  };

  return (
    <section id="marketplace-listings" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8 scroll-mt-20">
      {/* Smart Active Filters Bar with Results Counter & Dismissible Chips */}
      <ActiveFiltersBar
        totalCount={displayListings.length}
        searchTerm={searchTerm}
        onClearSearch={onClearSearch}
        selectedCategory={currentCategory}
        onClearCategory={onSelectCategory ? () => onSelectCategory('All') : undefined}
        selectedLocation={selectedDistrict}
        onClearLocation={onClearLocation}
        minPrice={minPrice}
        maxPrice={maxPrice}
        onClearPrice={onClearPrice}
        verifiedOnly={verifiedOnly}
        onToggleVerifiedOnly={onToggleVerifiedOnly}
        onResetAll={onResetFilters}
        hasActiveFilters={hasActiveFilters}
      />

      {/* Recently Viewed History Strip */}
      {recentlyViewed.length > 0 && currentCategory === 'All' && !searchTerm && !selectedDistrict && (
        <div className="mb-5 p-3.5 sm:p-4 rounded-2xl bg-gray-50/90 dark:bg-[#151822]/90 border border-gray-200/90 dark:border-[#252836]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs sm:text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-orange-100 dark:bg-orange-950/50 text-[#FF5A36] flex items-center justify-center text-xs">
                🕒
              </span>
              <span>Recently viewed</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('huta_recently_viewed');
                setRecentlyViewed([]);
              }}
              className="text-[11px] font-bold text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
            >
              Clear History
            </button>
          </div>

          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none">
            {recentlyViewed.map((item) => (
              <div
                key={`recent-${item.id}`}
                onClick={() => onSelectListing(item)}
                className="group shrink-0 w-36 sm:w-44 bg-white dark:bg-[#1C1F2B] rounded-xl border border-gray-200 dark:border-[#2E3244] overflow-hidden shadow-xs hover:shadow-md hover:border-[#FF5A36] transition-all cursor-pointer flex flex-col"
              >
                <div className="relative w-full aspect-[4/3] bg-gray-100 dark:bg-[#101218] overflow-hidden">
                  <img
                    src={item.image || '/assets/hero_light_bg.jpg'}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  {!isImagePixelWatermarked(item, item.image) && (
                    <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-10">
                      <span className="text-white/40 font-semibold tracking-[0.1em] text-[11px] [text-shadow:0_1px_2px_rgba(0,0,0,0.3)]">
                        huta.lk
                      </span>
                    </div>
                  )}
                </div>
                <div className="p-2 flex flex-col justify-between flex-1">
                  <h4 className="text-[11px] font-bold text-gray-900 dark:text-white line-clamp-1 group-hover:text-[#FF5A36] transition-colors">
                    {item.title}
                  </h4>
                  <div className="mt-0.5 text-xs font-black text-[#FF5A36]">
                    {item.price > 0 ? formatLKR(item.price) : 'Free / Quote'}
                  </div>
                  <div className="text-[10px] text-gray-400 dark:text-gray-500 truncate mt-0.5">
                    {item.location}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Streamlined Segmented Category Strip (hidden on phone view) */}
      <div className="hidden md:flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-4 scrollbar-none border-b border-gray-200/80 dark:border-[#2D303E]">
        {[
          { id: 'All', label: 'All Ads' },
          { id: 'Vehicles', label: 'Vehicles' },
          { id: 'Auto Parts', label: 'Auto Parts' },
          { id: 'Cars for Rent', label: 'Cars for Rent' },
          { id: 'Motorcycles', label: 'Motorcycles' },
          { id: 'Property', label: 'Properties' },
          { id: 'Boardings & Annexes', label: 'Boardings & Annexes' },
          { id: 'Holiday Homes', label: 'Holiday Homes' },
          { id: 'Electronics', label: 'Electronics' },
          { id: 'Agriculture & Farming', label: 'Agriculture' },
          { id: 'Weddings & Events', label: 'Weddings' },
          { id: 'Education & Tuition', label: 'Education' },
          { id: 'Pets & Animals', label: 'Pets & Aquarium' },
          { id: 'Home & Garden', label: 'Home & Garden' },
          { id: 'Antique', label: 'Antique' },
          { id: 'Jobs', label: 'Jobs' },
          { id: 'Services', label: 'Services' },
        ].map((cat) => {
          const isActive = (currentCategory || 'All') === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory && onSelectCategory(cat.id)}
              className={`relative px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'text-white'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230] hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="listings-category-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-[#FF5A36] rounded-xl shadow-xs -z-0"
                />
              )}
              <span className="relative z-10">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Dynamic Category-Specific Filter Bar (Custom Category Fields) */}
      <AnimatePresence initial={false}>
      {(currentCategory === 'Vehicles' ||
        currentCategory === 'Cars for Rent' ||
        currentCategory === 'Motorcycles' ||
        currentCategory === 'Property' ||
        currentCategory === 'Holiday Homes' ||
        currentCategory === 'Electronics' ||
        currentCategory === 'Jobs' ||
        currentCategory === 'Services' ||
        currentCategory === 'Boardings & Annexes' ||
        currentCategory === 'Auto Parts' ||
        currentCategory === 'Agriculture & Farming' ||
        currentCategory === 'Weddings & Events' ||
        currentCategory === 'Education & Tuition' ||
        currentCategory === 'Pets & Animals') && (
        <motion.div
          key={`filters-${currentCategory}`}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="hidden md:block mb-6 p-3.5 bg-gray-50/90 dark:bg-[#151822]/90 rounded-2xl border border-gray-200/90 dark:border-[#252836] space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-gray-800 dark:text-white flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF5A36]" />
              <span>Specific {currentCategory} Filters</span>
              {hasCategoryFilters && (
                <span className="bg-[#FF5A36] text-white text-[10px] font-black px-1.5 py-0.2 rounded-full">
                  Active
                </span>
              )}
            </span>

            {hasCategoryFilters && (
              <button
                type="button"
                onClick={resetCategoryFilters}
                className="text-xs font-bold text-[#FF5A36] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset {currentCategory} Filters</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Vehicles / Motorcycles / Cars for Rent filters */}
            {(currentCategory === 'Vehicles' || currentCategory === 'Motorcycles' || currentCategory === 'Cars for Rent') && (
              <>
                {/* Listing Purpose Filter (For Sale / For Hire) */}
                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                    <Tag className="w-3 h-3 text-[#16803C]" />
                    <span>Option:</span>
                  </span>
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'For Sale', label: 'For Sale' },
                    { id: 'For Hire', label: 'For Hire' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setVehiclePurposeFilter(opt.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        vehiclePurposeFilter === opt.id
                          ? opt.id === 'For Sale'
                            ? 'bg-[#16803C] text-white font-bold shadow-2xs'
                            : opt.id === 'For Hire'
                            ? 'bg-[#9A4D1E] text-white font-bold shadow-2xs'
                            : 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Fuel Filter */}
                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                    <Fuel className="w-3 h-3 text-amber-500" />
                    <span>Fuel:</span>
                  </span>
                  {['all', 'Petrol', 'Diesel', 'Hybrid', 'Electric'].map((fuel) => (
                    <button
                      key={fuel}
                      type="button"
                      onClick={() => setFuelFilter(fuel)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        fuelFilter === fuel
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {fuel === 'all' ? 'All' : fuel}
                    </button>
                  ))}
                </div>

                {/* Transmission Filter */}
                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2">Gear:</span>
                  {['all', 'Automatic', 'Manual'].map((trans) => (
                    <button
                      key={trans}
                      type="button"
                      onClick={() => setTransmissionFilter(trans)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        transmissionFilter === trans
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {trans === 'all' ? 'All' : trans}
                    </button>
                  ))}
                </div>

                {/* Vehicle Body Type */}
                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                    <Car className="w-3 h-3 text-blue-500" />
                    <span>Type:</span>
                  </span>
                  {['all', 'Car', 'SUV', 'Van', 'Three-Wheeler', 'Antique'].map((vtype) => (
                    <button
                      key={vtype}
                      type="button"
                      onClick={() => setVehicleTypeFilter(vtype)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        vehicleTypeFilter === vtype
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {vtype === 'all' ? 'All' : vtype}
                    </button>
                  ))}
                </div>

                {/* Vehicle Condition */}
                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2">Condition:</span>
                  {['all', 'Any', 'Antique', 'Brand New', 'Registered', 'Unregistered'].map((cond) => (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => setConditionFilter(cond)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        conditionFilter === cond
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {cond === 'all' ? 'All' : cond}
                    </button>
                  ))}
                </div>

                {currentCategory === 'Cars for Rent' && (
                  <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2">Driver:</span>
                    {['all', 'Self-Drive', 'With Driver'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setDriverOptionFilter(opt)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                          driverOptionFilter === opt
                            ? 'bg-[#FF5A36] text-white font-bold shadow-2xs'
                            : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                        }`}
                      >
                        {opt === 'all' ? 'All' : opt}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* Property & Holiday Homes filters */}
            {(currentCategory === 'Property' || currentCategory === 'Holiday Homes') && (
              <>
                {currentCategory === 'Property' && (
                  <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                      <Home className="w-3 h-3 text-emerald-500" />
                      <span>Property:</span>
                    </span>
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'House', label: 'Houses' },
                      { id: 'Land', label: 'Lands' },
                      { id: 'Apartment', label: 'Apartments' },
                      { id: 'Commercial', label: 'Commercial' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPropertyTypeFilter(p.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                          propertyTypeFilter === p.id
                            ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                            : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}

                {currentCategory === 'Holiday Homes' && (
                  <>
                    {/* Guests Capacity Filter */}
                    <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                      <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                        <Users className="w-3 h-3 text-emerald-500" />
                        <span>Guests:</span>
                      </span>
                      {[
                        { id: 'all', label: 'Any' },
                        { id: '2', label: '2+' },
                        { id: '4', label: '4+' },
                        { id: '6', label: '6+' },
                        { id: '8', label: '8+' },
                      ].map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setGuestFilter(g.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                            guestFilter === g.id
                              ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>

                    {/* Amenities Filter */}
                    <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] overflow-x-auto scrollbar-none">
                      <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1 shrink-0">
                        <Waves className="w-3 h-3 text-cyan-500" />
                        <span>Amenities:</span>
                      </span>
                      {['all', 'Pool', 'AC', 'Wi-Fi', 'Beachfront', 'Breakfast', 'Mountain View'].map((am) => (
                        <button
                          key={am}
                          type="button"
                          onClick={() => setAmenityFilter(am)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                            amenityFilter === am
                              ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                              : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                          }`}
                        >
                          {am === 'all' ? 'All Stays' : am}
                        </button>
                      ))}
                    </div>

                    {/* Direct Map View for Holiday Homes */}
                    <button
                      type="button"
                      onClick={() => handleSwitchView(currentViewMode === 'map' ? 'grid' : 'map')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                        currentViewMode === 'map'
                          ? 'bg-[#FF5A36] text-white border-[#FF5A36] shadow-xs'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                      }`}
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>{currentViewMode === 'map' ? 'Back to Stay Grid' : 'Explore Stay Map'}</span>
                    </button>
                  </>
                )}

                {/* Bedrooms */}
                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2">Beds:</span>
                  {['all', '1', '2', '3', '4+'].map((beds) => (
                    <button
                      key={beds}
                      type="button"
                      onClick={() => setBedroomsFilter(beds)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        bedroomsFilter === beds
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {beds === 'all' ? 'Any' : `${beds} Beds`}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Electronics filters */}
            {currentCategory === 'Electronics' && (
              <>
                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                    <Smartphone className="w-3 h-3 text-indigo-500" />
                    <span>Device:</span>
                  </span>
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'Phone', label: 'Smartphones' },
                    { id: 'Laptop', label: 'Laptops' },
                    { id: 'TV', label: 'TVs & Audio' },
                    { id: 'Camera', label: 'Cameras' },
                  ].map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setElectronicsSubcategoryFilter(d.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        electronicsSubcategoryFilter === d.id
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2">Condition:</span>
                  {['all', 'Brand New', 'Used'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setConditionFilter(c)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        conditionFilter === c
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {c === 'all' ? 'All' : c}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Jobs filters */}
            {currentCategory === 'Jobs' && (
              <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                  <Briefcase className="w-3 h-3 text-sky-500" />
                  <span>Job Type:</span>
                </span>
                {[
                  { id: 'all', label: 'All' },
                  { id: 'Full-time', label: 'Full-time' },
                  { id: 'Part-time', label: 'Part-time' },
                  { id: 'Remote', label: 'Remote / WFH' },
                  { id: 'Contract', label: 'Contract' },
                ].map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => setJobTypeFilter(j.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      jobTypeFilter === j.id
                        ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                    }`}
                  >
                    {j.label}
                  </button>
                ))}
              </div>
            )}

            {/* Services filters */}
            {currentCategory === 'Services' && (
              <>
                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836]">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                    <Wrench className="w-3 h-3 text-blue-500" />
                    <span>Trade:</span>
                  </span>
                  {[
                    { id: 'all', label: 'All Trades' },
                    { id: 'AC Repair', label: 'AC Repair' },
                    { id: 'Plumbing', label: 'Plumbing' },
                    { id: 'Electrician', label: 'Electrician' },
                    { id: 'Cleaning', label: 'Cleaning' },
                    { id: 'Automotive', label: 'Automotive' },
                  ].map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => setServiceTradeFilter(tr.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        serviceTradeFilter === tr.id
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {tr.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2">Visit Mode:</span>
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'Home Visit', label: 'Home Visit' },
                    { id: 'Workshop', label: 'Workshop' },
                    { id: 'Remote', label: 'Remote / Online' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setServiceModeFilter(m.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        serviceModeFilter === m.id
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setEmergencyOnlyFilter(!emergencyOnlyFilter)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                    emergencyOnlyFilter
                      ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                      : 'bg-white dark:bg-[#151822] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-[#252836] hover:bg-amber-50 dark:hover:bg-amber-950/30'
                  }`}
                >
                  <span>⚡ 24/7 Emergency Only</span>
                  {emergencyOnlyFilter && <Check className="w-3 h-3" />}
                </button>
              </>
            )}

            {/* Boardings & Annexes filters */}
            {currentCategory === 'Boardings & Annexes' && (
              <>
                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                    <BedDouble className="w-3 h-3 text-sky-500" />
                    <span>For:</span>
                  </span>
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'boys', label: 'Boys / Gents' },
                    { id: 'girls', label: 'Girls / Ladies' },
                    { id: 'family', label: 'Family / Couples' },
                    { id: 'annex', label: 'Separate Annex' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBoardingAudienceFilter(opt.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        boardingAudienceFilter === opt.id
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2">Features:</span>
                  {['all', 'Furnished', 'AC', 'Attached', 'Wi-Fi', 'Parking'].map((feat) => (
                    <button
                      key={feat}
                      type="button"
                      onClick={() => setBoardingFeatureFilter(feat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        boardingFeatureFilter === feat
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {feat === 'all' ? 'Any' : feat === 'Attached' ? 'Attached Bath' : feat}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Auto Parts filters */}
            {currentCategory === 'Auto Parts' && (
              <>
                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                    <Wrench className="w-3 h-3 text-amber-500" />
                    <span>Part Type:</span>
                  </span>
                  {[
                    { id: 'all', label: 'All Parts' },
                    { id: 'wheels', label: 'Alloys & Tyres' },
                    { id: 'body', label: 'Body & Lights' },
                    { id: 'engine', label: 'Engine & Battery' },
                    { id: 'audio', label: 'Dashcam & Audio' },
                  ].map((pt) => (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => setAutoPartTypeFilter(pt.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        autoPartTypeFilter === pt.id
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                  <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2">Condition:</span>
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'reconditioned', label: 'Reconditioned' },
                    { id: 'brand new', label: 'Brand New' },
                    { id: 'used', label: 'Used' },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setAutoPartConditionFilter(c.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        autoPartConditionFilter === c.id
                          ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                          : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Agriculture & Farming filters */}
            {currentCategory === 'Agriculture & Farming' && (
              <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                  <Sprout className="w-3 h-3 text-emerald-500" />
                  <span>Focus:</span>
                </span>
                {[
                  { id: 'all', label: 'All Farming' },
                  { id: 'machinery', label: 'Tractors & Machinery' },
                  { id: 'estate', label: 'Tea & Coconut Estates' },
                  { id: 'produce', label: 'Spices & Harvest' },
                  { id: 'nursery', label: 'Plants & Fertilizer' },
                ].map((ag) => (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => setAgricultureTypeFilter(ag.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      agricultureTypeFilter === ag.id
                        ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                    }`}
                  >
                    {ag.label}
                  </button>
                ))}
              </div>
            )}

            {/* Weddings & Events filters */}
            {currentCategory === 'Weddings & Events' && (
              <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                  <HeartHandshake className="w-3 h-3 text-rose-500" />
                  <span>Wedding Service:</span>
                </span>
                {[
                  { id: 'all', label: 'All Services' },
                  { id: 'bridal', label: 'Bridal & Kandyan' },
                  { id: 'photo', label: 'Photo & Video' },
                  { id: 'decor', label: 'Poruwa & Decor' },
                  { id: 'catering', label: 'Catering & Cake' },
                  { id: 'music', label: 'DJ & Live Band' },
                ].map((wd) => (
                  <button
                    key={wd.id}
                    type="button"
                    onClick={() => setWeddingServiceFilter(wd.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      weddingServiceFilter === wd.id
                        ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                    }`}
                  >
                    {wd.label}
                  </button>
                ))}
              </div>
            )}

            {/* Education & Tuition filters */}
            {currentCategory === 'Education & Tuition' && (
              <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                  <GraduationCap className="w-3 h-3 text-indigo-500" />
                  <span>Level / Mode:</span>
                </span>
                {[
                  { id: 'all', label: 'All Classes' },
                  { id: 'al', label: 'GCE A/L' },
                  { id: 'ol', label: 'GCE O/L' },
                  { id: 'english', label: 'IELTS & Languages' },
                  { id: 'it', label: 'IT & Degrees' },
                  { id: 'online', label: 'Online / Home Visit' },
                ].map((ed) => (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => setEducationLevelFilter(ed.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      educationLevelFilter === ed.id
                        ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                    }`}
                  >
                    {ed.label}
                  </button>
                ))}
              </div>
            )}

            {/* Pets & Animals filters */}
            {currentCategory === 'Pets & Animals' && (
              <div className="flex items-center gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-200 dark:border-[#252836] flex-wrap">
                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 px-2 flex items-center gap-1">
                  <PawPrint className="w-3 h-3 text-teal-500" />
                  <span>Pet / Category:</span>
                </span>
                {[
                  { id: 'all', label: 'All Pets' },
                  { id: 'dogs', label: 'Dogs & Puppies' },
                  { id: 'cats', label: 'Cats & Kittens' },
                  { id: 'fish', label: 'Aquarium & Fish' },
                  { id: 'birds', label: 'Birds & Exotic' },
                  { id: 'supplies', label: 'Food & Cages' },
                ].map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => setPetCategoryFilter(pt.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      petCategoryFilter === pt.id
                        ? 'bg-[#181920] dark:bg-[#FF5A36] text-white font-bold shadow-2xs'
                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                    }`}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Modern Trending & Intent Bar (hidden on phone view) */}
      <div className="hidden md:flex mb-4 items-center gap-2 overflow-x-auto pb-1 no-scrollbar text-xs">
        <span className="text-gray-500 dark:text-gray-400 font-bold shrink-0 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-[#FF5A36]" />
          <span>Trending & Intent:</span>
        </span>
        {[
          { label: '🔥 All Active Deals', filter: 'all' },
          { label: '⭐ Verified Pro Sellers', filter: 'verified' },
          { label: '⚡ Top Featured Ads', filter: 'featured' },
        ].map((pill, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setActiveTrendFilter(pill.filter as any)}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer border ${
              activeTrendFilter === pill.filter
                ? 'bg-[#FF5A36] text-white border-[#FF5A36] shadow-xs'
                : 'bg-white dark:bg-[#151822] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:border-[#FF5A36]/50'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Section Header */}
      <motion.div
        initial={{ opacity: 0, y: -5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-3 border-b border-gray-200 dark:border-[#2D303E]"
      >
        <div>
          {currentCategory && currentCategory !== 'All' && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#FF5A36]/10 text-[#FF5A36] text-xs font-semibold border border-[#FF5A36]/25 mb-1.5">
              <span>Category: {currentCategory}</span>
              <button
                type="button"
                onClick={() => onSelectCategory && onSelectCategory('All')}
                className="ml-1 text-[#FF5A36] hover:text-[#111217] dark:hover:text-white transition-colors cursor-pointer text-xs font-bold"
                title="View All Ads"
              >
                ✕
              </button>
            </div>
          )}
          <DualToneHeading
            as="h2"
            size="lg"
            theme="auto"
            primaryText={currentCategory && currentCategory !== 'All' ? `${currentCategory}` : "Available"}
            accentText={
              currentCategory && currentCategory !== 'All'
                ? ['in Sri Lanka', 'Verified Deals', 'Latest Listings']
                : ['Advertisements', 'Verified Ads', 'Classified Deals']
            }
            animationType="rotate"
            rotationInterval={4200}
            align="left"
            showUnderline={false}
            subtitle={
              currentCategory && currentCategory !== 'All'
                ? `Explore verified ${currentCategory.toLowerCase()} listings with direct seller contact`
                : "Verified marketplace listings with seller telephone & direct WhatsApp"
            }
            id="listings-dual-tone-heading"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* Save Search Alert Button */}
          <button
            type="button"
            onClick={handleSaveSearchToggle}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
              isSearchSaved
                ? 'bg-[#FF5A36] text-white border-[#FF5A36] shadow-xs'
                : 'bg-white dark:bg-[#151822] text-gray-700 dark:text-gray-200 border-gray-200 dark:border-white/10 hover:border-[#FF5A36]/50'
            }`}
            title="Save this search and get instant alerts for new matching ads"
          >
            {isSearchSaved ? (
              <BellRing className="w-3.5 h-3.5" />
            ) : (
              <Bell className="w-3.5 h-3.5 text-[#FF5A36]" />
            )}
            <span>{isSearchSaved ? 'Search Saved' : 'Save Search'}</span>
          </button>

          {/* View Mode Toggle: Grid vs Map */}
          <div className="flex items-center bg-gray-100 dark:bg-[#181920] p-1 rounded-xl border border-gray-200 dark:border-white/10 text-xs font-semibold">
            <button
              type="button"
              onClick={() => handleSwitchView('grid')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                currentViewMode === 'grid'
                  ? 'bg-white dark:bg-[#2A2E3D] text-gray-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid View</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchView('map')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer relative ${
                currentViewMode === 'map'
                  ? 'bg-[#FF5A36] text-white shadow-2xs font-semibold'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-current" />
              <span>Map & Near Me</span>
              <span className="text-[11px] bg-emerald-600 text-white font-semibold px-1.5 py-0.5 rounded-md">
                Live
              </span>
            </button>
          </div>

          {/* Verified Sellers Toolbar Toggle */}
          {onToggleVerifiedOnly && (
            <button
              type="button"
              onClick={onToggleVerifiedOnly}
              aria-pressed={verifiedOnly}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                verifiedOnly
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-[#151822] text-gray-700 dark:text-gray-200 border-gray-200 dark:border-white/10 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-400'
              }`}
              title="Show ads from verified sellers only"
            >
              <ShieldCheck className={`w-3.5 h-3.5 ${verifiedOnly ? 'text-white' : 'text-emerald-500'}`} />
              <span>Verified</span>
            </button>
          )}

          <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-medium tabular-nums">
            Showing <strong className="text-gray-900 dark:text-white font-semibold">{displayListings.length}</strong> ad(s)
          </span>

          <div className="flex items-center gap-1.5 bg-white dark:bg-[#151822] border border-gray-200 dark:border-white/10 rounded-xl px-2.5 py-1.5 text-xs sm:text-sm text-gray-700 dark:text-gray-200">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort listings"
              className="bg-transparent border-none outline-none font-medium text-gray-700 dark:text-gray-200 cursor-pointer"
            >
              <option value="recommended" className="bg-white dark:bg-[#151822] text-gray-900 dark:text-white">Recommended (Featured)</option>
              <option value="newest" className="bg-white dark:bg-[#151822] text-gray-900 dark:text-white">Newest First</option>
              <option value="price-asc" className="bg-white dark:bg-[#151822] text-gray-900 dark:text-white">Price: Low to High</option>
              <option value="price-desc" className="bg-white dark:bg-[#151822] text-gray-900 dark:text-white">Price: High to Low</option>
              <option value="views" className="bg-white dark:bg-[#151822] text-gray-900 dark:text-white">Most Viewed</option>
            </select>
          </div>
        </div>
      </motion.div>

      {/* Conditional: Interactive Map View vs Standard Grid */}
      {currentViewMode === 'map' ? (
        <Suspense
          fallback={
            <div className="w-full h-[420px] rounded-2xl bg-gray-100 dark:bg-[#151822] border border-gray-200 dark:border-[#252836] flex items-center justify-center text-sm font-semibold text-gray-500 dark:text-gray-400">
              Loading Sri Lanka Interactive Map...
            </div>
          }
        >
          <InteractiveMapDiscovery
            listings={displayListings}
            onSelectListing={onSelectListing}
            initialCategory={currentCategory}
            initialDistrict={selectedDistrict}
          />
        </Suspense>
      ) : isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 sm:gap-3.5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
            <div key={i} className="bg-white dark:bg-[#151822] rounded-2xl border border-gray-200 dark:border-white/10 overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-gray-200 dark:bg-gray-800 w-full" />
              <div className="p-3 space-y-2">
                <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded w-1/3" />
                <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-4/5" />
                <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : displayListings.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="text-center py-14 px-6 bg-white dark:bg-[#151822] rounded-3xl border border-dashed border-gray-300 dark:border-[#252836] shadow-xs max-w-2xl mx-auto transition-colors"
        >
          {(hasActiveFilters || hasCategoryFilters) ? (
            <>
              <Inbox className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-gray-800 dark:text-white">No advertisements match your filters</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-md mx-auto">
                We couldn't find any listings matching your active filters. Try adjusting your search keyword, category, or district.
              </p>
              {/* Smart Suggestion Chips */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                {searchTerm && onClearSearch && (
                  <button
                    type="button"
                    onClick={onClearSearch}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-orange-50 dark:bg-orange-950/40 text-[#FF5A36] border border-orange-200 dark:border-orange-500/30 font-bold rounded-xl text-xs hover:bg-orange-100 dark:hover:bg-orange-900/40 transition-colors cursor-pointer shadow-xs"
                  >
                    <span>Clear Search "{searchTerm}"</span>
                  </button>
                )}
                {(minPrice || maxPrice) && onClearPrice && (
                  <button
                    type="button"
                    onClick={onClearPrice}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 font-bold rounded-xl text-xs hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors cursor-pointer shadow-xs"
                  >
                    <span>Remove Price Filter</span>
                  </button>
                )}
                {selectedDistrict && selectedDistrict !== 'All Sri Lanka' && onClearLocation && (
                  <button
                    type="button"
                    onClick={onClearLocation}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 font-bold rounded-xl text-xs hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer shadow-xs"
                  >
                    <span>Search All Sri Lanka</span>
                  </button>
                )}
                {hasCategoryFilters && (
                  <button
                    type="button"
                    onClick={resetCategoryFilters}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FF5A36] hover:bg-[#E04826] text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-xs"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear {currentCategory} Filters</span>
                  </button>
                )}
                {onResetFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      resetCategoryFilters();
                      onResetFilters();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 dark:bg-[#1E2230] hover:bg-gray-200 dark:hover:bg-[#2A2E3D] text-gray-700 dark:text-gray-300 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset All Filters</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="w-14 h-14 rounded-2xl bg-orange-50 dark:bg-orange-950/40 text-[#FF5A36] mx-auto flex items-center justify-center mb-4">
                <Sparkles className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-black text-gray-900 dark:text-white tracking-tight">
                Fresh Marketplace Launch
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-300 mt-2 max-w-md mx-auto leading-relaxed font-medium">
                The marketplace is live, clean, and ready! Be the first seller to list your vehicle, property, electronics, or trade service across Sri Lanka.
              </p>
              {onOpenPostAd && (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenPostAd}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#FF5A36] hover:bg-[#E04826] text-white font-extrabold rounded-2xl text-sm shadow-md hover:shadow-lg transition-all cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Post The First Advertisement</span>
                  </button>
                </div>
              )}
            </>
          )}
        </motion.div>
      ) : (
        <motion.div
          variants={listContainerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 sm:gap-3.5"
        >
          {displayListings.slice(0, visibleCount).map((item) => {
            const isFav = favorites.includes(item.id);
            const isCompared = compareIds?.includes(item.id) || false;
            const isNew = isNewAd(item.date);

            return (
              <motion.div
                key={item.id}
                variants={cardItemVariants}
                onClick={() => onSelectListing(item)}
                className="group bg-white dark:bg-[#151822] rounded-2xl border border-gray-200 dark:border-white/10 hover:border-[#FF5A36]/75 dark:hover:border-[#FF5A36] overflow-hidden shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col relative"
              >
                {/* Single Primary Status Tag on Top Left */}
                {(() => {
                  if (item.availabilityStatus === 'sold') {
                    return (
                      <div className="absolute top-2.5 left-2.5 z-10">
                        <span className="inline-flex items-center bg-rose-600 text-white text-[11px] font-semibold px-2 py-0.5 rounded-lg">
                          Sold
                        </span>
                      </div>
                    );
                  }
                  if (item.availabilityStatus === 'reserved') {
                    return (
                      <div className="absolute top-2.5 left-2.5 z-10">
                        <span className="inline-flex items-center bg-amber-500 text-white text-[11px] font-semibold px-2 py-0.5 rounded-lg">
                          Reserved
                        </span>
                      </div>
                    );
                  }
                  if (
                    item.category === 'Vehicles' ||
                    item.category === 'Motorcycles' ||
                    item.category === 'Cars for Rent'
                  ) {
                    const vehiclePurpose =
                      item.vehicleListingType ||
                      (item.category === 'Cars for Rent' ? 'For Hire' : 'For Sale');
                    const isHire = vehiclePurpose === 'For Hire';
                    return (
                      <div className="absolute top-2.5 left-2.5 z-10">
                        <span
                          className={`inline-flex items-center gap-1 text-white text-[11px] font-semibold px-2 py-0.5 rounded-lg ${
                            isHire ? 'bg-[#9A4D1E]' : 'bg-[#16803C]'
                          }`}
                        >
                          {isHire ? (
                            <Truck className="w-3 h-3 shrink-0" />
                          ) : (
                            <Tag className="w-3 h-3 shrink-0" />
                          )}
                          <span>{isHire ? 'For Hire' : 'For Sale'}</span>
                        </span>
                      </div>
                    );
                  }
                  if (item.isFeatured) {
                    return (
                      <div className="absolute top-2.5 left-2.5 z-10">
                        <span className="inline-flex items-center gap-1 bg-[#FF5A36] text-white text-[11px] font-semibold px-2 py-0.5 rounded-lg">
                          <Star className="w-3 h-3 fill-current" />
                          <span>Featured</span>
                        </span>
                      </div>
                    );
                  }
                  if (item.isVerifiedPro) {
                    return (
                      <div className="absolute top-2.5 left-2.5 z-10">
                        <span className="inline-flex items-center gap-1 bg-emerald-600 text-white text-[11px] font-semibold px-2 py-0.5 rounded-lg">
                          <ShieldCheck className="w-3 h-3" />
                          <span>Verified</span>
                        </span>
                      </div>
                    );
                  }
                  if (item.videoUrl) {
                    return (
                      <div className="absolute top-2.5 left-2.5 z-10">
                        <span className="inline-flex items-center gap-1 bg-purple-700/90 text-white text-[11px] font-semibold px-2 py-0.5 rounded-lg backdrop-blur-xs">
                          <Film className="w-3 h-3 text-purple-200" />
                          <span>Video</span>
                        </span>
                      </div>
                    );
                  }
                  if (item.isEmergency247) {
                    return (
                      <div className="absolute top-2.5 left-2.5 z-10">
                        <span className="inline-flex items-center bg-amber-500 text-white text-[11px] font-semibold px-2 py-0.5 rounded-lg">
                          24/7
                        </span>
                      </div>
                    );
                  }
                  if (isNew) {
                    return (
                      <div className="absolute top-2.5 left-2.5 z-10">
                        <span className="inline-flex items-center gap-1 bg-blue-600 text-white text-[11px] font-semibold px-2 py-0.5 rounded-lg">
                          <Zap className="w-3 h-3 fill-current" />
                          <span>New</span>
                        </span>
                      </div>
                    );
                  }
                  return null;
                })()}

                {/* Top Action Buttons (Compare & Favorite) */}
                <div className="absolute z-10 flex items-center gap-1.5 top-2.5 right-2.5">
                  {onToggleCompare && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleCompare(item);
                      }}
                      title={isCompared ? 'Remove from compare' : 'Compare this ad'}
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        isCompared
                          ? 'bg-[#FF5A36] text-white shadow-sm ring-2 ring-white'
                          : 'bg-black/45 text-white hover:bg-black/65 backdrop-blur-xs'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(item.id);
                    }}
                    title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      isFav
                        ? 'bg-rose-50 text-rose-600 shadow-sm'
                        : 'bg-black/45 text-white hover:bg-black/65 backdrop-blur-xs'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>

                {/* Uniform Aspect-Ratio Card Media */}
                <div className="w-full aspect-[4/3] overflow-hidden bg-gray-100 dark:bg-[#101218] relative">
                  {item.videoUrl ? (
                    <div className="w-full h-full relative">
                      <video
                        src={item.videoUrl}
                        muted
                        playsInline
                        loop
                        autoPlay
                        preload="metadata"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />
                      <div className="absolute bottom-2 left-2 bg-purple-950/85 backdrop-blur-xs text-purple-200 border border-purple-400/40 text-[11px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1 pointer-events-none">
                        <Play className="w-3 h-3 fill-current text-purple-300" />
                        <span>Video</span>
                      </div>
                    </div>
                  ) : (
                    <img
                      src={item.image || '/assets/hero_light_bg.jpg'}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        if (!target.dataset.fallbackApplied) {
                          target.dataset.fallbackApplied = '1';
                          target.src = '/assets/hero_light_bg.jpg';
                        }
                      }}
                    />
                  )}
                  {item.images && item.images.length > 1 && !item.videoUrl && (
                    <div className="absolute bottom-2 right-2 bg-black/65 backdrop-blur-xs text-white text-[11px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1 pointer-events-none tabular-nums">
                      <Images className="w-3 h-3" />
                      <span>{item.images.length}</span>
                    </div>
                  )}
                  {!item.videoUrl && !isImagePixelWatermarked(item, item.image) && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-10"
                    >
                      <span className="text-white/40 font-semibold tracking-[0.12em] text-sm sm:text-base [text-shadow:0_1px_3px_rgba(0,0,0,0.28),0_0_1px_rgba(15,23,42,0.3)]">
                        huta.lk
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className={`flex-1 flex flex-col justify-between ${gridDensity === 'compact' ? 'p-3' : 'p-4'}`}>
                  <div>
                    <span className="text-[11px] font-semibold text-[#FF5A36] uppercase tracking-wider line-clamp-1">
                      {item.serviceTrade || item.category}
                    </span>
                    <h3
                      className={`font-semibold text-gray-900 dark:text-white line-clamp-2 leading-snug group-hover:text-[#FF5A36] transition-colors mt-1 ${
                        gridDensity === 'compact' ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
                      }`}
                    >
                      {item.title}
                    </h3>

                    {/* Clean Unboxed Typographic Specification Highlights */}
                    {(() => {
                      const specs: string[] = [];
                      if (item.serviceExperience) specs.push(item.serviceExperience);
                      if (item.serviceMode) specs.push(item.serviceMode.split('/')[0].trim());
                      if (item.rentalDriverOption) specs.push(item.rentalDriverOption);
                      if (item.vehicleYear) specs.push(String(item.vehicleYear));
                      if (item.fuelType) specs.push(item.fuelType);
                      if (item.propertyType) specs.push(item.propertyType.split(' ')[0]);
                      if (item.maxGuests !== undefined && item.maxGuests !== '') specs.push(`${item.maxGuests} Guests`);
                      if (item.bedrooms !== undefined && item.bedrooms !== '') specs.push(`${item.bedrooms} Beds`);
                      if (Array.isArray(item.amenities) && item.amenities.length > 0) {
                        specs.push(...item.amenities.slice(0, 2));
                      }
                      if (item.electronicsSubcategory) specs.push(item.electronicsSubcategory.split(' ')[0]);
                      if (item.itemCondition) specs.push(item.itemCondition);
                      const visibleSpecs = specs.filter(Boolean).slice(0, 3);
                      if (visibleSpecs.length === 0) return null;
                      return (
                        <p className="mt-1 text-[11px] sm:text-xs font-medium text-gray-500 dark:text-gray-400 truncate tabular-nums">
                          {visibleSpecs.join(' · ')}
                        </p>
                      );
                    })()}
                    <div
                      className={`font-bold text-[#111217] dark:text-white tabular-nums mt-1.5 ${
                        gridDensity === 'compact' ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
                      }`}
                    >
                      {item.category === 'Services' && item.pricingType === 'quote' ? (
                        'Quote on Request'
                      ) : item.category === 'Services' && item.pricingType === 'hourly' ? (
                        `${formatLKR(item.price)}/hr`
                      ) : item.category === 'Services' && item.pricingType === 'starting_at' ? (
                        `From ${formatLKR(item.price)}`
                      ) : item.pricingType === 'per_weekend' ? (
                        <span>
                          {formatLKR(item.price)}
                          <span className="text-[11px] sm:text-xs font-medium text-gray-500 dark:text-gray-400 ml-1">/ wknd</span>
                        </span>
                      ) : item.pricingType === 'per_night' || item.category === 'Holiday Homes' ? (
                        <span>
                          {formatLKR(item.price)}
                          <span className="text-[11px] sm:text-xs font-medium text-emerald-700 dark:text-emerald-400 ml-1">/ night</span>
                        </span>
                      ) : item.pricingType === 'monthly' || item.category === 'Boardings & Annexes' ? (
                        <span>
                          {formatLKR(item.price)}
                          <span className="text-[11px] sm:text-xs font-medium text-[#FF5A36] ml-1">/ month</span>
                        </span>
                      ) : item.pricingType === 'daily' || (item.category === 'Cars for Rent' && item.pricingType !== 'fixed' && item.pricingType !== 'monthly') ? (
                        <span>
                          {formatLKR(item.price)}
                          <span className="text-[11px] sm:text-xs font-medium text-[#FF5A36] ml-1">/ day</span>
                        </span>
                      ) : (
                        formatLKR(item.price)
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2.5 border-t border-gray-100 dark:border-[#252836] text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-medium text-gray-600 dark:text-gray-300 truncate max-w-[58%]">
                        <MapPin className="w-3 h-3 text-[#FF5A36] shrink-0" />
                        <span className="truncate">{item.location}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-gray-400 dark:text-gray-500 shrink-0">
                        <Clock className="w-3 h-3" />
                        <span>{item.date}</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-gray-400 dark:text-gray-500 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3 h-3" />
                        <span>{item.views || 0} views</span>
                      </span>
                      {item.sellerRating ? (
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>{item.sellerRating.toFixed(1)}</span>
                        </span>
                      ) : (
                        <span className="font-medium text-gray-500 dark:text-gray-400 truncate max-w-[50%]">
                          {item.userId === 'system' ? 'Verified' : 'HUTA Member'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* Clean Load More Pagination so lower homepage sections remain easily discoverable */}
      {currentViewMode === 'grid' && !isLoading && displayListings.length > visibleCount && (
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + 18)}
            className="px-6 py-2.5 rounded-xl bg-white dark:bg-[#151822] hover:bg-gray-50 dark:hover:bg-[#1E2230] text-gray-900 dark:text-white border border-gray-200 dark:border-white/15 text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            Load More Ads ({displayListings.length - visibleCount} remaining)
          </button>
          <button
            type="button"
            onClick={() => setVisibleCount(displayListings.length)}
            className="px-4 py-2.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 hover:bg-orange-100 dark:hover:bg-orange-950/50 text-[#FF5A36] border border-[#FF5A36]/25 text-xs font-semibold transition-colors cursor-pointer"
          >
            Show All ({displayListings.length})
          </button>
        </div>
      )}
    </section>
  );
};
