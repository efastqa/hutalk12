import { Listing } from '../types';

export interface NotificationPrefs {
  enabled: boolean;
  savedSearchAlerts: boolean;
  newMatchingAds: boolean;
  adApprovals: boolean;
}

export interface SavedSearchAlert {
  id: string;
  category: string;
  district: string;
  searchTerm: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  type: 'saved_search' | 'approval' | 'system';
  listingId?: string;
  createdAt: string;
  read: boolean;
}

const PREFS_KEY = 'huta_notification_prefs';
const SAVED_SEARCHES_KEY = 'huta_saved_searches';
const NOTIFICATIONS_KEY = 'huta_notifications';
const MAX_NOTIFICATIONS = 40;
export const NOTIFICATIONS_UPDATED_EVENT = 'huta-notifications-updated';

const DEFAULT_PREFS: NotificationPrefs = {
  enabled: false,
  savedSearchAlerts: true,
  newMatchingAds: true,
  adApprovals: true,
};

function emitUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
  }
}

export function isPushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestPushPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isPushSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    const prefs = getNotificationPrefs();
    saveNotificationPrefs({ ...prefs, enabled: result === 'granted' });
    return result;
  } catch {
    return Notification.permission;
  }
}

export function getNotificationPrefs(): NotificationPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed.enabled),
      savedSearchAlerts: parsed.savedSearchAlerts !== false,
      newMatchingAds: parsed.newMatchingAds !== false,
      adApprovals: parsed.adApprovals !== false,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveNotificationPrefs(prefs: NotificationPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    emitUpdate();
  } catch {
    // ignore storage errors
  }
}

function normalizeSearchKey(category: string, district: string, searchTerm: string): string {
  return `${(category || 'All').trim().toLowerCase()}|${(district || 'All Sri Lanka').trim().toLowerCase()}|${(searchTerm || '').trim().toLowerCase()}`;
}

export function getSavedSearches(): SavedSearchAlert[] {
  try {
    const raw = localStorage.getItem(SAVED_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object')
      .map((item, idx) => ({
        id:
          typeof item.id === 'string' && item.id
            ? item.id
            : `legacy-${idx}-${normalizeSearchKey(item.category, item.district, item.searchTerm)}`,
        category: typeof item.category === 'string' && item.category ? item.category : 'All',
        district: typeof item.district === 'string' && item.district ? item.district : 'All Sri Lanka',
        searchTerm: typeof item.searchTerm === 'string' ? item.searchTerm : '',
        createdAt:
          typeof item.createdAt === 'string' && item.createdAt
            ? item.createdAt
            : typeof item.date === 'string' && item.date
            ? item.date
            : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

export function isSearchAlreadySaved(category: string, district: string, searchTerm: string): boolean {
  const key = normalizeSearchKey(category, district, searchTerm);
  return getSavedSearches().some(
    (s) => normalizeSearchKey(s.category, s.district, s.searchTerm) === key
  );
}

export function addSavedSearch(params: {
  category: string;
  district: string;
  searchTerm: string;
}): SavedSearchAlert {
  const category = (params.category || 'All').trim();
  const district = (params.district || 'All Sri Lanka').trim();
  const searchTerm = (params.searchTerm || '').trim();
  const key = normalizeSearchKey(category, district, searchTerm);

  const existing = getSavedSearches();
  const found = existing.find((s) => normalizeSearchKey(s.category, s.district, s.searchTerm) === key);
  if (found) return found;

  const entry: SavedSearchAlert = {
    id: `ss-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category,
    district,
    searchTerm,
    createdAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify([entry, ...existing].slice(0, 20)));
    emitUpdate();
  } catch {
    // ignore storage errors
  }
  return entry;
}

export function removeSavedSearch(id: string): void {
  const next = getSavedSearches().filter((s) => s.id !== id);
  try {
    localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(next));
    emitUpdate();
  } catch {
    // ignore storage errors
  }
}

export function removeSavedSearchByCriteria(category: string, district: string, searchTerm: string): void {
  const key = normalizeSearchKey(category, district, searchTerm);
  const next = getSavedSearches().filter(
    (s) => normalizeSearchKey(s.category, s.district, s.searchTerm) !== key
  );
  try {
    localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(next));
    emitUpdate();
  } catch {
    // ignore storage errors
  }
}

export function listingMatchesSavedSearch(listing: Listing, search: SavedSearchAlert): boolean {
  if (!listing) return false;
  if (search.category && search.category !== 'All') {
    if ((listing.category || '').toLowerCase() !== search.category.toLowerCase()) {
      return false;
    }
  }
  if (search.district && search.district !== 'All Sri Lanka') {
    const loc = (listing.location || '').toLowerCase();
    const target = search.district.toLowerCase();
    if (!loc.includes(target)) {
      return false;
    }
  }
  if (search.searchTerm && search.searchTerm.trim()) {
    const term = search.searchTerm.trim().toLowerCase();
    const haystack = `${listing.title || ''} ${listing.description || ''} ${listing.brand || ''} ${listing.model || ''} ${listing.category || ''}`.toLowerCase();
    if (!haystack.includes(term)) {
      return false;
    }
  }
  return true;
}

export function getNotifications(): AppNotification[] {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((n) => n && typeof n.id === 'string' && typeof n.title === 'string');
  } catch {
    return [];
  }
}

export function addNotification(params: {
  title: string;
  body: string;
  type: AppNotification['type'];
  listingId?: string;
}): AppNotification {
  const item: AppNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: params.title,
    body: params.body,
    type: params.type,
    listingId: params.listingId,
    createdAt: new Date().toISOString(),
    read: false,
  };

  try {
    const next = [item, ...getNotifications()].slice(0, MAX_NOTIFICATIONS);
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next));
    emitUpdate();
  } catch {
    // ignore storage errors
  }

  return item;
}

export function markNotificationRead(id: string): void {
  try {
    const next = getNotifications().map((n) => (n.id === id ? { ...n, read: true } : n));
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next));
    emitUpdate();
  } catch {
    // ignore storage errors
  }
}

export function markAllNotificationsRead(): void {
  try {
    const next = getNotifications().map((n) => ({ ...n, read: true }));
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next));
    emitUpdate();
  } catch {
    // ignore storage errors
  }
}

export function clearNotifications(): void {
  try {
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify([]));
    emitUpdate();
  } catch {
    // ignore storage errors
  }
}

export async function sendBrowserPush(
  title: string,
  body: string,
  options?: { listingId?: string; tag?: string; url?: string }
): Promise<boolean> {
  if (!isPushSupported() || Notification.permission !== 'granted') {
    return false;
  }

  const targetUrl =
    options?.url && options.url.startsWith('/')
      ? options.url
      : options?.listingId
      ? `/?ad=${encodeURIComponent(options.listingId)}`
      : '/';

  const notifOptions: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: options?.tag || `huta-${options?.listingId || Date.now()}`,
    data: { url: targetUrl },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, notifOptions);
        return true;
      }
    }
  } catch {
    // Fall back to Notification constructor below
  }

  try {
    new Notification(title, notifOptions);
    return true;
  } catch {
    return false;
  }
}
