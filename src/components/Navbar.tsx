import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  Plus,
  MapPin,
  User as UserIcon,
  LayoutGrid,
  Download,
} from 'lucide-react';
import { ViewTab, User } from '../types';
import { ThemeToggle } from './ThemeToggle';
import { NotificationCenter } from './NotificationCenter';
import { motion } from 'motion/react';

interface NavbarProps {
  currentTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  onSelectCategory?: (category: string) => void;
  onOpenPostAd?: () => void;
  onOpenUserAuth?: () => void;
  onOpenAppStore?: () => void;
  onOpenVisitSriLanka?: () => void;
  isVisitSriLankaActive?: boolean;
  onOpenSociety?: () => void;
  isSocietyActive?: boolean;
  currentUser?: User | { name?: string; fullname?: string; username?: string; email?: string } | null;
  selectedLocation?: string;
  onLocationChange?: (location: string) => void;
  activeCategory?: string;
  myAdsCount?: number;
  onOpenListingById?: (listingId: string) => void;
}

const DISTRICTS_POPULAR = [
  'All Sri Lanka',
  'Colombo',
  'Gampaha',
  'Kandy',
  'Galle',
  'Kalutara',
  'Kurunegala',
  'Jaffna',
];

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  onSelectCategory,
  onOpenPostAd,
  onOpenUserAuth,
  onOpenAppStore,
  onOpenVisitSriLanka,
  isVisitSriLankaActive = false,
  onOpenSociety,
  isSocietyActive = false,
  currentUser,
  selectedLocation = 'All Sri Lanka',
  onLocationChange,
  activeCategory = 'All',
  myAdsCount = 0,
  onOpenListingById,
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState<number>(74);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;

    const updateHeight = () => {
      const rectHeight = el.getBoundingClientRect().height;
      const nextHeight = Math.max(Math.ceil(rectHeight), Math.ceil(el.offsetHeight));
      if (nextHeight > 0) {
        setHeaderHeight((prev) => (prev !== nextHeight ? nextHeight : prev));
      }
    };

    updateHeight();
    const rafId = window.requestAnimationFrame(updateHeight);
    const t1 = window.setTimeout(updateHeight, 80);
    const t2 = window.setTimeout(updateHeight, 300);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateHeight);
      try {
        observer.observe(el, { box: 'border-box' });
      } catch {
        observer.observe(el);
      }
    }

    const vv = window.visualViewport;
    window.addEventListener('resize', updateHeight, { passive: true });
    window.addEventListener('orientationchange', updateHeight, { passive: true });
    if (vv) {
      vv.addEventListener('resize', updateHeight);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(updateHeight).catch(() => {});
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', updateHeight);
      window.removeEventListener('orientationchange', updateHeight);
      if (vv) {
        vv.removeEventListener('resize', updateHeight);
      }
    };
  }, [currentTab, currentUser]);

  return (
    <>
    <header
      ref={headerRef}
      id="main-sticky-navbar"
      style={{
        paddingTop: 'max(env(safe-area-inset-top, 0px), 8px)',
      }}
      className={`fixed top-0 left-0 right-0 z-50 w-full backdrop-blur-xl bg-white/95 dark:bg-[#0B0C10]/95 border-b text-gray-900 dark:text-white transition-all duration-200 supports-[backdrop-filter]:bg-white/90 supports-[backdrop-filter]:dark:bg-[#0B0C10]/90 ${
        isScrolled
          ? 'shadow-md border-gray-300/80 dark:border-white/15'
          : 'shadow-xs border-gray-200/70 dark:border-white/10'
      }`}
    >
      {/* Main Brand & Actions Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand Lockup & District Filter */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (onSelectCategory) onSelectCategory('All');
              onSelectTab('marketplace');
            }}
            className="flex items-center gap-2 cursor-pointer group select-none py-1 shrink-0 whitespace-nowrap"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#111217] dark:bg-[#181920] border border-gray-200 dark:border-white/15 flex items-center justify-center p-1.5 shadow-2xs group-hover:border-[#FF5A36] transition-colors shrink-0">
              <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                <rect width="100" height="100" rx="20" className="fill-gray-900 dark:fill-[#181920]" />
                <rect x="20" y="16" width="18" height="68" rx="9" fill="#FF5A36" />
                <rect x="62" y="16" width="18" height="68" rx="9" fill="#FF5A36" />
                <path d="M 24 64 L 76 28 L 76 42 L 24 78 Z" fill="#FFFFFF" />
                <polygon points="66,16 88,26 74,28" fill="#FFFFFF" />
              </svg>
            </div>
            <span className="text-lg sm:text-xl font-extrabold tracking-tight text-gray-900 dark:text-white whitespace-nowrap flex items-center">
              <span>HUTA</span>
              <span className="text-[#FF5A36] flex items-center">
                <motion.span
                  animate={{ y: [0, -7, 0] }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-block"
                >
                  .
                </motion.span>
                <motion.span
                  animate={{ y: [0, -3, 0], opacity: [0.7, 1, 0.7] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-block"
                >
                  lk
                </motion.span>
              </span>
            </span>
          </button>

          {/* Subtle District Selector */}
          {onLocationChange && (
            <div className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100/80 dark:bg-white/5 border border-gray-200/70 dark:border-white/10 text-xs font-medium text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-white/20 transition-colors whitespace-nowrap shrink-0">
              <MapPin className="w-3.5 h-3.5 text-[#FF5A36] shrink-0" />
              <select
                value={selectedLocation}
                onChange={(e) => onLocationChange(e.target.value)}
                className="bg-transparent text-xs text-gray-700 dark:text-gray-200 font-medium outline-none cursor-pointer border-none pr-1"
                aria-label="Filter by district"
              >
                {DISTRICTS_POPULAR.map((loc) => (
                  <option key={loc} value={loc} className="bg-white dark:bg-[#181920] text-gray-900 dark:text-white">
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Zone 2: Clean Desktop Typographic Navigation */}
        <nav className="hidden lg:flex flex-1 items-center justify-center gap-5 xl:gap-6 min-w-0" aria-label="Main navigation">
          <button
            type="button"
            onClick={() => {
              if (onSelectCategory) onSelectCategory('All');
              onSelectTab('marketplace');
            }}
            className={`py-1 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
              currentTab === 'marketplace' && activeCategory === 'All'
                ? 'text-[#FF5A36] border-[#FF5A36]'
                : 'text-gray-600 dark:text-gray-300 border-transparent hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Marketplace
          </button>

          <a
            href="/estores"
            target="_blank"
            rel="noopener noreferrer"
            title="Sri Lanka E-Stores & Online Shops (Opens in New Tab)"
            className={`py-1 text-[13px] font-semibold transition-colors cursor-pointer no-underline whitespace-nowrap shrink-0 border-b-2 ${
              currentTab === 'estore'
                ? 'text-[#FF5A36] border-[#FF5A36]'
                : 'text-gray-600 dark:text-gray-300 border-transparent hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            E-Store
          </a>

          <button
            type="button"
            id="nav-desktop-visit-sl-btn"
            onClick={() => {
              if (onOpenVisitSriLanka) {
                onOpenVisitSriLanka();
              } else {
                onSelectTab('huta_in');
              }
            }}
            className={`py-1 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
              isVisitSriLankaActive
                ? 'text-[#FF5A36] border-[#FF5A36]'
                : 'text-gray-600 dark:text-gray-300 border-transparent hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Visit SL
          </button>

          <button
            type="button"
            id="nav-desktop-society-btn"
            onClick={() => {
              if (onOpenSociety) {
                onOpenSociety();
              } else {
                onSelectTab('huta_in');
              }
            }}
            className={`py-1 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
              isSocietyActive
                ? 'text-[#FF5A36] border-[#FF5A36]'
                : 'text-gray-600 dark:text-gray-300 border-transparent hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Society
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('hot_news')}
            className={`py-1 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
              currentTab === 'hot_news'
                ? 'text-[#FF5A36] border-[#FF5A36]'
                : 'text-gray-600 dark:text-gray-300 border-transparent hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Hot News
          </button>

          <button
            type="button"
            id="nav-desktop-donate-btn"
            onClick={() => onSelectTab('donate')}
            className={`py-1 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
              currentTab === 'donate'
                ? 'text-[#FF5A36] border-[#FF5A36]'
                : 'text-gray-600 dark:text-gray-300 border-transparent hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Donate
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('categories')}
            className={`hidden xl:inline-flex py-1 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
              currentTab === 'categories'
                ? 'text-[#FF5A36] border-[#FF5A36]'
                : 'text-gray-600 dark:text-gray-300 border-transparent hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Categories
          </button>
        </nav>

        {/* Zone 3: Account, Theme & Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {currentUser ? (
            (() => {
              const displayName =
                currentUser.fullname ||
                (currentUser as any).name ||
                currentUser.username ||
                'User';
              const initial = (displayName.trim().charAt(0) || 'U').toUpperCase();
              return (
                <button
                  type="button"
                  onClick={() => onSelectTab('user_dashboard')}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-gray-100/80 dark:bg-white/5 hover:bg-gray-200/80 dark:hover:bg-white/10 text-gray-800 dark:text-gray-200 border border-gray-200/80 dark:border-white/10 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="My Profile & Account"
                >
                  <div className="w-5 h-5 rounded-full bg-[#FF5A36]/15 text-[#FF5A36] flex items-center justify-center text-[11px] font-bold shrink-0">
                    {initial}
                  </div>
                  <span className="hidden sm:inline max-w-[96px] truncate">{displayName}</span>
                </button>
              );
            })()
          ) : (
            <button
              type="button"
              onClick={onOpenUserAuth}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-gray-700 dark:text-gray-200 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserIcon className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400 shrink-0" />
              <span>Log In</span>
            </button>
          )}

          <NotificationCenter onOpenListingById={onOpenListingById} />
          <ThemeToggle variant="icon" id="nav-theme-toggle-icon" />

          {onOpenAppStore && (
            <button
              type="button"
              onClick={onOpenAppStore}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-800 dark:text-gray-200 text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0"
              title="Install HUTA App on Phone & PC"
            >
              <Download className="w-3.5 h-3.5 text-[#FF5A36]" />
              <span>Install App</span>
            </button>
          )}

          {onOpenPostAd && (
            <button
              type="button"
              onClick={onOpenPostAd}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] text-white font-semibold text-xs sm:text-[13px] shadow-xs hover:shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.98]"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Post Ad</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectTab('more')}
            className="lg:hidden p-2 rounded-xl text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#181920] transition-colors cursor-pointer shrink-0"
            aria-label="Open menu"
          >
            <LayoutGrid className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Slim Clean Mobile Horizontal Quick Nav Strip (< lg) */}
      <div className="lg:hidden border-t border-gray-100 dark:border-white/5 bg-gray-50/70 dark:bg-[#0D0F14]/80">
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none px-3 py-1.5 text-xs font-semibold" role="navigation" aria-label="Quick sections">
          <button
            type="button"
            id="nav-mobile-marketplace-btn"
            onClick={() => {
              if (onSelectCategory) onSelectCategory('All');
              onSelectTab('marketplace');
            }}
            className={`px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              currentTab === 'marketplace'
                ? 'bg-white dark:bg-[#1A1D29] text-[#FF5A36] shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Marketplace
          </button>
          <a
            href="/estores"
            target="_blank"
            rel="noopener noreferrer"
            id="nav-mobile-estore-btn"
            className={`px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 transition-colors no-underline ${
              currentTab === 'estore'
                ? 'bg-white dark:bg-[#1A1D29] text-[#FF5A36] shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            E-Store
          </a>
          <button
            type="button"
            id="nav-mobile-visit-sl-btn"
            onClick={() => {
              if (onOpenVisitSriLanka) {
                onOpenVisitSriLanka();
              } else {
                onSelectTab('huta_in');
              }
              window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
            }}
            className={`px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isVisitSriLankaActive
                ? 'bg-white dark:bg-[#1A1D29] text-[#FF5A36] shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Visit SL
          </button>
          <button
            type="button"
            id="nav-mobile-society-btn"
            onClick={() => {
              if (onOpenSociety) {
                onOpenSociety();
              } else {
                onSelectTab('huta_in');
              }
              window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
            }}
            className={`px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isSocietyActive
                ? 'bg-white dark:bg-[#1A1D29] text-[#FF5A36] shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Society
          </button>
          <button
            type="button"
            id="nav-mobile-hot-news-btn"
            onClick={() => {
              onSelectTab('hot_news');
              window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
            }}
            className={`px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              currentTab === 'hot_news'
                ? 'bg-white dark:bg-[#1A1D29] text-[#FF5A36] shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Hot News
          </button>
          <button
            type="button"
            id="nav-mobile-donate-btn"
            onClick={() => {
              onSelectTab('donate');
              window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
            }}
            className={`px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              currentTab === 'donate'
                ? 'bg-white dark:bg-[#1A1D29] text-[#FF5A36] shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Donate
          </button>
        </div>
      </div>
    </header>
    <div
      style={{
        height: `${headerHeight}px`,
        minHeight: 'calc(max(env(safe-area-inset-top, 0px), 8px) + 60px)',
      }}
      aria-hidden="true"
      className="w-full shrink-0"
    />
    </>
  );
};

