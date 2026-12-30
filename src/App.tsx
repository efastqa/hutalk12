import React, { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'motion/react';
import { Listing, User, ViewTab, LifeHubSectionId, EventItem, HeroAd, HeroAdSettings, PromoSlide, PromoSlidesSettings, VideoReelItem, EStore, HotNewsArticle, BuyerRequest, DonationCause } from './types';
import { api } from './services/api';
import {
  getNotificationPrefs,
  getSavedSearches,
  listingMatchesSavedSearch,
  addNotification,
  sendBrowserPush,
} from './services/notifications';

// Core Eager Shell & Marketplace Components
import { Navbar } from './components/Navbar';
import { HeroSearch } from './components/HeroSearch';
import { BuyerRequestsBoard, BuyerRequestsHomeStrip } from './components/BuyerRequestsBoard';
import { CategoryGrid } from './components/CategoryGrid';
import { PromoAdSlider } from './components/PromoAdSlider';
import { ListingsSection } from './components/ListingsSection';
import { ExploreMoreEStoresBanner } from './components/ExploreMoreEStoresBanner';
import { ToastContainer, ToastMessage } from './components/Toast';
import { Footer } from './components/Footer';
import { BottomNav } from './components/BottomNav';
import { CompareFloatingBar } from './components/CompareFloatingBar';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { VideoReelsSection } from './components/VideoReelsSection';
import { DistrictCategorySeoBanner } from './components/DistrictCategoryDirectory';
import type { PolicyTab } from './components/LegalPoliciesModal';
import { testConnection } from './firebase';
import { NewYearTypingBanner } from './components/NewYearTypingBanner';
import {
  parseSeoRoute,
  buildListingSeoPath,
  buildPublicListingUrl,
  buildEStoreSeoPath,
  buildTabSeoPath,
  buildSeoMetaPayload,
  applyClientSeoMeta,
  ParsedSeoRoute,
} from './utils/seo';
import { MapPin, Sparkles, PlusCircle, Calendar, MessageSquarePlus, ChevronLeft, ChevronRight } from 'lucide-react';

// Lazy-loaded Secondary Pages & Heavy Modals for Fast First Paint
const EStorePage = lazy(() => import('./components/EStorePage').then((m) => ({ default: m.EStorePage })));
const HutaInPage = lazy(() => import('./components/HutaInPage').then((m) => ({ default: m.HutaInPage })));
const SriLankaLifeHubPage = lazy(() => import('./components/SriLankaLifeHubPage').then((m) => ({ default: m.SriLankaLifeHubPage })));
const HotNewsPage = lazy(() => import('./components/HotNewsPage').then((m) => ({ default: m.HotNewsPage })));
const DonateSriLankaPage = lazy(() => import('./components/DonateSriLankaPage').then((m) => ({ default: m.DonateSriLankaPage })));
const AllCategoriesPage = lazy(() => import('./components/AllCategoriesPage').then((m) => ({ default: m.AllCategoriesPage })));
const DistrictCategoryDirectory = lazy(() => import('./components/DistrictCategoryDirectory').then((m) => ({ default: m.DistrictCategoryDirectory })));
const MorePage = lazy(() => import('./components/MorePage').then((m) => ({ default: m.MorePage })));
const UserDashboard = lazy(() => import('./components/UserDashboard').then((m) => ({ default: m.UserDashboard })));
const DedicatedAdminPortal = lazy(() => import('./components/DedicatedAdminPortal').then((m) => ({ default: m.DedicatedAdminPortal })));
const AdDetailModal = lazy(() => import('./components/AdDetailModal').then((m) => ({ default: m.AdDetailModal })));
const PostAdModal = lazy(() => import('./components/PostAdModal').then((m) => ({ default: m.PostAdModal })));
const QuickCreateMenu = lazy(() => import('./components/QuickCreateMenu').then((m) => ({ default: m.QuickCreateMenu })));
const AddStoryModal = lazy(() => import('./components/AddStoryModal').then((m) => ({ default: m.AddStoryModal })));
const AuthModals = lazy(() => import('./components/AuthModals').then((m) => ({ default: m.AuthModals })));
const ChatDrawer = lazy(() => import('./components/ChatDrawer').then((m) => ({ default: m.ChatDrawer })));
const CompareModal = lazy(() => import('./components/CompareModal').then((m) => ({ default: m.CompareModal })));
const AppStoreModal = lazy(() => import('./components/AppStoreModal').then((m) => ({ default: m.AppStoreModal })));
const LegalPoliciesModal = lazy(() => import('./components/LegalPoliciesModal').then((m) => ({ default: m.LegalPoliciesModal })));

const PageLoaderFallback = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
    <div className="h-44 rounded-3xl bg-gray-100 dark:bg-[#151822] animate-pulse border border-gray-200/70 dark:border-white/5" />
  </div>
);

function getInitialParsedRoute(): ParsedSeoRoute {
  try {
    const hostname = window.location.hostname.toLowerCase();
    if (hostname.startsWith('admin.') || hostname === 'admin.huta.lk') {
      return { tab: 'admin_dashboard' };
    }
    if (window.location.hash === '#estore') {
      return { tab: 'estore' };
    }
    return parseSeoRoute(window.location.pathname, window.location.search);
  } catch {
    return { tab: 'marketplace' };
  }
}

export default function App() {
  const initialRoute = useMemo(() => getInitialParsedRoute(), []);

  // Navigation & View State (supports clean SEO paths & legacy ?tab= params)
  const [currentTab, setCurrentTab] = useState<ViewTab>(initialRoute.tab);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [listingsViewMode, setListingsViewMode] = useState<'grid' | 'map'>('grid');

  // Notification live-diff refs (prevent firing on initial snapshot)
  const hasSeenInitialListingsRef = useRef(false);
  const prevListingStatusRef = useRef<Map<string, string>>(new Map());
  const currentUserRef = useRef<User | null>(null);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Data State
  const [listings, setListings] = useState<Listing[]>([]);
  const [events, setEvents] = useState<EventItem[]>(() => {
    try {
      const cached = localStorage.getItem('huta_events_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [homeEventIndex, setHomeEventIndex] = useState<number>(0);
  const [failedHomeEventImgIds, setFailedHomeEventImgIds] = useState<Record<string, boolean>>({});
  const [heroAds, setHeroAds] = useState<HeroAd[]>(() => {
    try {
      const cached = localStorage.getItem('huta_hero_ads_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed.ads) && parsed.ads.length > 0) return parsed.ads;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [heroSettings, setHeroSettings] = useState<HeroAdSettings>(() => {
    try {
      const cached = localStorage.getItem('huta_hero_ads_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.settings) return parsed.settings;
      }
    } catch {
      // ignore
    }
    return {
      mode: 'default',
      rotationIntervalSeconds: 6,
    };
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [videoReels, setVideoReels] = useState<VideoReelItem[]>([]);
  const [eStores, setEStores] = useState<EStore[]>([]);
  const [buyerRequests, setBuyerRequests] = useState<BuyerRequest[]>([]);
  const [donationCauses, setDonationCauses] = useState<DonationCause[]>([]);
  const [donationLiveStatus, setDonationLiveStatus] = useState<'live' | 'reconnecting' | 'offline'>('reconnecting');
  const [openBuyerRequestPostModal, setOpenBuyerRequestPostModal] = useState<boolean>(false);
  const [targetEStoreForView, setTargetEStoreForView] = useState<EStore | null>(null);
  const [pendingListingIdFromUrl, setPendingListingIdFromUrl] = useState<string | null>(
    () => initialRoute.listingId || null
  );
  const [pendingStoreIdFromUrl, setPendingStoreIdFromUrl] = useState<string | null>(
    () => initialRoute.storeId || null
  );
  const [hutaInFocus, setHutaInFocus] = useState<'all' | 'society' | 'travel' | 'events' | undefined>(
    () => initialRoute.hutaInFocus
  );
  const [hutaInScrollNonce, setHutaInScrollNonce] = useState<number>(0);
  const [travelVendorApply, setTravelVendorApply] = useState<boolean>(
    () => Boolean(initialRoute.travelVendorApply)
  );
  const [travelVendorSector, setTravelVendorSector] = useState<string | undefined>(
    () => initialRoute.travelVendorSector
  );
  const [travelVendorRef, setTravelVendorRef] = useState<string | undefined>(
    () => initialRoute.travelVendorRef
  );
  const [eStoreRegister, setEStoreRegister] = useState<boolean>(
    () => Boolean(initialRoute.eStoreRegister)
  );
  const [lifeHubFocus, setLifeHubFocus] = useState<LifeHubSectionId>(
    () => initialRoute.lifeHubFocus || 'boardings'
  );
  const [promoSlides, setPromoSlides] = useState<PromoSlide[]>(() => {
    try {
      const cached = localStorage.getItem('huta_promo_slides_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed.slides)) return parsed.slides;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [promoSlidesSettings, setPromoSlidesSettings] = useState<PromoSlidesSettings>(() => {
    try {
      const cached = localStorage.getItem('huta_promo_slides_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.settings) return parsed.settings;
      }
    } catch {
      // ignore
    }
    return {
      enabled: true,
      rotationIntervalSeconds: 5,
      aspectPreset: 'standard',
    };
  });
  const [initialAdminTab, setInitialAdminTab] = useState<string | undefined>(undefined);
  const [hotNewsArticles, setHotNewsArticles] = useState<HotNewsArticle[]>(() => {
    try {
      const cached = localStorage.getItem('huta_sri_lanka_news_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed.articles)) {
          const ids = parsed.articles.map((a: HotNewsArticle) => a.id);
          if (new Set(ids).size === parsed.articles.length) {
            return parsed.articles;
          }
          localStorage.removeItem('huta_sri_lanka_news_cache');
        }
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [hotNewsSources, setHotNewsSources] = useState<string[]>([
    'Newswire Sri Lanka',
    'EconomyNext',
    'Google News Sri Lanka',
  ]);
  const [hotNewsLastUpdated, setHotNewsLastUpdated] = useState<string>('');
  const [isLoadingHotNews, setIsLoadingHotNews] = useState<boolean>(false);

  // Real-time Chat State (Firebase Firestore)
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [chatTargetListing, setChatTargetListing] = useState<Listing | null>(null);

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    () => initialRoute.category || 'All'
  );
  const [selectedLocation, setSelectedLocation] = useState<string>(
    () => initialRoute.district || 'All Sri Lanka'
  );
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('recommended');
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);

  // Modals
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState<boolean>(false);
  const [quickCreateCategory, setQuickCreateCategory] = useState<string | undefined>(undefined);
  const [isQuickStoryOpen, setIsQuickStoryOpen] = useState<boolean>(false);
  const [isPostAdOpen, setIsPostAdOpen] = useState<boolean>(false);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [targetListingForEdit, setTargetListingForEdit] = useState<Listing | null>(null);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState<boolean>(false);
  const [isUserAuthOpen, setIsUserAuthOpen] = useState<boolean>(false);
  const [pendingPostAdAfterAuth, setPendingPostAdAfterAuth] = useState<boolean>(false);
  const [userAuthInitialMode, setUserAuthInitialMode] = useState<'login' | 'register'>('login');
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState<boolean>(false);
  const [isAppStoreOpen, setIsAppStoreOpen] = useState<boolean>(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Side-by-Side Comparison State
  const [compareIds, setCompareIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('huta_compare_ids');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [isCompareModalOpen, setIsCompareModalOpen] = useState<boolean>(false);

  // Legal Policies Modal State (Terms & Conditions, Privacy Policy, Cookie Policy)
  const [policyModalOpen, setPolicyModalOpen] = useState<boolean>(false);
  const [initialPolicyTab, setInitialPolicyTab] = useState<PolicyTab>('terms');

  const handleOpenPolicy = (tab: PolicyTab = 'terms') => {
    setInitialPolicyTab(tab);
    setPolicyModalOpen(true);
  };

  // Save comparison IDs to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('huta_compare_ids', JSON.stringify(compareIds));
    } catch {
      // ignore
    }
  }, [compareIds]);

  // Resolve deep-linked Listing (/ad/:slug--id or ?ad=) once listings load
  useEffect(() => {
    if (!pendingListingIdFromUrl) return;
    if (listings.length > 0) {
      const match = listings.find((l) => l.id === pendingListingIdFromUrl);
      if (match) {
        setSelectedListing(match);
        setPendingListingIdFromUrl(null);
      } else if (!isLoading) {
        setPendingListingIdFromUrl(null);
      }
    } else if (!isLoading) {
      setPendingListingIdFromUrl(null);
    }
  }, [pendingListingIdFromUrl, listings, isLoading]);

  // Resolve deep-linked E-Store (/estore/:slug--id or ?store=) once stores load
  useEffect(() => {
    if (!pendingStoreIdFromUrl) return;
    if (eStores.length > 0) {
      const match = eStores.find((s) => s.id === pendingStoreIdFromUrl);
      if (match) {
        setTargetEStoreForView(match);
        setPendingStoreIdFromUrl(null);
      } else if (!isLoading) {
        setPendingStoreIdFromUrl(null);
      }
    } else if (!isLoading) {
      setPendingStoreIdFromUrl(null);
    }
  }, [pendingStoreIdFromUrl, eStores, isLoading]);

  // Keep clean SEO browser URL in sync with active view, listing, E-Store, or district/category
  useEffect(() => {
    try {
      if (pendingListingIdFromUrl || pendingStoreIdFromUrl) return;

      const url = new URL(window.location.href);
      let targetPath = '/';

      if (currentTab === 'admin_dashboard') {
        targetPath =
          url.hostname.startsWith('admin.') ? url.pathname : '/nashan';
      } else if (selectedListing) {
        targetPath = buildListingSeoPath(selectedListing);
      } else if (currentTab === 'estore') {
        if (targetEStoreForView) {
          targetPath = buildEStoreSeoPath(targetEStoreForView);
        } else if (eStoreRegister) {
          targetPath = '/estore-register';
        } else {
          targetPath = buildTabSeoPath('estore');
        }
      } else if (currentTab === 'huta_in') {
        targetPath = travelVendorApply
          ? '/travel-partner-apply'
          : buildTabSeoPath('huta_in', { hutaInFocus });
      } else if (currentTab === 'life_hub') {
        targetPath = buildTabSeoPath('life_hub', { lifeHubFocus });
      } else {
        targetPath = buildTabSeoPath(currentTab, {
          selectedLocation,
          selectedCategory,
        });
      }

      url.searchParams.delete('tab');
      url.searchParams.delete('admin');
      url.searchParams.delete('ad');
      url.searchParams.delete('store');
      url.searchParams.delete('category');
      url.searchParams.delete('district');
      url.searchParams.delete('location');
      if (!eStoreRegister) {
        url.searchParams.delete('register');
      }
      if (!travelVendorApply) {
        url.searchParams.delete('vendor_apply');
        url.searchParams.delete('sector');
        url.searchParams.delete('ref');
      }
      url.pathname = targetPath;

      const nextUrl = `${url.pathname}${url.search}${url.hash}`;
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (nextUrl !== currentUrl) {
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // ignore
    }
  }, [
    currentTab,
    selectedLocation,
    selectedCategory,
    selectedListing,
    targetEStoreForView,
    eStoreRegister,
    hutaInFocus,
    travelVendorApply,
    lifeHubFocus,
    pendingListingIdFromUrl,
    pendingStoreIdFromUrl,
  ]);

  // Reset scroll cleanly to top whenever switching main view tabs so top banners are never tucked under the fixed navbar
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [currentTab]);

  // Ensure Hot News fetches live Sri Lanka feed immediately if navigated to with empty state
  useEffect(() => {
    if (currentTab === 'hot_news' && hotNewsArticles.length === 0 && !isLoadingHotNews) {
      loadSriLankaNews(false);
    }
  }, [currentTab, hotNewsArticles.length, isLoadingHotNews]);

  // Handle browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      try {
        const hostname = window.location.hostname.toLowerCase();
        if (hostname.startsWith('admin.') || hostname === 'admin.huta.lk') {
          setCurrentTab('admin_dashboard');
          return;
        }
        const parsed = parseSeoRoute(window.location.pathname, window.location.search);
        setCurrentTab(parsed.tab);
        setSelectedCategory(parsed.category || 'All');
        setSelectedLocation(parsed.district || 'All Sri Lanka');
        setHutaInFocus(parsed.hutaInFocus);
        setTravelVendorApply(Boolean(parsed.travelVendorApply));
        setTravelVendorSector(parsed.travelVendorSector);
        setTravelVendorRef(parsed.travelVendorRef);
        setEStoreRegister(Boolean(parsed.eStoreRegister));
        if (parsed.lifeHubFocus) {
          setLifeHubFocus(parsed.lifeHubFocus);
        }

        if (parsed.listingId) {
          const found = listings.find((l) => l.id === parsed.listingId);
          if (found) {
            setSelectedListing(found);
          } else {
            setPendingListingIdFromUrl(parsed.listingId);
          }
        } else {
          setSelectedListing(null);
          setPendingListingIdFromUrl(null);
        }

        if (parsed.storeId) {
          const foundStore = eStores.find((s) => s.id === parsed.storeId);
          if (foundStore) {
            setTargetEStoreForView(foundStore);
          } else {
            setPendingStoreIdFromUrl(parsed.storeId);
          }
        } else {
          setTargetEStoreForView(null);
          setPendingStoreIdFromUrl(null);
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [listings, eStores]);

  // Derive compared listings objects
  const compareListings = useMemo(() => {
    return listings.filter((item) => compareIds.includes(item.id));
  }, [listings, compareIds]);

  const handleToggleCompare = useCallback((listing: Listing) => {
    setCompareIds((prev) => {
      if (prev.includes(listing.id)) {
        showToast(`Removed "${listing.title.substring(0, 24)}..." from comparison`, 'info');
        return prev.filter((id) => id !== listing.id);
      } else {
        if (prev.length >= 4) {
          showToast('You can compare up to 4 ads at once. Remove one to add another.', 'error');
          return prev;
        }
        showToast(`Added "${listing.title.substring(0, 24)}..." to comparison`, 'success');
        return [...prev, listing.id];
      }
    });
  }, [showToast]);

  const handleRemoveFromCompare = useCallback((id: string) => {
    setCompareIds((prev) => prev.filter((item) => item !== id));
  }, []);

  const handleClearCompare = useCallback(() => {
    setCompareIds([]);
    showToast('Comparison cleared', 'info');
  }, [showToast]);

  // Initial Data & Session Load
  useEffect(() => {
    // 0. Probe Firestore availability first so paused/offline projects immediately enter cooldown
    void testConnection();

    // 1. Session check
    const user = api.getCurrentUser();
    if (user) setCurrentUser(user);

    const adminAuth = api.isAdmin();
    setIsAdminLoggedIn(adminAuth);

    // 2. Favorites check
    try {
      const storedFavs = localStorage.getItem('huta_favorites');
      if (storedFavs) {
        setFavorites(JSON.parse(storedFavs));
      }
    } catch {
      // ignore
    }

    // 3. Fetch listings, events, hero ads & promo slides
    fetchListings();
    fetchEvents();
    fetchHeroAds();
    fetchPromoSlides();
    fetchVideoReels();
    fetchEStores();
    fetchBuyerRequests();
    fetchDonationCauses();
    loadSriLankaNews();

    const newsInterval = window.setInterval(() => {
      loadSriLankaNews(false);
    }, 5 * 60 * 1000);

    // Subscribe to live listings, video stories, promo slides, buyer requests & donation causes updates
    const unsubListings = api.subscribeToListings((liveListings) => {
      try {
        if (hasSeenInitialListingsRef.current && Array.isArray(liveListings)) {
          const prevMap = prevListingStatusRef.current;
          const prefs = getNotificationPrefs();
          const savedSearches = prefs.savedSearchAlerts ? getSavedSearches() : [];
          const guestIds = new Set(api.getGuestListingIds());
          const user = currentUserRef.current;

          for (const item of liveListings) {
            if (!item || !item.id) continue;
            const prevStatus = prevMap.get(item.id);
            const currentStatus = item.status || 'approved';

            // 1. User's or guest's ad moved from pending -> approved
            const isOwner =
              guestIds.has(item.id) ||
              (user && item.userId && item.userId === user.id);

            if (prefs.adApprovals && isOwner && prevStatus === 'pending' && currentStatus === 'approved') {
              const title = 'Your ad is now live!';
              const body = `"${item.title}" has been approved and is visible on HUTA.lk.`;
              addNotification({ title, body, type: 'approval', listingId: item.id });
              sendBrowserPush(title, body, { listingId: item.id, tag: `huta-approved-${item.id}` });
            }

            // 2. Newly approved ad matching any saved search
            const isNewlyVisible =
              currentStatus === 'approved' && (prevStatus === undefined || prevStatus === 'pending');

            if (prefs.savedSearchAlerts && savedSearches.length > 0 && isNewlyVisible && !isOwner) {
              const matched = savedSearches.find((s) => listingMatchesSavedSearch(item, s));
              if (matched) {
                const label = matched.searchTerm || matched.category || 'your saved search';
                const title = `New match for ${label}`;
                const body = `${item.title} · ${item.location || 'Sri Lanka'}`;
                addNotification({ title, body, type: 'saved_search', listingId: item.id });
                sendBrowserPush(title, body, { listingId: item.id, tag: `huta-match-${item.id}` });
              }
            }
          }
        }

        const nextMap = new Map<string, string>();
        if (Array.isArray(liveListings)) {
          for (const item of liveListings) {
            if (item && item.id) {
              nextMap.set(item.id, item.status || 'approved');
            }
          }
        }
        prevListingStatusRef.current = nextMap;
        hasSeenInitialListingsRef.current = true;
      } catch {
        // Keep listings subscription resilient
      }

      setListings(liveListings);
    });
    const unsubReels = api.subscribeToVideoReels((reels) => {
      setVideoReels(reels);
    });
    const unsubPromoSlides = api.subscribeToPromoSlides((data) => {
      if (data.settings) setPromoSlidesSettings(data.settings);
      if (Array.isArray(data.slides)) setPromoSlides(data.slides);
    });
    const unsubBuyerRequests = api.subscribeToBuyerRequests((reqs) => {
      setBuyerRequests(reqs);
    });
    const unsubEvents = api.subscribeToEvents((liveEvents) => {
      setEvents(liveEvents);
    });
    const unsubDonations = api.subscribeToDonationCauses(
      (causes) => {
        setDonationCauses(causes);
      },
      (status) => {
        setDonationLiveStatus(status);
      }
    );

    return () => {
      window.clearInterval(newsInterval);
      unsubListings();
      unsubReels();
      unsubPromoSlides();
      unsubBuyerRequests();
      unsubEvents();
      unsubDonations();
    };
  }, []);

  // Ensure Admin Portal & Marketplace stay synced with latest data on tab switch
  useEffect(() => {
    if (currentTab === 'admin_dashboard') {
      api.getListings({ status: 'all' }).then((data) => {
        if (Array.isArray(data)) {
          setListings(data);
        }
      }).catch(() => {});
    } else if (currentTab === 'marketplace') {
      fetchEvents();
    }
  }, [currentTab]);

  const homeSpotlightEvents = useMemo(() => {
    const spotlightOnly = events.filter((e) => e.isSpotlight);
    return spotlightOnly.length > 0 ? spotlightOnly : events;
  }, [events]);

  useEffect(() => {
    if (homeSpotlightEvents.length <= 1 || currentTab !== 'marketplace') return;
    const timer = window.setInterval(() => {
      setHomeEventIndex((prev) => (prev + 1) % homeSpotlightEvents.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [homeSpotlightEvents.length, currentTab]);

  const activeHomeEvent =
    homeSpotlightEvents.length > 0
      ? homeSpotlightEvents[homeEventIndex % homeSpotlightEvents.length]
      : null;

  const loadSriLankaNews = async (forceRefresh = false) => {
    setIsLoadingHotNews(true);
    try {
      const data = await api.getSriLankaNews(forceRefresh);
      if (data) {
        if (Array.isArray(data.articles)) setHotNewsArticles(data.articles);
        if (Array.isArray(data.sources) && data.sources.length > 0) setHotNewsSources(data.sources);
        if (data.lastUpdated) setHotNewsLastUpdated(data.lastUpdated);
      }
    } catch {
      // Graceful fallback to cache
    } finally {
      setIsLoadingHotNews(false);
    }
  };

  const fetchEStores = async () => {
    try {
      const data = await api.getEStores();
      if (Array.isArray(data)) {
        setEStores(data);
      }
    } catch {
      // Graceful fallback
    }
  };

  const fetchBuyerRequests = async () => {
    try {
      const data = await api.getBuyerRequests();
      if (Array.isArray(data)) {
        setBuyerRequests(data);
      }
    } catch {
      // Graceful fallback
    }
  };

  const fetchDonationCauses = async () => {
    try {
      const data = await api.getDonationCauses();
      if (Array.isArray(data)) {
        setDonationCauses(data);
      }
    } catch {
      // Graceful fallback
    }
  };

  const fetchVideoReels = async () => {
    try {
      const data = await api.getVideoReels();
      if (Array.isArray(data)) {
        setVideoReels(data);
      }
    } catch {
      // Graceful fallback
    }
  };

  const fetchHeroAds = async () => {
    try {
      const data = await api.getHeroAds();
      if (data) {
        if (data.settings) setHeroSettings(data.settings);
        if (Array.isArray(data.ads)) setHeroAds(data.ads);
      }
    } catch {
      // Graceful fallback
    }
  };

  const handleUpdateHeroSettings = async (newSettings: Partial<HeroAdSettings>) => {
    try {
      const updated = await api.updateHeroAdSettings(newSettings);
      setHeroSettings(updated);
      showToast(
        updated.mode === 'default'
          ? 'Hero set to default marketplace welcome'
          : updated.mode === 'rotate'
          ? 'Hero rotation mode enabled!'
          : 'Hero promotional ads mode enabled!',
        'success'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update hero settings';
      showToast(msg, 'error');
    }
  };

  const handleCreateHeroAd = async (ad: Partial<HeroAd>) => {
    try {
      const created = await api.createHeroAd(ad);
      setHeroAds((prev) => [created, ...prev]);
      showToast('Hero Animated Ad published successfully!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create hero ad';
      showToast(msg, 'error');
    }
  };

  const handleUpdateHeroAd = async (id: string, ad: Partial<HeroAd>) => {
    try {
      const updated = await api.updateHeroAd(id, ad);
      setHeroAds((prev) => prev.map((a) => (a.id === id ? updated : a)));
      showToast('Hero Animated Ad updated!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update hero ad';
      showToast(msg, 'error');
    }
  };

  const handleToggleHeroAd = async (id: string) => {
    try {
      const updated = await api.toggleHeroAd(id);
      setHeroAds((prev) => prev.map((a) => (a.id === id ? updated : a)));
      showToast(
        updated.isActive ? 'Hero Ad is now live on marketplace!' : 'Hero Ad paused (inactive)',
        'info'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to toggle hero ad';
      showToast(msg, 'error');
    }
  };

  const handleDeleteHeroAd = async (id: string) => {
    try {
      await api.deleteHeroAd(id);
      setHeroAds((prev) => prev.filter((a) => a.id !== id));
      showToast('Hero Ad deleted', 'info');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete hero ad';
      showToast(msg, 'error');
    }
  };

  const fetchPromoSlides = async () => {
    try {
      const data = await api.getPromoSlides();
      if (data) {
        if (data.settings) setPromoSlidesSettings(data.settings);
        if (Array.isArray(data.slides)) setPromoSlides(data.slides);
      }
    } catch {
      // Graceful fallback
    }
  };

  const handleUpdatePromoSlidesSettings = async (newSettings: Partial<PromoSlidesSettings>) => {
    try {
      const updated = await api.updatePromoSlidesSettings(newSettings);
      setPromoSlidesSettings(updated);
      showToast('Promo slides display settings updated!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update promo slides settings';
      showToast(msg, 'error');
    }
  };

  const handleCreatePromoSlide = async (slide: Partial<PromoSlide>) => {
    try {
      const created = await api.createPromoSlide(slide);
      setPromoSlides((prev) => [...prev, created]);
      showToast('Promo image slide added below Explore Categories!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create promo slide';
      showToast(msg, 'error');
    }
  };

  const handleUpdatePromoSlide = async (id: string, slide: Partial<PromoSlide>) => {
    try {
      const updated = await api.updatePromoSlide(id, slide);
      setPromoSlides((prev) => prev.map((s) => (s.id === id ? updated : s)));
      showToast('Promo slide updated!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update promo slide';
      showToast(msg, 'error');
    }
  };

  const handleTogglePromoSlide = async (id: string) => {
    try {
      const updated = await api.togglePromoSlide(id);
      setPromoSlides((prev) => prev.map((s) => (s.id === id ? updated : s)));
      showToast(
        updated.isActive ? 'Promo slide is now live!' : 'Promo slide paused',
        'info'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to toggle promo slide';
      showToast(msg, 'error');
    }
  };

  const handleDeletePromoSlide = async (id: string) => {
    try {
      await api.deletePromoSlide(id);
      setPromoSlides((prev) => prev.filter((s) => s.id !== id));
      showToast('Promo slide deleted', 'info');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete promo slide';
      showToast(msg, 'error');
    }
  };

  const handleReorderPromoSlides = async (ordered: PromoSlide[]) => {
    try {
      const saved = await api.reorderPromoSlides(ordered);
      setPromoSlides(saved);
      showToast('Promo slide order updated!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reorder promo slides';
      showToast(msg, 'error');
    }
  };

  const fetchEvents = async () => {
    try {
      const data = await api.getEvents();
      if (Array.isArray(data)) {
        setEvents(data);
      }
    } catch {
      // Graceful fallback without noisy errors
    }
  };

  const fetchListings = async () => {
    setIsLoading(true);
    try {
      const data = await api.getListings({ status: 'all' });
      setListings(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not fetch advertisements';
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Filtering & Sorting Logic
  const filteredListings = useMemo(() => {
    let result = [...listings];

    // Public website marketplace view shows approved ads, and allows creators to immediately see their posted ads
    const guestIds = api.getGuestListingIds();
    result = result.filter(
      (item) =>
        item.status === 'approved' ||
        (currentUser && item.userId === currentUser.id) ||
        guestIds.includes(item.id)
    );

    // Category Filter
    if (selectedCategory !== 'All') {
      const catLower = selectedCategory.toLowerCase();
      result = result.filter((item) => {
        const itemCat = (item.category || '').toLowerCase();
        const itemTitle = (item.title || '').toLowerCase();
        const itemDesc = (item.description || '').toLowerCase();

        if (itemCat === catLower) return true;
        if (catLower === 'vehicles') {
          return itemCat.includes('vehicle') || itemCat.includes('car') || itemCat.includes('motorcycle') || itemCat.includes('bike');
        }
        if (catLower === 'property') {
          return itemCat.includes('property') || itemCat.includes('land') || itemCat.includes('house') || itemCat.includes('apartment');
        }
        if (catLower === 'phones') {
          return itemCat.includes('phone') || itemCat.includes('electronic') && (itemTitle.includes('phone') || itemTitle.includes('iphone') || itemTitle.includes('samsung') || itemDesc.includes('phone'));
        }
        if (catLower === 'computers') {
          return itemCat.includes('computer') || itemCat.includes('electronic') && (itemTitle.includes('laptop') || itemTitle.includes('pc') || itemTitle.includes('computer') || itemTitle.includes('macbook'));
        }
        if (catLower === "women's") {
          return itemCat.includes('fashion') && (itemTitle.includes('women') || itemTitle.includes('dress') || itemTitle.includes('saree') || itemDesc.includes('women')) || itemCat === "women's";
        }
        if (catLower === "men's") {
          return itemCat.includes('fashion') && (itemTitle.includes('men') || itemTitle.includes('shirt') || itemTitle.includes('suit') || itemDesc.includes('men')) || itemCat === "men's";
        }
        if (catLower === 'services') {
          return itemCat.includes('service') || itemCat.includes('repair') || itemCat.includes('maintenance');
        }
        if (catLower === 'jobs') {
          return itemCat.includes('job') || itemCat.includes('career') || itemCat.includes('vacancy');
        }
        if (catLower === 'beauty') {
          return itemCat.includes('beauty') || itemTitle.includes('beauty') || itemTitle.includes('cosmetic') || itemTitle.includes('salon');
        }
        if (catLower === 'luxury') {
          return itemCat.includes('luxury') || itemTitle.includes('gem') || itemTitle.includes('sapphire') || itemTitle.includes('gold') || itemTitle.includes('jewelry');
        }
        if (catLower === 'holiday homes') {
          return (
            itemCat.includes('holiday') ||
            itemCat.includes('vacation') ||
            (item.propertyType || '').toLowerCase().includes('holiday') ||
            (item.propertyType || '').toLowerCase().includes('villa') ||
            itemTitle.includes('holiday home') ||
            itemTitle.includes('villa') ||
            itemTitle.includes('bungalow') ||
            itemTitle.includes('cabana') ||
            itemTitle.includes('resort') ||
            itemDesc.includes('holiday home')
          );
        }
        if (catLower === 'cars for rent') {
          return (
            itemCat === 'cars for rent' ||
            itemCat.includes('car rental') ||
            itemCat.includes('rent a car') ||
            ((itemCat.includes('vehicle') || itemCat.includes('car')) &&
              (itemTitle.includes('for rent') ||
                itemTitle.includes('rent a car') ||
                itemTitle.includes('self drive') ||
                itemTitle.includes('self-drive') ||
                itemTitle.includes('per day') ||
                itemDesc.includes('rent a car') ||
                item.pricingType === 'daily' ||
                item.pricingType === 'monthly'))
          );
        }
        if (catLower === 'auto parts') {
          return (
            itemCat.includes('auto part') ||
            itemCat.includes('spare part') ||
            itemTitle.includes('spare part') ||
            itemTitle.includes('alloy wheel') ||
            itemTitle.includes('tyre') ||
            itemTitle.includes('headlight') ||
            itemTitle.includes('battery')
          );
        }
        if (catLower === 'boardings & annexes') {
          return (
            itemCat.includes('boarding') ||
            itemCat.includes('annex') ||
            itemCat.includes('hostel') ||
            (item.propertyType || '').toLowerCase().includes('annex') ||
            itemTitle.includes('boarding') ||
            itemTitle.includes('annex') ||
            itemTitle.includes('hostel') ||
            itemTitle.includes('single room') ||
            itemDesc.includes('boarding')
          );
        }
        if (catLower === 'agriculture & farming') {
          return (
            itemCat.includes('agriculture') ||
            itemCat.includes('farming') ||
            itemTitle.includes('tea') ||
            itemTitle.includes('cinnamon') ||
            itemTitle.includes('pepper') ||
            itemTitle.includes('coconut') ||
            itemTitle.includes('fertilizer') ||
            itemTitle.includes('water pump') ||
            itemTitle.includes('tractor')
          );
        }
        if (catLower === 'weddings & events') {
          return (
            itemCat.includes('wedding') ||
            itemCat.includes('bridal') ||
            itemTitle.includes('wedding') ||
            itemTitle.includes('bridal') ||
            itemTitle.includes('poruwa') ||
            itemTitle.includes('nilame') ||
            itemTitle.includes('catering')
          );
        }
        if (catLower === 'education & tuition') {
          return (
            itemCat.includes('education') ||
            itemCat.includes('tuition') ||
            itemTitle.includes('tuition') ||
            itemTitle.includes('class') ||
            itemTitle.includes('a/l') ||
            itemTitle.includes('o/l') ||
            itemTitle.includes('ielts') ||
            itemTitle.includes('course') ||
            itemTitle.includes('japanese') ||
            itemTitle.includes('korean')
          );
        }
        if (catLower === 'pets & animals') {
          return (
            itemCat.includes('pet') ||
            itemCat.includes('animal') ||
            itemCat.includes('aquarium') ||
            itemTitle.includes('puppy') ||
            itemTitle.includes('puppies') ||
            itemTitle.includes('kitten') ||
            itemTitle.includes('aquarium') ||
            itemTitle.includes('fish tank') ||
            itemTitle.includes('bird')
          );
        }
        if (catLower === 'antique') {
          return (
            itemCat.includes('antique') ||
            itemCat.includes('collectible') ||
            itemTitle.includes('antique') ||
            itemTitle.includes('vintage') ||
            itemTitle.includes('heirloom') ||
            itemTitle.includes('gramophone') ||
            itemTitle.includes('brassware') ||
            itemDesc.includes('antique')
          );
        }
        return itemCat.includes(catLower);
      });
    }

    // Location Filter
    if (selectedLocation !== 'All Sri Lanka') {
      result = result.filter(
        (item) => item.location.toLowerCase() === selectedLocation.toLowerCase()
      );
    }

    // Keyword Search
    if (searchTerm.trim()) {
      const query = searchTerm.toLowerCase().trim();
      result = result.filter(
        (item) =>
          item.title.toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          item.location.toLowerCase().includes(query)
      );
    }

    // Price Range Filter
    const min = parseFloat(minPrice);
    if (!isNaN(min) && min >= 0) {
      result = result.filter((item) => item.price >= min);
    }

    const max = parseFloat(maxPrice);
    if (!isNaN(max) && max > 0) {
      result = result.filter((item) => item.price <= max);
    }

    // Verified Sellers Only filter
    if (verifiedOnly) {
      result = result.filter(
        (item) => item.isVerifiedPro || item.isStoreVerified || item.verifiedPhone
      );
    }

    // Helper: prefer exact ISO createdAt timestamp before date-only YYYY-MM-DD fallback
    const getListingTs = (item: Listing): number => {
      const ts = new Date((item as Listing & { createdAt?: string }).createdAt || item.date || 0).getTime();
      return isNaN(ts) ? 0 : ts;
    };

    // Sorting (Recommended keeps Featured ads on top; Price/Views/Newest follow strict order)
    if (sortBy === 'price-asc') {
      result.sort((a, b) => a.price - b.price || getListingTs(b) - getListingTs(a));
    } else if (sortBy === 'price-desc') {
      result.sort((a, b) => b.price - a.price || getListingTs(b) - getListingTs(a));
    } else if (sortBy === 'views') {
      result.sort((a, b) => (b.views || 0) - (a.views || 0) || getListingTs(b) - getListingTs(a));
    } else if (sortBy === 'newest') {
      result.sort((a, b) => getListingTs(b) - getListingTs(a));
    } else {
      // default ('recommended'): Featured first, then exact newest timestamp
      result.sort(
        (a, b) =>
          (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) ||
          getListingTs(b) - getListingTs(a)
      );
    }

    return result;
  }, [listings, currentTab, selectedCategory, selectedLocation, searchTerm, minPrice, maxPrice, sortBy, verifiedOnly, currentUser]);

  // Live dynamic SEO meta tags, canonical link, and Schema.org JSON-LD updater
  useEffect(() => {
    try {
      const origin = window.location.origin;
      const route: ParsedSeoRoute = {
        tab: currentTab,
        district: selectedLocation !== 'All Sri Lanka' ? selectedLocation : undefined,
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
        listingId: selectedListing?.id,
        storeId: targetEStoreForView?.id,
        hutaInFocus,
        lifeHubFocus,
        eStoreRegister,
      };
      const payload = buildSeoMetaPayload({
        origin,
        route,
        listing: selectedListing,
        store: currentTab === 'estore' ? targetEStoreForView : null,
        matchingListingsCount: filteredListings.length,
        matchingListingsSample: filteredListings.slice(0, 8),
        storesCount: eStores.length,
      });
      applyClientSeoMeta(payload);
    } catch {
      // ignore
    }
  }, [
    currentTab,
    selectedLocation,
    selectedCategory,
    selectedListing,
    targetEStoreForView,
    eStoreRegister,
    hutaInFocus,
    lifeHubFocus,
    filteredListings,
    eStores.length,
  ]);

  const handleSelectedStoreChange = useCallback(
    (store: EStore | null) => {
      if (pendingStoreIdFromUrl && !store) return;
      setTargetEStoreForView((prev) => (prev?.id === store?.id ? prev : store));
    },
    [pendingStoreIdFromUrl]
  );

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
    selectedCategory !== 'All' ||
    selectedLocation !== 'All Sri Lanka' ||
    minPrice ||
    maxPrice ||
    verifiedOnly
  );

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedCategory('All');
    setSelectedLocation('All Sri Lanka');
    setMinPrice('');
    setMaxPrice('');
    setVerifiedOnly(false);
  };

  const handleSelectCategory = useCallback(
    (category: string, query?: string, shouldScroll: boolean = true) => {
      setSelectedCategory(category);
      if (query !== undefined) {
        setSearchTerm(query);
      } else {
        // Clear search input so all listings within the chosen category show immediately
        setSearchTerm('');
      }
      if (currentTab !== 'marketplace') {
        setCurrentTab('marketplace');
      }
      if (shouldScroll) {
        setTimeout(() => {
          const el = document.getElementById('marketplace-listings');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 50);
      }
    },
    [currentTab]
  );

  // Favorites Toggle
  const handleToggleFavorite = (adId: string) => {
    let updated: string[];
    if (favorites.includes(adId)) {
      updated = favorites.filter((id) => id !== adId);
      showToast('Removed from saved favorites', 'info');
    } else {
      updated = [...favorites, adId];
      showToast('Saved to your favorites!', 'success');
    }
    setFavorites(updated);
    try {
      localStorage.setItem('huta_favorites', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  // Listing Selection (Ad Detail)
  const handleSelectListing = async (listing: Listing) => {
    // Optimistic view increment for instant feedback
    const currentViews = Number(listing.views) || 0;
    const optimisticViews = currentViews + 1;
    const optimisticListing = { ...listing, views: optimisticViews };
    setSelectedListing(optimisticListing);

    // Save to Recently Viewed in localStorage
    try {
      const stored = JSON.parse(localStorage.getItem('huta_recently_viewed') || '[]');
      const filtered = stored.filter((i: Listing) => i.id !== listing.id);
      const updated = [optimisticListing, ...filtered].slice(0, 16);
      localStorage.setItem('huta_recently_viewed', JSON.stringify(updated));
    } catch {
      // ignore
    }

    setListings((prev) =>
      prev.map((item) => (item.id === listing.id ? { ...item, views: optimisticViews } : item))
    );

    // Persist view to Firestore & backend server
    try {
      const res = await api.incrementView(listing.id);
      if (res && typeof res.views === 'number') {
        setSelectedListing((curr) => (curr && curr.id === listing.id ? { ...curr, views: res.views } : curr));
        setListings((prev) =>
          prev.map((item) => (item.id === listing.id ? { ...item, views: res.views } : item))
        );
      }
    } catch {
      // ignore view error
    }
  };

  // Lead Reach Tracking (WhatsApp & Phone Actions)
  const handleRecordListingAction = (actionType: 'whatsapp' | 'phone' | 'share') => {
    if (!selectedListing) return;
    const targetId = selectedListing.id;

    setSelectedListing((curr) => {
      if (!curr) return null;
      if (actionType === 'whatsapp') {
        return { ...curr, whatsappClicks: (Number(curr.whatsappClicks) || 0) + 1 };
      } else if (actionType === 'phone') {
        return { ...curr, phoneClicks: (Number(curr.phoneClicks) || 0) + 1 };
      }
      return curr;
    });

    setListings((prev) =>
      prev.map((item) => {
        if (item.id === targetId) {
          if (actionType === 'whatsapp') {
            return { ...item, whatsappClicks: (Number(item.whatsappClicks) || 0) + 1 };
          } else if (actionType === 'phone') {
            return { ...item, phoneClicks: (Number(item.phoneClicks) || 0) + 1 };
          }
        }
        return item;
      })
    );

    // Call API in background
    api.recordListingAction(targetId, actionType).catch(() => {});
  };

  // Post / Edit Ad (Opens Modern Quick Create Menu for new ads; opens Edit Modal directly for edits)
  const handleOpenPostAd = () => {
    if (!currentUser && !isAdminLoggedIn) {
      setPendingPostAdAfterAuth(true);
      setUserAuthInitialMode('login');
      setIsUserAuthOpen(true);
      showToast('Please sign in to your customer account before posting an advertisement.', 'info');
      return;
    }
    setEditingListing(null);
    setQuickCreateCategory(undefined);
    setIsQuickCreateOpen(true);
  };

  const handleQuickCreateSelectCategory = (category?: string) => {
    setIsQuickCreateOpen(false);
    setEditingListing(null);
    setQuickCreateCategory(category);
    setIsPostAdOpen(true);
  };

  const handleQuickCreateStory = () => {
    setIsQuickCreateOpen(false);
    if (!isAdminLoggedIn) {
      showToast('Only Administrators can post Video Story Reels.', 'error');
      return;
    }
    setIsQuickStoryOpen(true);
  };

  const handleQuickCreateEStore = () => {
    setIsQuickCreateOpen(false);
    setTargetEStoreForView(null);
    setCurrentTab('estore');
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  };

  const handleQuickCreateBuyerRequest = () => {
    setIsQuickCreateOpen(false);
    setOpenBuyerRequestPostModal(true);
    setCurrentTab('buyer_requests');
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  };

  const handleOpenLifeHub = (section: LifeHubSectionId = 'boardings') => {
    setLifeHubFocus(section);
    setCurrentTab('life_hub');
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  };

  const handleEditListing = async (listing: Listing) => {
    setSelectedListing(null);
    setQuickCreateCategory(undefined);
    let targetListing = listing;
    if ((listing.imagesCount || 0) > (listing.images?.length || 0)) {
      try {
        const full = await api.getListingById(listing.id);
        if (full && full.id) targetListing = full;
      } catch {
        // Fallback to existing listing object
      }
    }
    setEditingListing(targetListing);
    setIsPostAdOpen(true);
  };

  const handleSubmitAd = async (adData: Partial<Listing>, isEditId?: string): Promise<Listing> => {
    try {
      if (isEditId) {
        const updated = await api.updateListing(isEditId, adData);
        setListings((prev) =>
          prev.map((item) => (item.id === isEditId ? updated : item))
        );
        if (selectedListing?.id === isEditId) {
          setSelectedListing(updated);
        }
        showToast('Advertisement updated successfully!', 'success');
        setIsPostAdOpen(false);
        setEditingListing(null);
        return updated;
      } else {
        const created = await api.createListing({
          ...adData,
          userId: currentUser ? currentUser.id : 'guest',
        });
        api.addGuestListingId(created.id);
        setListings((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);

        if (created.status === 'approved') {
          showToast('Advertisement published live immediately!', 'success');
        } else {
          showToast(
            'Advertisement submitted! It is now pending admin confirmation and will go live once approved.',
            'info'
          );
        }
        return created;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save advertisement';
      showToast(msg, 'error');
      throw err;
    }
  };

  // Delete Ad
  const handleDeleteListing = async (adId: string) => {
    try {
      await api.deleteListing(adId);
      setListings((prev) => prev.filter((item) => item.id !== adId));
      if (selectedListing?.id === adId) {
        setSelectedListing(null);
      }
      showToast('Advertisement removed successfully.', 'info');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not delete advertisement';
      showToast(msg, 'error');
    }
  };

  // Admin Actions
  const handleApproveListing = async (adId: string, verificationNotes?: string) => {
    try {
      const updated = await api.approveListing(adId, verificationNotes);
      setListings((prev) =>
        prev.map((item) => (item.id === adId ? updated : item))
      );
      showToast('Advertisement approved and is now live on marketplace!', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to approve advertisement';
      showToast(msg, 'error');
    }
  };

  const handleVerifyCustomer = async (
    adId: string,
    data: {
      verificationNotes: string;
      verificationStatus?: 'unverified' | 'verified_with_customer' | 'deltas_found';
      status?: 'approved' | 'pending' | 'rejected';
    }
  ) => {
    try {
      const updated = await api.verifyListingWithCustomer(adId, data);
      setListings((prev) =>
        prev.map((item) => (item.id === adId ? updated : item))
      );
      showToast(
        data.status === 'approved'
          ? 'Advertisement verified with customer & published live!'
          : 'Customer verification notes & deltas recorded.',
        'success'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update customer verification';
      showToast(msg, 'error');
    }
  };

  const handleRejectListing = async (adId: string, verificationNotes?: string) => {
    try {
      const updated = await api.rejectListing(adId, verificationNotes);
      setListings((prev) =>
        prev.map((item) => (item.id === adId ? updated : item))
      );
      showToast('Advertisement marked as rejected.', 'info');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reject advertisement';
      showToast(msg, 'error');
    }
  };

  const handleToggleFeatureListing = async (adId: string) => {
    try {
      const updated = await api.toggleFeatureListing(adId);
      setListings((prev) =>
        prev.map((item) => (item.id === adId ? updated : item))
      );
      showToast(
        updated.isFeatured
          ? 'Featured status enabled! This ad will now appear on top.'
          : 'Featured status removed.',
        'success'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to toggle featured status';
      showToast(msg, 'error');
    }
  };

  const handleToggleVerifyPro = async (id: string) => {
    try {
      const updated = await api.toggleVerifyPro(id);
      setListings((prev) => prev.map((l) => (l.id === id ? updated : l)));
      showToast(
        updated.isVerifiedPro
          ? 'Service verified as HUTA Verified Pro! 🛡️'
          : 'Service Verified Pro status removed',
        'success'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to toggle Verified Pro status';
      showToast(msg, 'error');
    }
  };

  // Auth Handlers
  const handleUserAuthSuccess = (user: User) => {
    setCurrentUser(user);
    showToast(`Logged in as ${user.fullname || user.username}`, 'success');
    // Refresh listings to reflect claimed ownership
    fetchListings();

    // If login was initiated to post an ad:
    if (pendingPostAdAfterAuth) {
      setPendingPostAdAfterAuth(false);
      setIsUserAuthOpen(false);
      setEditingListing(null);
      setQuickCreateCategory(undefined);
      setIsQuickCreateOpen(true);
      showToast('Login successful! You can now post your ad.', 'success');
      return;
    }

    // If login was initiated to edit a specific ad:
    if (targetListingForEdit) {
      const adToEdit = targetListingForEdit;
      setTargetListingForEdit(null);
      setIsUserAuthOpen(false);
      handleEditListing(adToEdit);
      showToast(`Ad editing mode enabled for "${adToEdit.title.substring(0, 24)}..."`, 'info');
    }
  };

  const handleLogoutUser = () => {
    api.userLogout();
    setCurrentUser(null);
    if (currentTab === 'user_dashboard') {
      setCurrentTab('marketplace');
    }
    showToast('You have been logged out.', 'info');
  };

  const handleAdminLoginSuccess = () => {
    setIsAdminLoggedIn(true);
    setCurrentTab('admin_dashboard');
    showToast('Admin logged in successfully.', 'success');
  };

  const handleOpenAdminPortal = () => {
    setIsAdminLoginOpen(false);
    setIsUserAuthOpen(false);
    setCurrentTab('admin_dashboard');
  };

  const handleLogoutAdmin = () => {
    api.adminLogout();
    setIsAdminLoggedIn(false);
    showToast('Admin session ended.', 'info');
  };

  // Share Link (Uses clean SEO https://huta.lk/ad/<slug>--<id> URL with OpenGraph preview)
  const handleCopyShareLink = async (listing: Listing) => {
    const shareUrl = buildPublicListingUrl(listing);
    const priceLabel =
      Number(listing.price) > 0 ? `Rs ${Number(listing.price).toLocaleString('en-LK')}` : 'Contact for Price';
    const text = `${listing.title} (${priceLabel}) — ${listing.location}, Sri Lanka\n${shareUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${listing.title} | HUTA.LK`,
          text: `${listing.title} in ${listing.location}`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to clipboard copy
      }
    }

    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        showToast('Share link copied! Anyone opening it sees the full ad preview.', 'success');
        return;
      } catch {
        // fallback toast
      }
    }
    showToast(shareUrl, 'info');
  };

  // Compute number of ads belonging to current user or posted from this device
  const normalizeDigits = (raw?: string): string => {
    if (!raw) return '';
    const digits = raw.replace(/[^0-9]/g, '');
    if (digits.startsWith('94') && digits.length >= 11) return '0' + digits.substring(2);
    if (digits.length === 9) return '0' + digits;
    return digits;
  };
  const activeUserPhone = currentUser?.phone ? normalizeDigits(currentUser.phone) : '';
  const guestAdIds = api.getGuestListingIds();
  const myAdsCount = listings.filter((l) => {
    if (guestAdIds.includes(l.id)) return true;
    if (currentUser) {
      if (l.userId === currentUser.id) return true;
      const adPhone = normalizeDigits(l.phone);
      if (activeUserPhone && adPhone === activeUserPhone) return true;
    }
    return false;
  }).length;

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B0C10] text-[#0F172A] dark:text-[#F8FAFC] pb-16 lg:pb-0 transition-colors duration-200 overflow-x-clip w-full max-w-full">
      {/* Toast Notification Layer */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Top Navigation (Public Marketplace Only - Isolates /nashan & admin.huta.lk) */}
      {currentTab !== 'admin_dashboard' && (
        <Navbar
          currentTab={currentTab}
          onSelectTab={(tab) => {
            if (tab === 'huta_in') {
              setHutaInFocus('all');
            }
            setCurrentTab(tab);
          }}
          onSelectCategory={(category) => handleSelectCategory(category, undefined, true)}
          onOpenPostAd={handleOpenPostAd}
          onOpenUserAuth={() => setIsUserAuthOpen(true)}
          currentUser={currentUser}
          selectedLocation={selectedLocation}
          onLocationChange={setSelectedLocation}
          activeCategory={selectedCategory}
          onOpenAppStore={() => setIsAppStoreOpen(true)}
          onOpenVisitSriLanka={() => {
            setHutaInFocus('travel');
            setHutaInScrollNonce((n) => n + 1);
            setCurrentTab('huta_in');
          }}
          isVisitSriLankaActive={currentTab === 'huta_in' && hutaInFocus === 'travel'}
          onOpenSociety={() => {
            setHutaInFocus('society');
            setHutaInScrollNonce((n) => n + 1);
            setCurrentTab('huta_in');
          }}
          isSocietyActive={currentTab === 'huta_in' && hutaInFocus === 'society'}
          myAdsCount={myAdsCount}
          onOpenListingById={(listingId) => {
            const match = listings.find((l) => l.id === listingId);
            if (match) {
              handleSelectListing(match);
            } else {
              setPendingListingIdFromUrl(listingId);
              api
                .getListingById(listingId)
                .then((found) => {
                  if (found) handleSelectListing(found);
                })
                .catch(() => {});
            }
          }}
        />
      )}

      {/* Main Views Container with Smooth Page Transitions */}
      <main className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={currentTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
        {currentTab === 'marketplace' && (
          <div>
            {/* Happy New Year 2027 & Snap-to-Post AI Running Typing Banner */}
            <NewYearTypingBanner
              onOpenPostAd={handleOpenPostAd}
              onSelectCategory={(category) => handleSelectCategory(category, undefined, true)}
            />

            {/* Search Header Banner */}
            <HeroSearch
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              selectedLocation={selectedLocation}
              onLocationChange={setSelectedLocation}
              minPrice={minPrice}
              onMinPriceChange={setMinPrice}
              maxPrice={maxPrice}
              onMaxPriceChange={setMaxPrice}
              onResetFilters={handleResetFilters}
              hasActiveFilters={hasActiveFilters}
              selectedCategory={selectedCategory}
              onSelectCategory={(category) => handleSelectCategory(category, undefined, true)}
              heroAds={heroAds}
              heroSettings={heroSettings}
              onOpenPostAd={handleOpenPostAd}
              isAdminLoggedIn={isAdminLoggedIn}
              onAdminManage={() => setCurrentTab('admin_dashboard')}
              listings={listings}
              onSelectListing={handleSelectListing}
              verifiedOnly={verifiedOnly}
              onToggleVerifiedOnly={() => setVerifiedOnly((prev) => !prev)}
              onOpenBuyerRequests={() => setCurrentTab('buyer_requests')}
              openBuyerRequestsCount={buyerRequests.filter((r) => r.status === 'open').length}
              onOpenEStore={() => {
                setTargetEStoreForView(null);
                setCurrentTab('estore');
              }}
              onOpenHutaIn={(focus) => {
                setHutaInFocus(focus || 'all');
                setHutaInScrollNonce((n) => n + 1);
                setCurrentTab('huta_in');
              }}
              onOpenDonate={() => setCurrentTab('donate')}
              onOpenHotNews={() => setCurrentTab('hot_news')}
            />

            {/* Category Browser ("Explore Our Categories" + Live Sri Lanka Hot News Icon) */}
            <CategoryGrid
              currentCategory={selectedCategory}
              onSelectCategory={(category, query) => handleSelectCategory(category, query, true)}
              listings={listings}
              onViewAllCategories={() => setCurrentTab('categories')}
              hotNewsArticles={hotNewsArticles}
              isLoadingHotNews={isLoadingHotNews}
              onOpenHotNews={() => setCurrentTab('hot_news')}
            />

            {/* Popular Districts Bar - Right above listings for fast local filtering (hidden on phone view) */}
            <div className="hidden md:block max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1 pb-1">
              <div className="bg-white/90 dark:bg-[#151822]/90 backdrop-blur-xl border border-gray-200/80 dark:border-white/10 rounded-2xl p-2.5 sm:p-3 shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.35)] flex items-center gap-2 overflow-x-auto scrollbar-none text-xs transition-colors">
                <span className="flex items-center gap-1.5 text-gray-800 dark:text-gray-200 font-black whitespace-nowrap shrink-0 px-2">
                  <MapPin className="w-3.5 h-3.5 text-[#FF5A36]" />
                  <span>Districts:</span>
                </span>
                {[
                  'All Sri Lanka',
                  'Colombo',
                  'Gampaha',
                  'Kandy',
                  'Galle',
                  'Kalutara',
                  'Kurunegala',
                  'Jaffna',
                  'Matara',
                  'Anuradhapura',
                  'Negombo',
                ].map((dist) => {
                  const isActive = selectedLocation === dist;
                  return (
                    <button
                      key={dist}
                      type="button"
                      onClick={() => setSelectedLocation(dist)}
                      className={`px-3 py-1.5 rounded-xl whitespace-nowrap font-bold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-r from-[#FF5A36] to-[#FF7A59] text-white shadow-xs'
                          : 'bg-gray-100/80 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-200/80 dark:hover:bg-white/10 hover:text-gray-900 dark:hover:text-white border border-gray-200/50 dark:border-white/5'
                      }`}
                    >
                      {dist}
                    </button>
                  );
                })}
                <a
                  href="/districts"
                  onClick={(e) => {
                    e.preventDefault();
                    setCurrentTab('districts');
                  }}
                  className="px-3 py-1.5 rounded-xl whitespace-nowrap font-extrabold bg-[#FF5A36]/10 hover:bg-[#FF5A36] text-[#FF5A36] hover:text-white border border-[#FF5A36]/25 transition-all shrink-0 cursor-pointer"
                >
                  All 25 Districts →
                </a>
              </div>
            </div>

            {/* District × Category SEO Breadcrumb & Summary Banner */}
            <DistrictCategorySeoBanner
              selectedDistrict={selectedLocation}
              selectedCategory={selectedCategory}
              matchingCount={filteredListings.length}
              onSelectDistrictCategory={(dist, cat) => {
                setSelectedLocation(dist || 'All Sri Lanka');
                setSelectedCategory(cat || 'All');
              }}
              onOpenAllDistricts={() => setCurrentTab('districts')}
            />

            {/* Classified Advertisements Grid & Interactive Map */}
            <ListingsSection
              listings={filteredListings}
              sortBy={sortBy}
              onSortChange={setSortBy}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              onSelectListing={handleSelectListing}
              isLoading={isLoading}
              onOpenPostAd={handleOpenPostAd}
              hasActiveFilters={hasActiveFilters}
              onResetFilters={handleResetFilters}
              currentCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              viewMode={listingsViewMode}
              onViewModeChange={setListingsViewMode}
              selectedDistrict={selectedLocation}
              searchTerm={searchTerm}
              onClearSearch={() => setSearchTerm('')}
              minPrice={minPrice}
              maxPrice={maxPrice}
              onClearPrice={() => {
                setMinPrice('');
                setMaxPrice('');
              }}
              onClearLocation={() => setSelectedLocation('All Sri Lanka')}
              verifiedOnly={verifiedOnly}
              onToggleVerifiedOnly={() => setVerifiedOnly((prev) => !prev)}
            />

            {/* Admin-Managed Promo Ad Image Slides Carousel (Zero-latency immediate render) */}
            <div>
              <PromoAdSlider
                slides={promoSlides}
                settings={promoSlidesSettings}
                onSelectCategory={(category) => handleSelectCategory(category, undefined, true)}
                onOpenPostAd={handleOpenPostAd}
                onOpenEStore={() => {
                  setTargetEStoreForView(null);
                  setCurrentTab('estore');
                }}
                isAdminLoggedIn={isAdminLoggedIn}
                onAdminManage={() => {
                  setInitialAdminTab('promo_slides');
                  setCurrentTab('admin_dashboard');
                }}
              />
            </div>

            {/* Video Stories / Short Walk-through Reels Bar */}
            <div className="py-1.5">
              <VideoReelsSection
                listings={listings}
                reels={videoReels}
                onReelsChange={setVideoReels}
                onSelectListing={(listing) => setSelectedListing(listing)}
                onOpenPostAd={handleOpenPostAd}
                currentUser={currentUser}
                isAdminLoggedIn={isAdminLoggedIn}
                onToast={showToast}
              />
            </div>

            {/* Explore More Listings: Sri Lanka E-Stores & Online Merchants Showcase Banner */}
            <div>
              <ExploreMoreEStoresBanner
                stores={eStores}
                onExploreEStores={() => {
                  setTargetEStoreForView(null);
                  setCurrentTab('estore');
                  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
                }}
                onRegisterStore={() => {
                  setTargetEStoreForView(null);
                  setCurrentTab('estore');
                  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
                }}
                onOpenStore={(store) => {
                  setTargetEStoreForView(store);
                  setCurrentTab('estore');
                  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
                }}
              />
            </div>

            {/* Create Ad & Looking For Buyer Requests Placement */}
            {buyerRequests.some((r) => r.status === 'open') && (
              <BuyerRequestsHomeStrip
                requests={buyerRequests}
                onBrowseAll={() => setCurrentTab('buyer_requests')}
                onPostRequest={() => {
                  setOpenBuyerRequestPostModal(true);
                  setCurrentTab('buyer_requests');
                }}
              />
            )}

            {/* Consolidated 2-Column Bento Section: HUTA IN Community & Direct Buyer-Seller */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-6 sm:my-8">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                {/* Left Bento Card: HUTA IN Spotlight Event Banner */}
                <div
                  onClick={() => {
                    setHutaInFocus('events');
                    setHutaInScrollNonce((n) => n + 1);
                    setCurrentTab('huta_in');
                  }}
                  className="bg-[#11141E] border border-white/10 rounded-2xl overflow-hidden text-white relative min-h-[210px] sm:min-h-[230px] h-full shadow-xs group cursor-pointer"
                >
                  {activeHomeEvent ? (
                    <>
                      {activeHomeEvent.image && !failedHomeEventImgIds[activeHomeEvent.id] ? (
                        <img
                          src={activeHomeEvent.image}
                          alt={activeHomeEvent.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedHomeEventImgIds((prev) => ({ ...prev, [activeHomeEvent.id]: true }))
                          }
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="absolute inset-0 w-full h-full flex items-center justify-center bg-gradient-to-br from-[#161B2B] via-[#11141E] to-[#0B0E17]">
                          <Calendar className="w-10 h-10 text-white/25" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#11141E]/95 via-[#11141E]/30 to-black/30" />

                      {/* Top Badges & Multi-Event Switcher */}
                      <div className="relative z-10 p-4 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FF5A36] text-white text-[11px] font-bold shadow-xs">
                          <Sparkles className="w-3 h-3" />
                          <span>{activeHomeEvent.badge || 'Spotlight Event'}</span>
                        </span>

                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {isAdminLoggedIn && (
                            <button
                              type="button"
                              onClick={() => {
                                setInitialAdminTab('spotlight');
                                setCurrentTab('admin_dashboard');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-black/55 hover:bg-black/75 backdrop-blur-xs text-[11px] font-semibold text-white/90 border border-white/15 transition-colors cursor-pointer"
                            >
                              Manage
                            </button>
                          )}
                          {homeSpotlightEvents.length > 1 && (
                            <div className="flex items-center gap-1 bg-black/55 backdrop-blur-xs rounded-lg p-0.5 border border-white/15">
                              <button
                                type="button"
                                aria-label="Previous event"
                                onClick={() =>
                                  setHomeEventIndex(
                                    (prev) => (prev - 1 + homeSpotlightEvents.length) % homeSpotlightEvents.length
                                  )
                                }
                                className="p-1 rounded-md text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-[11px] font-semibold text-white/90 px-1 tabular-nums">
                                {(homeEventIndex % homeSpotlightEvents.length) + 1}/{homeSpotlightEvents.length}
                              </span>
                              <button
                                type="button"
                                aria-label="Next event"
                                onClick={() =>
                                  setHomeEventIndex((prev) => (prev + 1) % homeSpotlightEvents.length)
                                }
                                className="p-1 rounded-md text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Event Caption */}
                      <div className="absolute bottom-3.5 left-4 right-4 z-10 flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-orange-300 truncate">
                            {activeHomeEvent.date || `${activeHomeEvent.month} ${activeHomeEvent.day}`} · {activeHomeEvent.district}
                          </p>
                          <h4 className="text-sm sm:text-base font-bold text-white truncate">
                            {activeHomeEvent.title}
                          </h4>
                          <p className="text-[11px] text-gray-300 truncate">
                            {activeHomeEvent.venue || activeHomeEvent.location}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold text-white/90 bg-white/10 backdrop-blur-xs border border-white/15 px-2.5 py-1 rounded-lg">
                          {activeHomeEvent.price}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="h-full min-h-[210px] flex flex-col items-center justify-center p-6 text-center gap-2 bg-gradient-to-br from-[#161B2B] via-[#11141E] to-[#0B0E17]">
                      <Calendar className="w-9 h-9 text-[#FF5A36]" />
                      <span className="text-sm font-semibold text-white">Explore Sri Lanka Events on HUTA IN</span>
                    </div>
                  )}
                </div>

                {/* Right Bento Card: Direct Buyer-Seller Connection */}
                <div className="bg-white dark:bg-[#151822] border border-gray-200 dark:border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-xs transition-colors">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#FF5A36]">
                      <span>Direct Buyer-Seller Connection</span>
                    </span>
                    <h3 className="text-lg sm:text-xl font-bold tracking-tight text-gray-900 dark:text-white">
                      Have something to sell, or looking to buy in Sri Lanka?
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
                      Post a free sale ad in 60 seconds, or post a Looking For buyer request with your budget to receive direct offers.
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleQuickCreateBuyerRequest}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-[#FF5A36] dark:hover:bg-[#FF5A36] dark:hover:text-white font-semibold text-sm transition-colors cursor-pointer"
                    >
                      <MessageSquarePlus className="w-4 h-4" />
                      <span>Looking For · Buyer Request</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenPostAd}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] text-white font-semibold text-sm transition-colors cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Post Free Ad</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        <Suspense fallback={<PageLoaderFallback />}>
        {currentTab === 'estore' && (
          <EStorePage
            stores={eStores}
            onStoresChange={setEStores}
            onBackToMarketplace={() => {
              setEStoreRegister(false);
              setCurrentTab('marketplace');
            }}
            onToast={showToast}
            currentUser={currentUser}
            initialSelectedStore={targetEStoreForView}
            onSelectedStoreChange={handleSelectedStoreChange}
            isAdminLoggedIn={isAdminLoggedIn}
            initialOpenRegisterModal={eStoreRegister}
            onConsumeRegisterModal={() => setEStoreRegister(false)}
          />
        )}

        {currentTab === 'huta_in' && (
          <HutaInPage
            events={events}
            currentUser={currentUser}
            isAdminLoggedIn={isAdminLoggedIn}
            initialSectionFocus={hutaInFocus}
            sectionScrollNonce={hutaInScrollNonce}
            onSectionFocusChange={setHutaInFocus}
            initialOpenTravelVendorApply={travelVendorApply}
            initialVendorSector={travelVendorSector}
            initialVendorRef={travelVendorRef}
            onConsumeVendorLinkIntent={() => {
              setTravelVendorApply(false);
              setTravelVendorSector(undefined);
              setTravelVendorRef(undefined);
            }}
            onNavigateToAdminEvents={handleOpenAdminPortal}
            onOpenAdminTravelControl={() => {
              setInitialAdminTab('travel_bookings');
              handleOpenAdminPortal();
            }}
            onBackToHome={() => setCurrentTab('marketplace')}
            onOpenPostAd={handleOpenPostAd}
            onSelectCategory={(cat, query) => {
              handleSelectCategory(cat, query, true);
            }}
            onOpenLifeHub={handleOpenLifeHub}
            onToast={showToast}
          />
        )}

        {currentTab === 'life_hub' && (
          <SriLankaLifeHubPage
            activeSection={lifeHubFocus}
            onChangeSection={(section) => setLifeHubFocus(section)}
            listings={listings}
            eStores={eStores}
            currentUser={currentUser}
            isAdminLoggedIn={isAdminLoggedIn}
            selectedDistrict={selectedLocation}
            onSelectListing={handleSelectListing}
            onOpenPostAdWithCategory={handleQuickCreateSelectCategory}
            onOpenEStore={(store) => {
              setTargetEStoreForView(store || null);
              setCurrentTab('estore');
              window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
            }}
            onOpenBuyerRequestBoard={() => setCurrentTab('buyer_requests')}
            onBackToHome={() => setCurrentTab('marketplace')}
            onToast={showToast}
          />
        )}

        {currentTab === 'hot_news' && (
          <HotNewsPage
            articles={hotNewsArticles}
            sources={hotNewsSources}
            lastUpdated={hotNewsLastUpdated}
            isLoading={isLoadingHotNews}
            onRefresh={() => loadSriLankaNews(true)}
            onBackToHome={() => setCurrentTab('marketplace')}
            onToast={showToast}
          />
        )}

        {currentTab === 'donate' && (
          <DonateSriLankaPage
            causes={donationCauses}
            liveStatus={donationLiveStatus}
            currentUser={currentUser}
            isAdminLoggedIn={isAdminLoggedIn}
            selectedDistrict={selectedLocation}
            onCausesChange={setDonationCauses}
            onRefreshCauses={fetchDonationCauses}
            onBackToHome={() => setCurrentTab('marketplace')}
            onToast={showToast}
          />
        )}

        {currentTab === 'buyer_requests' && (
          <BuyerRequestsBoard
            requests={buyerRequests}
            currentUser={currentUser}
            isAdminLoggedIn={isAdminLoggedIn}
            listings={listings}
            selectedDistrict={selectedLocation}
            initialOpenPostModal={openBuyerRequestPostModal}
            onConsumeInitialPostModal={() => setOpenBuyerRequestPostModal(false)}
            onBackToHome={() => setCurrentTab('marketplace')}
            onSelectListing={handleSelectListing}
            onRequestsChange={setBuyerRequests}
            onToast={showToast}
          />
        )}

        {currentTab === 'categories' && (
          <AllCategoriesPage
            onBack={() => setCurrentTab('marketplace')}
            onSelectCategory={(cat, query) => {
              handleSelectCategory(cat, query, true);
            }}
            onOpenHotNews={() => setCurrentTab('hot_news')}
            listings={listings}
          />
        )}

        {currentTab === 'districts' && (
          <DistrictCategoryDirectory
            listings={listings}
            onSelectDistrictCategory={(dist, cat) => {
              setSelectedLocation(dist || 'All Sri Lanka');
              setSelectedCategory(cat || 'All');
              setSearchTerm('');
              setCurrentTab('marketplace');
            }}
            onBackToMarketplace={() => setCurrentTab('marketplace')}
          />
        )}

        {currentTab === 'more' && (
          <MorePage
            currentUser={currentUser}
            isAdminLoggedIn={isAdminLoggedIn}
            favoritesCount={favorites.length}
            onSelectTab={(tab) => setCurrentTab(tab)}
            onOpenUserAuth={() => setIsUserAuthOpen(true)}
            onOpenAdminLogin={handleOpenAdminPortal}
            onOpenPostAd={handleOpenPostAd}
            onOpenAppStore={() => setIsAppStoreOpen(true)}
            onOpenChat={() => {
              setChatTargetListing(null);
              setIsChatOpen(true);
            }}
            onChangePassword={() => setIsChangePasswordOpen(true)}
            onLogoutUser={handleLogoutUser}
            onLogoutAdmin={handleLogoutAdmin}
            onBackToHome={() => setCurrentTab('marketplace')}
            onOpenLifeHub={handleOpenLifeHub}
            onToast={showToast}
            onOpenPolicy={handleOpenPolicy}
          />
        )}

        {currentTab === 'user_dashboard' && (
          <UserDashboard
            currentUser={currentUser}
            isAdminLoggedIn={isAdminLoggedIn}
            listings={listings}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onEditListing={handleEditListing}
            onDeleteListing={handleDeleteListing}
            onSelectListing={handleSelectListing}
            onOpenPostAd={handleOpenPostAd}
            onOpenAppStore={() => setIsAppStoreOpen(true)}
            onChangePassword={() => setIsChangePasswordOpen(true)}
            onLogoutUser={handleLogoutUser}
            onBackToMarketplace={() => setCurrentTab('marketplace')}
            onOpenUserAuth={() => setIsUserAuthOpen(true)}
            onOpenAdminLogin={handleOpenAdminPortal}
            onOpenAdminDashboard={handleOpenAdminPortal}
            onOpenChat={() => {
              setChatTargetListing(null);
              setIsChatOpen(true);
            }}
            onSelectTab={(tab) => setCurrentTab(tab)}
            onToast={showToast}
          />
        )}

        {currentTab === 'admin_dashboard' && (
          <DedicatedAdminPortal
            isAdminLoggedIn={isAdminLoggedIn}
            onAdminLoginSuccess={() => {
              setIsAdminLoggedIn(true);
              const syncedUser = api.getCurrentUser();
              if (syncedUser) setCurrentUser(syncedUser);
            }}
            onLogoutAdmin={handleLogoutAdmin}
            onBackToMarketplace={() => setCurrentTab('marketplace')}
            onToast={showToast}
            listings={listings}
            events={events}
            heroAds={heroAds}
            heroSettings={heroSettings}
            videoReels={videoReels}
            onReelsChange={setVideoReels}
            stores={eStores}
            onStoresChange={setEStores}
            onUpdateHeroSettings={handleUpdateHeroSettings}
            onCreateHeroAd={handleCreateHeroAd}
            onUpdateHeroAd={handleUpdateHeroAd}
            onToggleHeroAd={handleToggleHeroAd}
            onDeleteHeroAd={handleDeleteHeroAd}
            promoSlides={promoSlides}
            promoSlidesSettings={promoSlidesSettings}
            onUpdatePromoSlidesSettings={handleUpdatePromoSlidesSettings}
            onCreatePromoSlide={handleCreatePromoSlide}
            onUpdatePromoSlide={handleUpdatePromoSlide}
            onTogglePromoSlide={handleTogglePromoSlide}
            onDeletePromoSlide={handleDeletePromoSlide}
            onReorderPromoSlides={handleReorderPromoSlides}
            initialAdminTab={initialAdminTab}
            onApprove={handleApproveListing}
            onReject={handleRejectListing}
            onVerifyCustomer={handleVerifyCustomer}
            onToggleFeature={handleToggleFeatureListing}
            onToggleVerifyPro={handleToggleVerifyPro}
            onDelete={handleDeleteListing}
            onSelectListing={handleSelectListing}
            onEditListing={handleEditListing}
            onUpdateEvent={(updated) => {
              setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
              setFailedHomeEventImgIds((prev) => {
                const next = { ...prev };
                delete next[updated.id];
                return next;
              });
              setHomeEventIndex(0);
            }}
            onCreateEvent={(created) => {
              setEvents((prev) => [created, ...prev.filter((e) => e.id !== created.id)]);
              setHomeEventIndex(0);
            }}
            onDeleteEvent={(id) => {
              setEvents((prev) => prev.filter((e) => e.id !== id));
              setHomeEventIndex(0);
            }}
            onToggleSpotlightEvent={async (id) => {
              try {
                const updated = await api.toggleSpotlightEvent(id);
                setEvents((prev) => prev.map((e) => (e.id === id ? updated : e)));
                showToast(
                  updated.isSpotlight
                    ? `"${updated.title}" added to Upcoming Spotlight banner!`
                    : `"${updated.title}" removed from Upcoming Spotlight`,
                  'success'
                );
              } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : 'Failed to toggle spotlight';
                showToast(msg, 'error');
              }
            }}
            onRefreshListings={async () => {
              const latest = await api.getListings({ status: 'all' });
              setListings(latest);
            }}
            onClearAllListings={async () => {
              try {
                await api.clearAllListings();
                setListings([]);
                showToast('All advertisements removed. Marketplace is completely fresh!', 'info');
              } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : 'Failed to clear advertisements';
                showToast(msg, 'error');
              }
            }}
          />
        )}
        </Suspense>
        </motion.div>
        </AnimatePresence>
      </main>

      {/* On-Demand Lazy Modals (Only downloaded & mounted when opened) */}
      <Suspense fallback={null}>
      {selectedListing && (
        <AdDetailModal
          listing={selectedListing}
          onClose={() => setSelectedListing(null)}
          currentUser={currentUser}
          isAdminLoggedIn={isAdminLoggedIn}
          isFavorite={Boolean(selectedListing && favorites.includes(selectedListing.id))}
          onToggleFavorite={handleToggleFavorite}
          onEditListing={handleEditListing}
          onDeleteListing={handleDeleteListing}
          onCopyShareLink={handleCopyShareLink}
          isCompared={Boolean(selectedListing && compareIds.includes(selectedListing.id))}
          onToggleCompare={handleToggleCompare}
          onApproveListing={handleApproveListing}
          onRequestOwnerEdit={(listing) => {
            setSelectedListing(null);
            setTargetListingForEdit(listing);
            setIsUserAuthOpen(true);
          }}
          onStartChat={(listing) => {
            setSelectedListing(null);
            setChatTargetListing(listing);
            setIsChatOpen(true);
          }}
          onRecordAction={handleRecordListingAction}
        />
      )}

      {/* Compare Floating Bottom Action Bar */}
      <CompareFloatingBar
        compareListings={compareListings}
        onOpenCompareModal={() => setIsCompareModalOpen(true)}
        onRemoveFromCompare={handleRemoveFromCompare}
        onClearCompare={handleClearCompare}
      />

      {/* Side-by-Side Compare Modal */}
      {isCompareModalOpen && (
        <CompareModal
          isOpen={isCompareModalOpen}
          onClose={() => setIsCompareModalOpen(false)}
          compareListings={compareListings}
          onRemoveFromCompare={handleRemoveFromCompare}
          onClearCompare={handleClearCompare}
          onSelectListing={(listing) => {
            setSelectedListing(listing);
            setIsCompareModalOpen(false);
          }}
        />
      )}

      {/* Real-time Firebase Chat Drawer */}
      {isChatOpen && (
        <ChatDrawer
          isOpen={isChatOpen}
          onClose={() => {
            setIsChatOpen(false);
            setChatTargetListing(null);
          }}
          targetListing={chatTargetListing}
          onSelectListing={(listingId) => {
            const found = listings.find((l) => l.id === listingId);
            if (found) {
              setSelectedListing(found);
              setIsChatOpen(false);
            }
          }}
        />
      )}

      {isQuickCreateOpen && (
        <QuickCreateMenu
          isOpen={isQuickCreateOpen}
          onClose={() => setIsQuickCreateOpen(false)}
          onSelectCategory={handleQuickCreateSelectCategory}
          onSelectVideoReel={isAdminLoggedIn ? handleQuickCreateStory : undefined}
          onSelectEStore={handleQuickCreateEStore}
          onSelectBuyerRequest={handleQuickCreateBuyerRequest}
        />
      )}

      {isQuickStoryOpen && isAdminLoggedIn && (
        <AddStoryModal
          isOpen={isQuickStoryOpen}
          onClose={() => setIsQuickStoryOpen(false)}
          onStoryCreated={(newReel) => {
            setVideoReels((prev) => [newReel, ...prev]);
            setIsQuickStoryOpen(false);
            showToast('Video Story Reel published live!', 'success');
          }}
          currentUser={currentUser}
          onToast={showToast}
        />
      )}

      {isPostAdOpen && (
        <PostAdModal
          isOpen={isPostAdOpen}
          onClose={() => {
            setIsPostAdOpen(false);
            setEditingListing(null);
            setQuickCreateCategory(undefined);
          }}
          onSubmitAd={handleSubmitAd}
          editingListing={editingListing}
          currentUser={currentUser}
          isAdminLoggedIn={isAdminLoggedIn}
          onToast={showToast}
          onSelectListing={(listing) => {
            setSelectedListing(listing);
            setIsPostAdOpen(false);
            setEditingListing(null);
            setQuickCreateCategory(undefined);
          }}
          onOpenMyAds={() => setCurrentTab('user_dashboard')}
          onSwitchToBuyerRequest={handleQuickCreateBuyerRequest}
          initialCategory={
            quickCreateCategory || (selectedCategory !== 'All' ? selectedCategory : undefined)
          }
          initialDistrict={selectedLocation !== 'All Sri Lanka' ? selectedLocation : undefined}
        />
      )}

      {(isAdminLoginOpen || isUserAuthOpen || isChangePasswordOpen) && (
        <AuthModals
          isAdminLoginOpen={isAdminLoginOpen}
          onCloseAdminLogin={() => setIsAdminLoginOpen(false)}
          onAdminLoginSuccess={handleAdminLoginSuccess}
          isUserAuthOpen={isUserAuthOpen}
          onCloseUserAuth={() => {
            setIsUserAuthOpen(false);
            setTargetListingForEdit(null);
            setPendingPostAdAfterAuth(false);
          }}
          onUserAuthSuccess={handleUserAuthSuccess}
          onOpenUserAuth={(mode) => {
            if (mode) setUserAuthInitialMode(mode);
            setIsUserAuthOpen(true);
          }}
          initialMode={userAuthInitialMode}
          isChangePasswordOpen={isChangePasswordOpen}
          onCloseChangePassword={() => setIsChangePasswordOpen(false)}
          currentUser={currentUser}
          targetListingForEdit={targetListingForEdit}
          onToast={showToast}
        />
      )}
      </Suspense>

      {/* Footer (Only on consumer marketplace views, hidden in isolated Admin Portal) */}
      {currentTab !== 'admin_dashboard' && (
        <Footer
          currentTab={currentTab}
          onSelectCategory={(cat) => {
            handleSelectCategory(cat, undefined, true);
          }}
          onSelectLocation={(loc) => {
            setSelectedLocation(loc);
            setCurrentTab('marketplace');
          }}
          onOpenPostAd={handleOpenPostAd}
          onOpenAdminLogin={handleOpenAdminPortal}
          onOpenAppStore={() => setIsAppStoreOpen(true)}
          onSelectTab={setCurrentTab}
          onOpenLifeHub={handleOpenLifeHub}
          onOpenPolicy={handleOpenPolicy}
        />
      )}

      {/* Legal Policies Modal & App Store Modal */}
      <Suspense fallback={null}>
      {policyModalOpen && (
        <LegalPoliciesModal
          isOpen={policyModalOpen}
          initialTab={initialPolicyTab}
          onClose={() => setPolicyModalOpen(false)}
        />
      )}

      {isAppStoreOpen && (
        <AppStoreModal
          isOpen={isAppStoreOpen}
          onClose={() => setIsAppStoreOpen(false)}
          onToast={showToast}
        />
      )}
      </Suspense>

      {/* Floating Install Prompt Banner for Mobile / PWA */}
      {currentTab !== 'admin_dashboard' && (
        <PWAInstallBanner onOpenAppStore={() => setIsAppStoreOpen(true)} />
      )}

      {/* Sticky Bottom Navigation Bar (Hidden in Admin Portal) */}
      {currentTab !== 'admin_dashboard' && (
        <BottomNav
          currentTab={currentTab}
          isAdminLoggedIn={isAdminLoggedIn}
          onSelectTab={(tab) => {
            setCurrentTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenPostAd={handleOpenPostAd}
        />
      )}
    </div>
    </MotionConfig>
  );
}
