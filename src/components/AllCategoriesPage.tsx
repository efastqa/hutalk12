import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Search,
  Wrench,
  Sparkles,
  Truck,
  Wind,
  ShieldAlert,
  HardHat,
  PartyPopper,
  GraduationCap,
  Shirt,
  HeartPulse,
  Scale,
  Dog,
  Laptop,
  Plane,
  Car,
  CarFront,
  Cog,
  KeyRound,
  TreePalm,
  PawPrint,
  Bike,
  Smartphone,
  Home,
  Sofa,
  Briefcase,
  PackageCheck,
  ChevronRight,
  Landmark,
  Gem,
  Droplets,
  Zap,
  Hammer,
  Camera,
  Sun,
  Video,
  Package,
  Flame,
  Sprout,
  BedDouble,
} from 'lucide-react';
import { Listing } from '../types';

interface AllCategoriesPageProps {
  onBack: () => void;
  onSelectCategory: (category: string, query?: string) => void;
  onOpenHotNews?: () => void;
  listings: Listing[];
}

interface ServiceItem {
  id: string;
  name: string;
  categoryFilter: string;
  icon: React.ElementType;
  gradient: string;
  iconColor: string;
  badge?: string;
}

const SERVICES_LIST: ServiceItem[] = [
  {
    id: 'automotive',
    name: 'Automotive Services',
    categoryFilter: 'Services',
    icon: Car,
    gradient: 'from-amber-50 to-orange-50 border-amber-200/60',
    iconColor: 'text-amber-600',
  },
  {
    id: 'cleaning',
    name: 'Cleaning Services',
    categoryFilter: 'Services',
    icon: Sparkles,
    gradient: 'from-sky-50 to-blue-50 border-sky-200/60',
    iconColor: 'text-sky-600',
  },
  {
    id: 'moving',
    name: 'Furniture Moving',
    categoryFilter: 'Services',
    icon: Truck,
    gradient: 'from-amber-50 to-yellow-50 border-amber-200/60',
    iconColor: 'text-amber-700',
  },
  {
    id: 'ac_repair',
    name: 'AC Repair',
    categoryFilter: 'Services',
    icon: Wind,
    gradient: 'from-cyan-50 to-teal-50 border-cyan-200/60',
    iconColor: 'text-cyan-600',
  },
  {
    id: 'pest_control',
    name: 'Pest Control',
    categoryFilter: 'Services',
    icon: ShieldAlert,
    gradient: 'from-emerald-50 to-green-50 border-emerald-200/60',
    iconColor: 'text-emerald-600',
  },
  {
    id: 'maintenance',
    name: 'Maintenance Services',
    categoryFilter: 'Services',
    icon: HardHat,
    gradient: 'from-yellow-50 to-amber-50 border-yellow-200/60',
    iconColor: 'text-yellow-600',
  },
  {
    id: 'events',
    name: 'Events Services',
    categoryFilter: 'Services',
    icon: PartyPopper,
    gradient: 'from-pink-50 to-rose-50 border-pink-200/60',
    iconColor: 'text-pink-600',
  },
  {
    id: 'education',
    name: 'Education & Coaching',
    categoryFilter: 'Services',
    icon: GraduationCap,
    gradient: 'from-indigo-50 to-violet-50 border-indigo-200/60',
    iconColor: 'text-indigo-600',
  },
  {
    id: 'fashion',
    name: 'Fashion & Styling',
    categoryFilter: 'Fashion & Preloved',
    icon: Shirt,
    gradient: 'from-red-50 to-rose-50 border-red-200/60',
    iconColor: 'text-red-600',
  },
  {
    id: 'wellness',
    name: 'Health & Wellness',
    categoryFilter: 'Services',
    icon: HeartPulse,
    gradient: 'from-teal-50 to-emerald-50 border-teal-200/60',
    iconColor: 'text-teal-600',
  },
  {
    id: 'legal',
    name: 'Legal & Consultancy',
    categoryFilter: 'Services',
    icon: Scale,
    gradient: 'from-amber-50 to-orange-50 border-amber-200/60',
    iconColor: 'text-amber-800',
  },
  {
    id: 'pets',
    name: 'Pet Services',
    categoryFilter: 'Services',
    icon: Dog,
    gradient: 'from-blue-50 to-indigo-50 border-blue-200/60',
    iconColor: 'text-blue-600',
  },
  {
    id: 'tech',
    name: 'Tech Services',
    categoryFilter: 'Electronics',
    icon: Laptop,
    gradient: 'from-slate-50 to-gray-100 border-slate-200/60',
    iconColor: 'text-slate-700',
  },
  {
    id: 'travel',
    name: 'Travel & Transport',
    categoryFilter: 'Services',
    icon: Plane,
    gradient: 'from-sky-50 to-cyan-50 border-sky-200/60',
    iconColor: 'text-sky-700',
  },
  {
    id: 'home_land',
    name: 'Home & Land Services',
    categoryFilter: 'Property',
    icon: Landmark,
    gradient: 'from-emerald-50 to-teal-50 border-emerald-200/60',
    iconColor: 'text-emerald-700',
    badge: 'Popular',
  },
  {
    id: 'gemstones',
    name: 'Gemstones & Jewelry',
    categoryFilter: 'Services',
    icon: Gem,
    gradient: 'from-blue-50 to-sky-50 border-blue-200/60',
    iconColor: 'text-blue-600',
    badge: 'Popular',
  },
  {
    id: 'plumbing',
    name: 'Plumbing Services',
    categoryFilter: 'Services',
    icon: Droplets,
    gradient: 'from-cyan-50 to-sky-50 border-cyan-200/60',
    iconColor: 'text-cyan-600',
  },
  {
    id: 'electrical',
    name: 'Electrical & Wiring',
    categoryFilter: 'Services',
    icon: Zap,
    gradient: 'from-yellow-50 to-amber-50 border-yellow-200/60',
    iconColor: 'text-amber-600',
  },
  {
    id: 'carpentry',
    name: 'Carpentry & Woodwork',
    categoryFilter: 'Services',
    icon: Hammer,
    gradient: 'from-orange-50 to-amber-50 border-orange-200/60',
    iconColor: 'text-orange-700',
  },
  {
    id: 'cctv',
    name: 'CCTV & Security',
    categoryFilter: 'Services',
    icon: Camera,
    gradient: 'from-slate-50 to-gray-100 border-slate-200/60',
    iconColor: 'text-slate-700',
  },
  {
    id: 'solar',
    name: 'Solar & Power',
    categoryFilter: 'Services',
    icon: Sun,
    gradient: 'from-amber-50 to-yellow-50 border-amber-200/60',
    iconColor: 'text-amber-500',
  },
  {
    id: 'photography',
    name: 'Photography & Video',
    categoryFilter: 'Services',
    icon: Video,
    gradient: 'from-purple-50 to-pink-50 border-purple-200/60',
    iconColor: 'text-purple-600',
  },
  {
    id: 'delivery',
    name: 'Delivery & Courier',
    categoryFilter: 'Services',
    icon: Package,
    gradient: 'from-emerald-50 to-teal-50 border-emerald-200/60',
    iconColor: 'text-emerald-600',
  },
  {
    id: 'beauty_bridal',
    name: 'Beauty & Bridal',
    categoryFilter: 'Services',
    icon: Wrench,
    gradient: 'from-rose-50 to-pink-50 border-rose-200/60',
    iconColor: 'text-rose-600',
  },
];

const CLASSIFIEDS_LIST = [
  { id: 'vehicles', name: 'Vehicles & Cars', categoryFilter: 'Vehicles', icon: CarFront, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/50' },
  { id: 'auto-parts', name: 'Auto Parts & Spare Parts', categoryFilter: 'Auto Parts', icon: Cog, color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-950/50', isNew: true },
  { id: 'cars-for-rent', name: 'Cars for Rent', categoryFilter: 'Cars for Rent', icon: KeyRound, color: 'text-[#FF5A36]', bg: 'bg-orange-50 dark:bg-orange-950/50', isNew: true },
  { id: 'motorcycles', name: 'Motorcycles & Bikes', categoryFilter: 'Motorcycles', icon: Bike, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/50' },
  { id: 'property', name: 'Property & Houses', categoryFilter: 'Property', icon: Home, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/50' },
  { id: 'boardings', name: 'Boardings, Annexes & Hostels', categoryFilter: 'Boardings & Annexes', icon: BedDouble, color: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-950/50', isNew: true },
  { id: 'holiday-homes', name: 'Holiday Homes & Villas', categoryFilter: 'Holiday Homes', icon: TreePalm, color: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-950/50', isNew: true },
  { id: 'electronics', name: 'Electronics & Mobiles', categoryFilter: 'Electronics', icon: Smartphone, color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-50 dark:bg-violet-950/50' },
  { id: 'agriculture', name: 'Agriculture, Tea & Spices', categoryFilter: 'Agriculture & Farming', icon: Sprout, color: 'text-green-600 dark:text-green-400', bg: 'bg-green-50 dark:bg-green-950/50', isNew: true },
  { id: 'weddings', name: 'Weddings, Bridal & Events', categoryFilter: 'Weddings & Events', icon: PartyPopper, color: 'text-pink-600 dark:text-pink-400', bg: 'bg-pink-50 dark:bg-pink-950/50', isNew: true },
  { id: 'education', name: 'Education, Tuition & Courses', categoryFilter: 'Education & Tuition', icon: GraduationCap, color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/50', isNew: true },
  { id: 'pets', name: 'Pets & Aquarium', categoryFilter: 'Pets & Animals', icon: PawPrint, color: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/50', isNew: true },
  { id: 'furniture', name: 'Home & Furniture', categoryFilter: 'Home & Garden', icon: Sofa, color: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-950/50' },
  { id: 'antique', name: 'Antiques & Collectibles', categoryFilter: 'Antique', icon: Landmark, color: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/50', isNew: true },
  { id: 'preloved', name: 'Preloved & Fashion', categoryFilter: 'Fashion & Preloved', icon: PackageCheck, color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-950/50' },
  { id: 'jobs', name: 'Jobs & Careers', categoryFilter: 'Jobs', icon: Briefcase, color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/50' },
];

export const AllCategoriesPage: React.FC<AllCategoriesPageProps> = ({
  onBack,
  onSelectCategory,
  onOpenHotNews,
  listings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  // Calculate live item counts per category
  const categoryCounts = listings.reduce((acc, item) => {
    if (item.status === 'approved') {
      acc[item.category] = (acc[item.category] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);

  const filteredServices = SERVICES_LIST.filter((srv) =>
    srv.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredClassifieds = CLASSIFIEDS_LIST.filter((cls) =>
    cls.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCategoryClick = (categoryFilter: string, searchKeyword?: string) => {
    onSelectCategory(categoryFilter, searchKeyword);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0C10] text-[#181920] dark:text-[#F8FAFC] pb-28 animate-in fade-in duration-200 transition-colors">
      {/* 1. Top Header Bar */}
      <header className="sticky top-0 z-30 bg-white dark:bg-[#0C0E14] text-gray-900 dark:text-white border-b border-gray-200 dark:border-[#22242F] shadow-xs transition-colors">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between">
          <button
            type="button"
            id="categories-back-btn"
            onClick={onBack}
            className="flex items-center gap-2 p-1.5 -ml-2 rounded-xl text-gray-800 dark:text-white hover:bg-gray-100 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-6 h-6 stroke-[2.5]" />
            <span className="font-bold text-lg sm:text-xl tracking-tight">All Categories</span>
          </button>

          <span className="text-xs text-[#FF5A36] font-bold hidden sm:inline">
            HUTA.LK
          </span>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-7">
        {/* Quick Search in Categories */}
        <div className="relative">
          <Search className="w-5 h-5 text-gray-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            id="category-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search categories & services..."
            className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white dark:bg-[#151822] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 border border-gray-200 dark:border-[#252836] shadow-sm text-sm focus:border-[#0A2540] dark:focus:border-[#FF5A36] focus:ring-2 focus:ring-[#0A2540]/10 dark:focus:ring-[#FF5A36]/20 outline-none transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-3 text-xs text-gray-500 dark:text-gray-300 hover:text-gray-700 dark:hover:text-white bg-gray-100 dark:bg-white/10 rounded-full px-2 py-1 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {/* 2. Top Classifieds & Preloved Section */}
        {filteredClassifieds.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-bold text-[#0A2540] dark:text-white">
                Classifieds & Preloved
              </h2>
              <span className="text-xs text-gray-400 dark:text-gray-500">Sri Lanka</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {filteredClassifieds.map((cat) => {
                const Icon = cat.icon;
                const count = categoryCounts[cat.categoryFilter] || 0;
                return (
                  <motion.div
                    key={cat.id}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handleCategoryClick(cat.categoryFilter)}
                    className="relative bg-white dark:bg-[#151822] rounded-2xl p-4 border border-gray-100 dark:border-[#252836] shadow-sm hover:shadow-md dark:hover:border-[#FF5A36]/40 cursor-pointer transition-all flex items-center gap-3 group"
                  >
                    {'isNew' in cat && cat.isNew && (
                      <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#FF5A36] to-amber-500 text-white text-[9px] font-black uppercase tracking-wider shadow-xs">
                        New
                      </span>
                    )}
                    <div className={`w-11 h-11 rounded-xl ${cat.bg} ${cat.color} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-gray-800 dark:text-gray-100 truncate group-hover:text-[#FF5A36] transition-colors pr-8">
                        {cat.name}
                      </p>
                      <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">
                        {count} {count === 1 ? 'Ad' : 'Ads'}
                      </p>
                    </div>
                  </motion.div>
                );
              })}

              {onOpenHotNews && !searchQuery.trim() && (
                <motion.div
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={onOpenHotNews}
                  className="relative bg-white dark:bg-[#151822] rounded-2xl p-4 border border-rose-200/70 dark:border-rose-500/30 shadow-sm hover:shadow-md cursor-pointer transition-all flex items-center gap-3 group"
                >
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-rose-600 to-[#FF5A36] text-white text-[9px] font-black uppercase tracking-wider shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    <span>Live</span>
                  </span>
                  <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-gray-800 dark:text-gray-100 truncate group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors pr-10">
                      Hot News
                    </p>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      Sri Lanka Live
                    </p>
                  </div>
                </motion.div>
              )}
            </div>
          </section>
        )}

        {/* 3. Services Grid Section */}
        {filteredServices.length > 0 && (
          <section className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-bold text-[#0A2540] dark:text-white">
                Services
              </h2>
              <span className="text-xs text-gray-400 dark:text-gray-500">Professional Directory</span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-4 gap-3 sm:gap-4">
              {filteredServices.map((service) => {
                const Icon = service.icon;
                const matchCount = listings.filter(
                  (l) =>
                    l.status === 'approved' &&
                    (l.category.toLowerCase() === 'services' || l.serviceTrade?.toLowerCase() === service.name.toLowerCase()) &&
                    (l.title.toLowerCase().includes(service.name.toLowerCase()) ||
                     l.description.toLowerCase().includes(service.name.toLowerCase()) ||
                     l.serviceTrade?.toLowerCase().includes(service.name.toLowerCase()))
                ).length;

                return (
                  <motion.div
                    key={service.id}
                    whileHover={{ y: -4, scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleCategoryClick('Services', service.name)}
                    className="flex flex-col items-center text-center cursor-pointer group relative"
                  >
                    {/* Squircle container with dark mode support */}
                    <div
                      className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#151822] border border-gray-100 dark:border-[#252836] shadow-[0_4px_16px_rgba(0,0,0,0.06)] flex items-center justify-center p-3 relative group-hover:shadow-lg transition-all group-hover:border-blue-100 dark:group-hover:border-[#FF5A36]/40 bg-gradient-to-b ${service.gradient} dark:from-[#181C28] dark:to-[#12151E]`}
                    >
                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/85 dark:bg-white/10 backdrop-blur-sm flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform">
                        <Icon className={`w-7 h-7 sm:w-8 sm:h-8 ${service.iconColor} stroke-[1.75]`} />
                      </div>

                      {matchCount > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 bg-[#FF5A36] text-white text-[9px] font-black px-1.5 py-0.5 rounded-full shadow-xs">
                          {matchCount}
                        </span>
                      )}
                    </div>

                    {/* Category Label underneath */}
                    <span className="text-[11px] sm:text-xs font-semibold text-gray-700 dark:text-gray-200 group-hover:text-[#0A2540] dark:group-hover:text-[#FF5A36] mt-2 max-w-[100px] sm:max-w-[110px] leading-tight line-clamp-2 transition-colors">
                      {service.name}
                    </span>
                    <span className="text-[10px] text-gray-400 dark:text-gray-500 group-hover:text-[#FF5A36] mt-0.5 transition-colors">
                      {matchCount > 0 ? `${matchCount} Available` : 'Browse & Quote'}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </section>
        )}

        {/* Need custom help banner */}
        <div className="mt-8 p-5 bg-gradient-to-r from-[#0A2540] to-[#143B64] text-white rounded-3xl shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="font-extrabold text-base sm:text-lg">Are you a service provider?</h3>
            <p className="text-xs text-blue-200">
              Post your business or service ad on HUTA for free and reach thousands across Sri Lanka.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCategoryClick('Services')}
            className="px-5 py-2.5 bg-[#FF5A36] hover:bg-[#E04826] text-white font-bold rounded-xl text-xs sm:text-sm whitespace-nowrap shadow-md active:scale-95 transition-all flex items-center gap-1.5"
          >
            <span>Browse All Services</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
