import React, { useMemo, useState, useEffect } from 'react';
import {
  RotateCcw,
  ArrowRight,
  Flame,
  Car,
  Home,
  KeyRound,
  Palmtree,
  Smartphone,
  Wrench,
  Briefcase,
  Laptop,
  ShoppingBag,
  Shirt,
  Sparkles,
  Cog,
  BedDouble,
  Sprout,
  Heart,
  GraduationCap,
  PawPrint,
  Gem,
  Landmark,
  Tag,
} from 'lucide-react';
import { Listing, HotNewsArticle } from '../types';
import catAntiqueImg from '../assets/images/cat_antique_3d_1796309393529.jpg';

const HOT_NEWS_ICON_SRC = '/assets/categories/hot_news_sri_lanka.jpg';

const CATEGORY_FALLBACK_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Vehicles: Car,
  Property: Home,
  'Cars for Rent': KeyRound,
  'Holiday Homes': Palmtree,
  Phones: Smartphone,
  Services: Wrench,
  Jobs: Briefcase,
  Computers: Laptop,
  "Women's": ShoppingBag,
  "Men's": Shirt,
  Beauty: Sparkles,
  'Auto Parts': Cog,
  'Boardings & Annexes': BedDouble,
  'Agriculture & Farming': Sprout,
  'Weddings & Events': Heart,
  'Education & Tuition': GraduationCap,
  'Pets & Animals': PawPrint,
  Luxury: Gem,
  Antique: Landmark,
};

export interface CategoryGridProps {
  currentCategory: string;
  onSelectCategory: (category: string, query?: string) => void;
  listings: Listing[];
  onViewAllCategories?: () => void;
  hotNewsArticles?: HotNewsArticle[];
  isLoadingHotNews?: boolean;
  onOpenHotNews?: () => void;
}

export interface CategoryItem {
  key: string;
  label: string;
  image: string;
  fallbackImage?: string;
  searchQuery?: string;
  targetCategory?: string;
  isNew?: boolean;
}

// Unified modern 3D studio icon categories — served from permanent unhashed paths for reliable mobile/PWA caching
export const CATEGORIES_ITEMS: CategoryItem[] = [
  {
    key: 'Vehicles',
    label: 'Vehicles',
    image: '/assets/categories/cat_vehicles_3d.jpg',
    fallbackImage: '/assets/categories/vehicles.png',
    targetCategory: 'Vehicles',
  },
  {
    key: 'Property',
    label: 'Property',
    image: '/assets/categories/cat_property_3d.jpg',
    fallbackImage: '/assets/categories/property.png',
    targetCategory: 'Property',
  },
  {
    key: 'Cars for Rent',
    label: 'Cars for Rent',
    image: '/assets/categories/cars_for_rent.jpg',
    fallbackImage: '/assets/categories/vehicles.png',
    targetCategory: 'Cars for Rent',
    isNew: true,
  },
  {
    key: 'Holiday Homes',
    label: 'Holiday Homes',
    image: '/assets/categories/holiday_homes.jpg',
    fallbackImage: '/assets/categories/property.png',
    targetCategory: 'Holiday Homes',
    isNew: true,
  },
  {
    key: 'Phones',
    label: 'Phones',
    image: '/assets/categories/cat_phones_3d.jpg',
    fallbackImage: '/assets/categories/phones.png',
    targetCategory: 'Phones',
    searchQuery: 'phone',
  },
  {
    key: 'Services',
    label: 'Services',
    image: '/assets/categories/cat_services_3d.jpg',
    fallbackImage: '/assets/categories/services.png',
    targetCategory: 'Services',
  },
  {
    key: 'Jobs',
    label: 'Jobs',
    image: '/assets/categories/cat_jobs_3d.jpg',
    fallbackImage: '/assets/categories/jobs.png',
    targetCategory: 'Jobs',
  },
  {
    key: 'Computers',
    label: 'Computers',
    image: '/assets/categories/cat_computers_3d.jpg',
    fallbackImage: '/assets/categories/computers.png',
    targetCategory: 'Computers',
    searchQuery: 'computer',
  },
  {
    key: "Women's",
    label: "Women's",
    image: '/assets/categories/cat_womens_3d.jpg',
    fallbackImage: '/assets/categories/womens.png',
    targetCategory: "Women's",
    searchQuery: 'women',
  },
  {
    key: "Men's",
    label: "Men's",
    image: '/assets/categories/cat_mens_3d.jpg',
    fallbackImage: '/assets/categories/mens.png',
    targetCategory: "Men's",
    searchQuery: 'men',
  },
  {
    key: 'Beauty',
    label: 'Beauty',
    image: '/assets/categories/cat_beauty_3d.jpg',
    fallbackImage: '/assets/categories/beauty.png',
    targetCategory: 'Beauty',
    searchQuery: 'beauty',
  },
  {
    key: 'Auto Parts',
    label: 'Auto Parts',
    image: '/assets/categories/cat_auto_parts.jpg',
    fallbackImage: '/assets/categories/vehicles.png',
    targetCategory: 'Auto Parts',
    isNew: true,
  },
  {
    key: 'Boardings & Annexes',
    label: 'Boardings & Annexes',
    image: '/assets/categories/cat_boardings.jpg',
    fallbackImage: '/assets/categories/property.png',
    targetCategory: 'Boardings & Annexes',
    isNew: true,
  },
  {
    key: 'Agriculture & Farming',
    label: 'Agriculture',
    image: '/assets/categories/cat_agriculture.jpg',
    targetCategory: 'Agriculture & Farming',
    isNew: true,
  },
  {
    key: 'Weddings & Events',
    label: 'Weddings',
    image: '/assets/categories/cat_weddings.jpg',
    targetCategory: 'Weddings & Events',
    isNew: true,
  },
  {
    key: 'Education & Tuition',
    label: 'Education',
    image: '/assets/categories/cat_education.jpg',
    targetCategory: 'Education & Tuition',
    isNew: true,
  },
  {
    key: 'Pets & Animals',
    label: 'Pets & Aquarium',
    image: '/assets/categories/cat_pets.jpg',
    targetCategory: 'Pets & Animals',
    isNew: true,
  },
  {
    key: 'Luxury',
    label: 'Luxury',
    image: '/assets/categories/cat_luxury_3d.jpg',
    fallbackImage: '/assets/categories/luxury.png',
    targetCategory: 'Luxury',
    searchQuery: 'gem',
  },
  {
    key: 'Antique',
    label: 'Antique',
    image: catAntiqueImg,
    targetCategory: 'Antique',
    isNew: true,
  },
];

export const CategoryGrid: React.FC<CategoryGridProps> = ({
  currentCategory,
  onSelectCategory,
  listings,
  onViewAllCategories,
  hotNewsArticles = [],
  isLoadingHotNews = false,
  onOpenHotNews,
}) => {
  const [liveNewsIndex, setLiveNewsIndex] = useState(0);
  const [imageOverrides, setImageOverrides] = useState<Record<string, string>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [hotNewsFailed, setHotNewsFailed] = useState(false);
  const liveSlides = useMemo(() => hotNewsArticles.slice(0, 8), [hotNewsArticles]);

  useEffect(() => {
    if (liveSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setLiveNewsIndex((prev) => (prev + 1) % liveSlides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [liveSlides.length]);

  const currentLiveHeadline = liveSlides[liveNewsIndex % Math.max(1, liveSlides.length)];
  // Calculate live ads count per category accurately
  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    CATEGORIES_ITEMS.forEach((c) => {
      map[c.key] = 0;
    });

    listings.forEach((item) => {
      if (item.status && item.status !== 'approved') return;
      const cat = (item.category || '').toLowerCase();
      const title = (item.title || '').toLowerCase();
      const desc = (item.description || '').toLowerCase();

      // Vehicles
      if (cat.includes('vehicle') || cat.includes('car') || cat.includes('motorcycle')) {
        map['Vehicles'] = (map['Vehicles'] || 0) + 1;
      }
      // Property
      if (cat.includes('property') || cat.includes('land') || cat.includes('house') || cat.includes('apartment')) {
        map['Property'] = (map['Property'] || 0) + 1;
      }
      // Phones
      if (cat.includes('phone') || title.includes('phone') || title.includes('iphone') || title.includes('samsung') || title.includes('redmi')) {
        map['Phones'] = (map['Phones'] || 0) + 1;
      }
      // Women's
      if (cat.includes('fashion') && (title.includes('women') || title.includes('dress') || title.includes('saree') || title.includes('frock') || desc.includes('women'))) {
        map["Women's"] = (map["Women's"] || 0) + 1;
      } else if (cat.includes('fashion') && !title.includes('men')) {
        map["Women's"] = (map["Women's"] || 0) + 1;
      }
      // Services
      if (cat.includes('service') || cat.includes('repair') || cat.includes('maintenance')) {
        map['Services'] = (map['Services'] || 0) + 1;
      }
      // Computers
      if (cat.includes('electronic') && (title.includes('laptop') || title.includes('computer') || title.includes('macbook') || title.includes('pc') || desc.includes('computer'))) {
        map['Computers'] = (map['Computers'] || 0) + 1;
      } else if (cat.includes('electronic') && !title.includes('phone')) {
        map['Computers'] = (map['Computers'] || 0) + 1;
      }
      // Jobs
      if (cat.includes('job') || cat.includes('career') || cat.includes('vacancy')) {
        map['Jobs'] = (map['Jobs'] || 0) + 1;
      }
      // Men's
      if (cat.includes('fashion') && (title.includes('men') || title.includes('shirt') || title.includes('suit') || title.includes('trouser') || desc.includes('men'))) {
        map["Men's"] = (map["Men's"] || 0) + 1;
      }
      // Beauty
      if (cat.includes('beauty') || title.includes('beauty') || title.includes('cosmetic') || title.includes('salon') || desc.includes('cosmetic')) {
        map['Beauty'] = (map['Beauty'] || 0) + 1;
      }
      // Luxury
      if (cat.includes('luxury') || title.includes('gem') || title.includes('gold') || title.includes('sapphire') || title.includes('jewelry') || title.includes('watch') || desc.includes('gem')) {
        map['Luxury'] = (map['Luxury'] || 0) + 1;
      }
      // Holiday Homes
      if (
        cat.includes('holiday') ||
        cat.includes('vacation') ||
        (item.propertyType || '').toLowerCase().includes('holiday') ||
        (item.propertyType || '').toLowerCase().includes('villa') ||
        title.includes('holiday home') ||
        title.includes('holiday villa') ||
        title.includes('bungalow') ||
        title.includes('cabana') ||
        title.includes('villa') ||
        title.includes('resort') ||
        desc.includes('holiday home')
      ) {
        map['Holiday Homes'] = (map['Holiday Homes'] || 0) + 1;
      }
      // Cars for Rent
      if (
        cat === 'cars for rent' ||
        cat.includes('car rental') ||
        cat.includes('rent a car') ||
        ((cat.includes('vehicle') || cat.includes('car')) &&
          (title.includes('for rent') ||
            title.includes('rent a car') ||
            title.includes('self drive') ||
            title.includes('self-drive') ||
            title.includes('per day') ||
            desc.includes('rent a car') ||
            item.pricingType === 'daily' ||
            item.pricingType === 'monthly'))
      ) {
        map['Cars for Rent'] = (map['Cars for Rent'] || 0) + 1;
      }
      // Auto Parts
      if (
        cat.includes('auto part') ||
        cat.includes('spare part') ||
        title.includes('alloy wheel') ||
        title.includes('tyre') ||
        title.includes('tire') ||
        title.includes('dashcam') ||
        title.includes('car battery') ||
        title.includes('headlight') ||
        title.includes('body kit') ||
        title.includes('spare part')
      ) {
        map['Auto Parts'] = (map['Auto Parts'] || 0) + 1;
      }
      // Boardings & Annexes
      if (
        cat.includes('boarding') ||
        cat.includes('annex') ||
        title.includes('boarding') ||
        title.includes('annex') ||
        title.includes('hostel') ||
        title.includes('shared room') ||
        desc.includes('boarding') ||
        desc.includes('annex')
      ) {
        map['Boardings & Annexes'] = (map['Boardings & Annexes'] || 0) + 1;
      }
      // Agriculture & Farming
      if (
        cat.includes('agriculture') ||
        cat.includes('farming') ||
        title.includes('tractor') ||
        title.includes('tea estate') ||
        title.includes('coconut') ||
        title.includes('paddy') ||
        title.includes('spice') ||
        title.includes('nursery') ||
        title.includes('fertilizer')
      ) {
        map['Agriculture & Farming'] = (map['Agriculture & Farming'] || 0) + 1;
      }
      // Weddings & Events
      if (
        cat.includes('wedding') ||
        cat.includes('event') ||
        title.includes('wedding') ||
        title.includes('bridal') ||
        title.includes('kandyan') ||
        title.includes('poruwa') ||
        title.includes('photography') ||
        title.includes('catering') ||
        title.includes('dj')
      ) {
        map['Weddings & Events'] = (map['Weddings & Events'] || 0) + 1;
      }
      // Education & Tuition
      if (
        cat.includes('education') ||
        cat.includes('tuition') ||
        title.includes('tuition') ||
        title.includes('a/l') ||
        title.includes('o/l') ||
        title.includes('ielts') ||
        title.includes('spoken english') ||
        title.includes('textbook')
      ) {
        map['Education & Tuition'] = (map['Education & Tuition'] || 0) + 1;
      }
      // Pets & Animals
      if (
        cat.includes('pet') ||
        cat.includes('animal') ||
        cat.includes('aquarium') ||
        title.includes('puppy') ||
        title.includes('kitten') ||
        title.includes('aquarium') ||
        title.includes('bird cage') ||
        title.includes('labrador') ||
        title.includes('persian cat')
      ) {
        map['Pets & Animals'] = (map['Pets & Animals'] || 0) + 1;
      }
      // Antique
      if (
        cat.includes('antique') ||
        cat.includes('collectible') ||
        title.includes('antique') ||
        title.includes('vintage') ||
        title.includes('heirloom') ||
        title.includes('gramophone') ||
        title.includes('brassware') ||
        desc.includes('antique')
      ) {
        map['Antique'] = (map['Antique'] || 0) + 1;
      }
    });

    return map;
  }, [listings]);

  const handleCategoryClick = (cat: CategoryItem) => {
    onSelectCategory(cat.targetCategory || cat.key, cat.searchQuery);
    setTimeout(() => {
      const el = document.getElementById('marketplace-listings');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 40);
  };

  const isAnyCategoryActive = currentCategory !== 'All';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-5 border-b border-slate-200/70 dark:border-white/8">
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-baseline gap-2.5">
          <h2
            id="categories-dual-tone-heading"
            className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Explore <span className="text-[#FF5A36]">Categories</span>
          </h2>
          {isAnyCategoryActive && (
            <button
              type="button"
              onClick={() => onSelectCategory('All', '')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF5A36] hover:text-[#E04826] transition-colors cursor-pointer whitespace-nowrap"
              title="Reset category filter"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear {currentCategory}</span>
            </button>
          )}
        </div>

        {onViewAllCategories && (
          <button
            type="button"
            id="view-all-categories-banner-btn"
            onClick={onViewAllCategories}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-[#FF5A36] dark:hover:text-[#FF7A59] transition-colors cursor-pointer group whitespace-nowrap"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </button>
        )}
      </div>

      {/* Responsive Multi-Row Category Grid */}
      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2 sm:gap-3">
        {CATEGORIES_ITEMS.map((cat) => {
          const isActive =
            currentCategory.toLowerCase() === cat.key.toLowerCase() ||
            currentCategory.toLowerCase() === (cat.targetCategory || '').toLowerCase();
          const count = counts[cat.key] || 0;

          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => handleCategoryClick(cat)}
              className={`flex flex-col items-center text-center cursor-pointer select-none group p-2 rounded-2xl transition-all duration-150 ${
                isActive
                  ? 'bg-[#FF5A36]/10 dark:bg-[#FF5A36]/15 ring-1 ring-[#FF5A36]/55'
                  : 'hover:bg-slate-100/90 dark:hover:bg-white/[0.05]'
              }`}
              title={`Browse ${cat.label} (${count} ads)`}
            >
              <div
                className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white dark:bg-[#191E2C] dark:bg-[radial-gradient(circle_at_center,rgba(216,223,235,0.92)_0%,rgba(122,135,156,0.58)_58%,rgba(25,30,44,0.98)_100%)] overflow-hidden mb-1.5 transition-transform duration-200 flex items-center justify-center ${
                  isActive
                    ? 'ring-2 ring-[#FF5A36] ring-offset-2 ring-offset-[#F8FAFC] dark:ring-offset-[#0B0C10]'
                    : 'ring-1 ring-slate-200/80 dark:ring-white/10 group-hover:-translate-y-0.5'
                }`}
              >
                {failedImages[cat.key] ? (
                  (() => {
                    const FallbackIcon = CATEGORY_FALLBACK_ICONS[cat.key] || Tag;
                    return <FallbackIcon className="w-5 h-5 sm:w-6 sm:h-6 text-[#FF5A36]" />;
                  })()
                ) : (
                  <img
                    src={imageOverrides[cat.key] || cat.image}
                    alt={cat.label}
                    className="w-full h-full object-cover dark:mix-blend-multiply dark:contrast-[1.06] dark:brightness-[1.05] group-hover:scale-105 transition-transform duration-200 ease-out select-none pointer-events-none"
                    loading="eager"
                    decoding="async"
                    onError={() => {
                      if (cat.fallbackImage && imageOverrides[cat.key] !== cat.fallbackImage) {
                        setImageOverrides((prev) => ({
                          ...prev,
                          [cat.key]: cat.fallbackImage!,
                        }));
                      } else {
                        setFailedImages((prev) => ({
                          ...prev,
                          [cat.key]: true,
                        }));
                      }
                    }}
                  />
                )}
              </div>

              <span
                className={`text-[11px] sm:text-xs font-semibold leading-tight text-center transition-colors line-clamp-1 max-w-full ${
                  isActive
                    ? 'text-[#FF5A36] dark:text-[#FF7A59]'
                    : 'text-slate-800 dark:text-slate-100 group-hover:text-[#FF5A36] dark:group-hover:text-[#FF7A59]'
                }`}
              >
                {cat.label}
              </span>

              <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                {count}
              </span>
            </button>
          );
        })}

        {/* Live Sri Lanka Hot News Tile */}
        {onOpenHotNews && (
          <button
            type="button"
            onClick={onOpenHotNews}
            className="flex flex-col items-center text-center cursor-pointer select-none group p-2 rounded-2xl hover:bg-red-50/80 dark:hover:bg-red-500/10 transition-all duration-150"
            title={currentLiveHeadline ? currentLiveHeadline.title : 'Live Sri Lanka Hot News'}
          >
            <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-red-600 overflow-hidden mb-1.5 ring-1 ring-red-500/30 group-hover:-translate-y-0.5 transition-transform duration-200 flex items-center justify-center">
              {hotNewsFailed ? (
                <Flame className="w-6 h-6 text-white" />
              ) : (
                <img
                  src={HOT_NEWS_ICON_SRC}
                  alt="Hot News"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  onError={() => setHotNewsFailed(true)}
                />
              )}
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white animate-pulse" />
            </div>
            <span className="text-[11px] sm:text-xs font-semibold leading-tight text-red-600 dark:text-red-400 line-clamp-1 max-w-full">
              Hot News
            </span>
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 mt-0.5">
              {isLoadingHotNews ? 'Loading' : liveSlides.length > 0 ? 'Live' : 'Read'}
            </span>
          </button>
        )}
      </div>
    </section>
  );
};
