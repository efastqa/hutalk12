import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError, isFirestoreCooldownActive, recordFirestoreUnavailableError } from '../firebase';
import { Listing, User, EventItem, HeroAd, HeroAdSettings, PromoSlide, PromoSlidesSettings, HotNewsResponse, ListingReview, ListingReport, SmsGatewayStatus, WhatsAppCloudStatus, CustomDomainStatus, AdminConfig, TwoFactorChallenge, VideoReelItem, EStore, EStoreProduct, BuyerRequest, BuyerRequestOffer, BuyerRequestStatus, BuyerRequestUrgency, DonationCause, DonationCategory, DonationUrgency, DonationStatus, DonationPledge, DonationPledgeType, TravelBooking, TravelPackageCategory, TravelPackageConfig, TravelVehicleTier, TravelBookingStatus, TravelPricingConfig, TravelVendor, TravelVendorReviewStatus, TravelVendorSpecialty, SocietyHelpCategory, SocietyHelpUrgency, SocietyHelpStatus, SocietyReviewStatus, SocietyProofType, SocietyProofDocument, SocietyHelpOffer, SocietyHelpRequest, CommunityAlert, SriLankaDailyRatesPayload } from '../types';
import { DEFAULT_TRAVEL_CONFIG } from '../utils/travelPricing';

const API_BASE = '/api';

// Sri Lankan phone normalizer
function normalizeSriLankanPhone(raw: string): string {
  if (!raw) return '';
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.startsWith('94') && digits.length >= 11) {
    return '0' + digits.substring(2);
  }
  if (digits.startsWith('0') && digits.length === 10) {
    return digits;
  }
  if (digits.length === 9) {
    return '0' + digits;
  }
  return digits;
}

// Local OTP store for client-side SMS verification fallback
interface LocalOtpRecord {
  code: string;
  expiresAt: number;
}
const localOtpMap = new Map<string, LocalOtpRecord>();

// Distinguish genuine Express JSON API responses from static SPA CDN fallbacks (e.g. Vercel 405 or 200 text/html)
function isRealBackendApiResponse(res: Response): boolean {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  return ct.includes('application/json');
}

const STANDALONE_ADMIN_CONFIG_KEY = 'huta_admin_standalone_cfg';
const STANDALONE_USERS_KEY = 'huta_standalone_users';
const STANDALONE_ADMIN_2FA_KEY = 'huta_standalone_admin_2fa';

interface StandaloneAdminConfig extends AdminConfig {
  password: string;
}

function getStandaloneAdminConfig(): StandaloneAdminConfig {
  const fallback: StandaloneAdminConfig = {
    password: 'admin123',
    autoApprove: false,
    twoFactorEnabled: false,
    twoFactorPhone: '0777000111',
    twoFactorMethod: 'sms',
  };
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STANDALONE_ADMIN_CONFIG_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      password: parsed?.password ? String(parsed.password) : 'admin123',
      autoApprove: Boolean(parsed?.autoApprove),
      twoFactorEnabled: Boolean(parsed?.twoFactorEnabled),
      twoFactorPhone: parsed?.twoFactorPhone ? String(parsed.twoFactorPhone) : '0777000111',
      twoFactorMethod: parsed?.twoFactorMethod === 'authenticator' ? 'authenticator' : 'sms',
    };
  } catch {
    return fallback;
  }
}

function saveStandaloneAdminConfig(updates: Partial<StandaloneAdminConfig>): StandaloneAdminConfig {
  const current = getStandaloneAdminConfig();
  const next: StandaloneAdminConfig = {
    ...current,
    ...updates,
    password: updates.password !== undefined ? String(updates.password) : current.password,
  };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STANDALONE_ADMIN_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

function getStandaloneUsers(): User[] {
  const defaults: User[] = [
    {
      id: 'user_demo',
      username: 'demo',
      fullname: 'Kasun Perera',
      email: 'kasun@huta.lk',
      phone: '0771234567',
      securityQuestion: 'What is your favorite city in Sri Lanka?',
      created: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'user_seller',
      username: 'seller',
      fullname: 'Nimali Fernando',
      email: 'nimali@huta.lk',
      phone: '0719876543',
      securityQuestion: 'What was your first vehicle model?',
      created: '2026-01-02T00:00:00.000Z',
    },
    {
      id: 'user_efastqa',
      username: 'efastqa',
      fullname: 'HUTA Admin',
      email: 'efastqa@gmail.com',
      phone: '0777000111',
      role: 'admin',
      securityQuestion: 'What is your favorite city in Sri Lanka?',
      created: '2026-01-03T00:00:00.000Z',
    },
  ];
  if (typeof localStorage === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(STANDALONE_USERS_KEY) || localStorage.getItem('huta_users');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
    const map = new Map<string, User>();
    defaults.forEach((u) => map.set(u.id, u));
    parsed.forEach((u: User) => {
      if (u && u.id) map.set(u.id, u);
    });
    return Array.from(map.values());
  } catch {
    return defaults;
  }
}

function saveStandaloneUsers(users: User[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STANDALONE_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore
  }
}

export function sanitizeForFirestore<T extends Record<string, any>>(obj: T): Record<string, any> {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj
      .filter((item) => item !== undefined)
      .map((item) => (item && typeof item === 'object' ? sanitizeForFirestore(item) : item)) as any;
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      if (value && typeof value === 'object' && !(value instanceof Date)) {
        clean[key] = sanitizeForFirestore(value);
      } else {
        clean[key] = value;
      }
    }
  }
  return clean;
}

function estimateJsonBytes(value: unknown): number {
  try {
    const json = JSON.stringify(value);
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(json).length;
    }
    return json.length * 2;
  } catch {
    return 0;
  }
}

async function shrinkDataUrlInBrowser(dataUrl: string, maxDim: number, quality: number): Promise<string> {
  if (typeof document === 'undefined' || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => {
        try {
          let targetW = img.naturalWidth || img.width || maxDim;
          let targetH = img.naturalHeight || img.height || maxDim;
          if (targetW > maxDim || targetH > maxDim) {
            if (targetW > targetH) {
              targetH = Math.round((targetH * maxDim) / targetW);
              targetW = maxDim;
            } else {
              targetW = Math.round((targetW * maxDim) / targetH);
              targetH = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, targetW);
          canvas.height = Math.max(1, targetH);
          const ctx = canvas.getContext('2d');
          if (!ctx) return resolve(dataUrl);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const reencoded = canvas.toDataURL('image/jpeg', quality);
          resolve(reencoded && reencoded.length > 300 && reencoded.length < dataUrl.length ? reencoded : dataUrl);
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    } catch {
      resolve(dataUrl);
    }
  });
}

async function fitListingWithinFirestoreBudget(
  listing: Record<string, any>,
  uploadFn?: (imgData: string, name?: string) => Promise<{ url?: string }>,
  maxBytes = 420000
): Promise<Record<string, any>> {
  const candidate: Record<string, any> = sanitizeForFirestore(listing);
  if (estimateJsonBytes(candidate) <= maxBytes) {
    return candidate;
  }

  const images: string[] = Array.isArray(candidate.images)
    ? [...candidate.images]
    : candidate.image
    ? [String(candidate.image)]
    : [];

  // Step 1: Re-compress oversized embedded data:image strings down proportionally in browser canvas
  if (images.length > 0) {
    const perImageBudget = Math.max(55000, Math.floor((maxBytes - 80000) / Math.max(1, images.length + 1)));
    const steps: Array<{ maxDim: number; quality: number }> = [
      { maxDim: 600, quality: 0.6 },
      { maxDim: 480, quality: 0.48 },
      { maxDim: 360, quality: 0.38 },
    ];
    for (let i = 0; i < images.length; i++) {
      let current = images[i];
      if (typeof current === 'string' && current.startsWith('data:image/') && current.length > perImageBudget) {
        for (const step of steps) {
          current = await shrinkDataUrlInBrowser(current, step.maxDim, step.quality);
          if (current.length <= perImageBudget) break;
        }
        images[i] = current;
      }
    }
    candidate.images = images;
    candidate.image = images[0] || candidate.image;
  }

  if (estimateJsonBytes(candidate) <= maxBytes) {
    return candidate;
  }

  // Step 2: Offload trailing base64 photos to server /uploads/images/ if still above Firestore's 1 MiB ceiling
  for (let i = images.length - 1; i >= 0 && estimateJsonBytes(candidate) > maxBytes; i--) {
    const img = images[i];
    if (typeof img === 'string' && img.startsWith('data:image/')) {
      let replacementUrl = '';
      if (uploadFn) {
        try {
          const uploaded = await uploadFn(img, `ad-img-${candidate.id || 'item'}-${i}.jpg`);
          if (uploaded?.url) {
            replacementUrl = uploaded.url;
          }
        } catch {
          // upload unavailable
        }
      }
      if (replacementUrl) {
        images[i] = replacementUrl;
      } else if (i > 0) {
        // Keep cover image at index 0; drop overflow trailing duplicate/giant raw blobs only as last resort
        images.splice(i, 1);
      } else {
        images[0] = 'https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?auto=format&fit=crop&w=800&q=80';
      }
      candidate.images = images;
      candidate.image = images[0] || candidate.image;
    }
  }

  return sanitizeForFirestore(candidate);
}

async function fitEStoreWithinFirestoreBudget(
  store: Record<string, any>,
  uploadFn?: (imgData: string, name?: string) => Promise<{ url?: string }>,
  maxBytes = 820000
): Promise<Record<string, any>> {
  const candidate: Record<string, any> = sanitizeForFirestore(store);
  if (estimateJsonBytes(candidate) <= maxBytes) {
    return candidate;
  }

  const shrinkOrUpload = async (val: any, tag: string, maxDim: number): Promise<any> => {
    if (typeof val !== 'string' || !val.startsWith('data:image/')) return val;
    const compact = await shrinkDataUrlInBrowser(val, maxDim, 0.56);
    if (compact.length <= 75000) return compact;
    if (uploadFn) {
      try {
        const uploaded = await uploadFn(compact, `${tag}.jpg`);
        if (uploaded?.url) return uploaded.url;
      } catch {
        // upload unavailable
      }
    }
    return await shrinkDataUrlInBrowser(compact, Math.min(360, maxDim), 0.4);
  };

  if (candidate.logo) {
    candidate.logo = await shrinkOrUpload(candidate.logo, `estore-${candidate.id || 'shop'}-logo`, 400);
  }
  if (candidate.bannerImage) {
    candidate.bannerImage = await shrinkOrUpload(candidate.bannerImage, `estore-${candidate.id || 'shop'}-banner`, 720);
  }
  if (Array.isArray(candidate.products)) {
    for (let i = 0; i < candidate.products.length && estimateJsonBytes(candidate) > maxBytes; i++) {
      const prod = candidate.products[i];
      if (prod && prod.image) {
        prod.image = await shrinkOrUpload(prod.image, `estore-${candidate.id || 'shop'}-p${i}`, 480);
      }
    }
  }

  return sanitizeForFirestore(candidate);
}

async function fitSocietyRequestWithinFirestoreBudget(
  requestItem: Record<string, any>,
  uploadFn?: (imgData: string, name?: string) => Promise<{ url?: string }>,
  maxBytes = 820000
): Promise<Record<string, any>> {
  const candidate: Record<string, any> = sanitizeForFirestore(requestItem);

  const optimizeUrl = async (val: any, tag: string, maxDim: number): Promise<any> => {
    if (typeof val !== 'string' || !val.startsWith('data:image/')) return val;
    const compact = await shrinkDataUrlInBrowser(val, maxDim, 0.65);
    if (uploadFn) {
      try {
        const uploaded = await uploadFn(compact, `${tag}.jpg`);
        if (uploaded?.url) return uploaded.url;
      } catch {
        // fallback to in-doc compressed jpeg
      }
    }
    if (compact.length <= 85000) return compact;
    return await shrinkDataUrlInBrowser(compact, Math.min(480, maxDim), 0.45);
  };

  if (Array.isArray(candidate.images)) {
    for (let i = 0; i < candidate.images.length; i++) {
      candidate.images[i] = await optimizeUrl(
        candidate.images[i],
        `soc-${candidate.id || 'appeal'}-img${i}`,
        840
      );
    }
  }
  if (Array.isArray(candidate.proofs)) {
    for (let i = 0; i < candidate.proofs.length; i++) {
      const p = candidate.proofs[i];
      if (p && p.imageUrl) {
        p.imageUrl = await optimizeUrl(
          p.imageUrl,
          `soc-${candidate.id || 'appeal'}-proof${i}`,
          960
        );
      }
    }
  }

  if (estimateJsonBytes(candidate) <= maxBytes) {
    return sanitizeForFirestore(candidate);
  }

  // Aggressive pass if user added many photos offline without upload endpoint
  if (Array.isArray(candidate.images)) {
    for (let i = 0; i < candidate.images.length && estimateJsonBytes(candidate) > maxBytes; i++) {
      if (typeof candidate.images[i] === 'string' && candidate.images[i].startsWith('data:image/')) {
        candidate.images[i] = await shrinkDataUrlInBrowser(candidate.images[i], 420, 0.38);
      }
    }
  }
  if (Array.isArray(candidate.proofs)) {
    for (let i = 0; i < candidate.proofs.length && estimateJsonBytes(candidate) > maxBytes; i++) {
      const p = candidate.proofs[i];
      if (p && typeof p.imageUrl === 'string' && p.imageUrl.startsWith('data:image/')) {
        p.imageUrl = await shrinkDataUrlInBrowser(p.imageUrl, 520, 0.42);
      }
    }
  }

  return sanitizeForFirestore(candidate);
}

// Prevent repeated Firestore hits during daily quota exhaustion or offline/billing cooldown (10-min cooldown)
function isFirestoreQuotaActive(): boolean {
  return isFirestoreCooldownActive();
}

function recordFirestoreError(err: any): boolean {
  return recordFirestoreUnavailableError(err);
}

export const api = {
  // -------------------------------------------------------------
  // Real-Time Marketplace Listings (backed by Cloud Firestore)
  // -------------------------------------------------------------

  /**
   * Subscribe to live real-time listing updates across all devices & deployments
   */
  subscribeToListings(
    callback: (listings: Listing[]) => void,
    onStatusChange?: (status: 'live' | 'reconnecting' | 'offline') => void
  ): () => void {
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;
    let eventSource: EventSource | null = null;
    let unsubFirestore: (() => void) | null = null;
    let sseConnected = false;
    let fsConnected = false;
    let disposed = false;

    const sseMap = new Map<string, Listing>();
    const fsMap = new Map<string, Listing>();
    const deletedIds = new Set<string>();

    const sortListings = (list: Listing[]) =>
      [...list].sort(
        (a, b) =>
          new Date(b.createdAt || b.date || 0).getTime() -
          new Date(a.createdAt || a.date || 0).getTime()
      );

    const normalizeListing = (raw: Listing, fallbackId?: string): Listing => ({
      ...raw,
      id: raw.id || fallbackId || '',
    });

    const updateStatus = () => {
      if (disposed || !onStatusChange) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        onStatusChange('offline');
        return;
      }
      onStatusChange(sseConnected || fsConnected ? 'live' : 'reconnecting');
    };

    const emitMerged = () => {
      if (disposed) return;
      const merged = new Map<string, Listing>();

      for (const [id, item] of sseMap.entries()) {
        if (!deletedIds.has(id)) {
          merged.set(id, item);
        }
      }

      for (const [id, fsItem] of fsMap.entries()) {
        if (deletedIds.has(id)) continue;
        const sseItem = merged.get(id);
        if (!sseItem) {
          merged.set(id, fsItem);
          continue;
        }
        const fsUpdated = new Date(fsItem.updatedAt || fsItem.createdAt || fsItem.date || 0).getTime();
        const sseUpdated = new Date(sseItem.updatedAt || sseItem.createdAt || sseItem.date || 0).getTime();
        if (fsUpdated > sseUpdated) {
          merged.set(id, fsItem);
        }
      }

      callback(sortListings(Array.from(merged.values())));
    };

    const fetchRestListings = async (): Promise<Listing[]> => {
      try {
        const res = await fetch(`${API_BASE}/listings?status=all&compact=1`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            sseMap.clear();
            for (const item of data) {
              if (item && item.id) {
                deletedIds.delete(item.id);
                sseMap.set(item.id, normalizeListing(item));
              }
            }
            emitMerged();
            return sortListings(data);
          }
        }
      } catch {
        // ignore network error
      }
      return [];
    };

    const startRestFallback = () => {
      if (fallbackTimer || disposed) return;
      fetchRestListings().catch(() => {});
      fallbackTimer = setInterval(() => {
        if (!sseConnected && !fsConnected) {
          fetchRestListings().catch(() => {});
        }
      }, 15000);
    };

    updateStatus();

    // 1. Primary Real-Time Server-Sent Events (SSE) stream (instant <100ms updates to Admin Panel & Marketplace)
    if (typeof window !== 'undefined' && typeof EventSource !== 'undefined') {
      try {
        eventSource = new EventSource(`${API_BASE}/listings/stream`);

        const handleSsePayload = (rawData: string) => {
          if (disposed) return;
          try {
            const payload = JSON.parse(rawData) as {
              type?: string;
              listing?: Listing | null;
              deletedId?: string | null;
              listings?: Listing[];
            };

            if (payload.type === 'clear') {
              sseMap.clear();
              fsMap.clear();
            }

            if (payload.deletedId) {
              deletedIds.add(payload.deletedId);
              sseMap.delete(payload.deletedId);
              fsMap.delete(payload.deletedId);
            }

            if (Array.isArray(payload.listings)) {
              const incomingIds = new Set<string>();
              sseMap.clear();
              for (const rawItem of payload.listings) {
                if (rawItem && rawItem.id) {
                  incomingIds.add(rawItem.id);
                  deletedIds.delete(rawItem.id);
                  sseMap.set(rawItem.id, normalizeListing(rawItem));
                }
              }
              if (payload.type === 'init' || payload.type === 'delete') {
                for (const existingFsId of Array.from(fsMap.keys())) {
                  if (!incomingIds.has(existingFsId) && payload.deletedId === existingFsId) {
                    fsMap.delete(existingFsId);
                  }
                }
              }
            } else if (payload.listing && payload.listing.id) {
              deletedIds.delete(payload.listing.id);
              sseMap.set(payload.listing.id, normalizeListing(payload.listing));
            }

            sseConnected = true;
            updateStatus();
            emitMerged();
          } catch {
            // ignore malformed event frame
          }
        };

        eventSource.addEventListener('listings', (ev) => {
          handleSsePayload((ev as MessageEvent).data);
        });
        eventSource.onmessage = (ev) => {
          handleSsePayload(ev.data);
        };
        eventSource.onopen = () => {
          sseConnected = true;
          updateStatus();
        };
        eventSource.onerror = () => {
          sseConnected = false;
          updateStatus();
        };
      } catch {
        startRestFallback();
      }
    } else {
      startRestFallback();
    }

    // 2. Real-Time Cloud Firestore listener (cross-container / direct Firestore writes)
    if (!isFirestoreQuotaActive()) {
      try {
        const colRef = collection(db, 'listings');
        unsubFirestore = onSnapshot(
          colRef,
          (snapshot) => {
            if (disposed) return;
            for (const change of snapshot.docChanges()) {
              if (change.type === 'removed') {
                const removedId = change.doc.id;
                deletedIds.add(removedId);
                fsMap.delete(removedId);
                sseMap.delete(removedId);
              }
            }

            fsMap.clear();
            snapshot.forEach((docSnap) => {
              const normalized = normalizeListing(docSnap.data() as Listing, docSnap.id);
              if (normalized.id) {
                deletedIds.delete(normalized.id);
                fsMap.set(normalized.id, normalized);
              }
            });

            fsConnected = true;
            updateStatus();
            emitMerged();
          },
          (err) => {
            const msg = err?.message || String(err);
            if (msg.includes('Disconnecting idle stream') || msg.includes('CANCELLED')) {
              return;
            }
            fsConnected = false;
            recordFirestoreError(err);
            updateStatus();
            if (!sseConnected) {
              startRestFallback();
            }
          }
        );
      } catch (err) {
        fsConnected = false;
        recordFirestoreError(err);
        updateStatus();
        if (!sseConnected) {
          startRestFallback();
        }
      }
    } else {
      startRestFallback();
    }

    // Resync automatically on reconnect or tab focus
    const handleOnline = () => {
      updateStatus();
      fetchRestListings().catch(() => {});
    };
    const handleOffline = () => {
      updateStatus();
    };
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchRestListings().catch(() => {});
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      disposed = true;
      try {
        if (eventSource) eventSource.close();
      } catch {
        // ignore
      }
      try {
        if (unsubFirestore) unsubFirestore();
      } catch {
        // ignore
      }
      if (fallbackTimer) clearInterval(fallbackTimer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  },

  async getListings(params?: {
    status?: string;
    category?: string;
    location?: string;
    search?: string;
    minPrice?: number;
    maxPrice?: number;
    sort?: string;
    userId?: string;
    limit?: number;
    offset?: number;
    compact?: boolean;
  }): Promise<Listing[]> {
    let listings: Listing[] = [];

    // 1. Primary Source: Cloud Firestore (shared across Vercel and Cloud Run)
    if (!isFirestoreQuotaActive()) {
      try {
        const colRef = collection(db, 'listings');
        const snap = await getDocs(colRef);
        if (!snap.empty) {
          snap.forEach((d) => {
            listings.push(d.data() as Listing);
          });
        }
      } catch (firestoreErr) {
        if (!recordFirestoreError(firestoreErr)) {
          console.warn('Direct Firestore fetch error, trying backend API:', firestoreErr);
        }
      }
    }

    // 2. Also fetch and merge from backend API to ensure no ads are missed
    const listingMap = new Map<string, Listing>();
    for (const l of listings) {
      if (l && l.id) listingMap.set(l.id, l);
    }

    try {
      const searchParams = new URLSearchParams();
      if (params?.status) searchParams.set('status', params.status);
      if (params?.category) searchParams.set('category', params.category);
      if (params?.location) searchParams.set('location', params.location);
      if (params?.search) searchParams.set('search', params.search);
      if (params?.minPrice !== undefined) searchParams.set('minPrice', params.minPrice.toString());
      if (params?.maxPrice !== undefined) searchParams.set('maxPrice', params.maxPrice.toString());
      if (params?.sort) searchParams.set('sort', params.sort);
      if (params?.userId) searchParams.set('userId', params.userId);
      if (params?.limit !== undefined) searchParams.set('limit', params.limit.toString());
      if (params?.offset !== undefined) searchParams.set('offset', params.offset.toString());
      searchParams.set('compact', params?.compact === false ? '0' : '1');

      const res = await fetch(`${API_BASE}/listings?${searchParams.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const apiListings = await res.json();
        if (Array.isArray(apiListings)) {
          for (const l of apiListings) {
            if (l && l.id) {
              const existing = listingMap.get(l.id);
              if (!existing) {
                listingMap.set(l.id, l);
              } else {
                const apiTs = new Date(l.updatedAt || l.createdAt || l.date || 0).getTime();
                const fsTs = new Date(existing.updatedAt || existing.createdAt || existing.date || 0).getTime();
                if (apiTs >= fsTs) {
                  // Preserve full Firestore gallery if REST returned compact single cover image
                  const mergedImages =
                    (l.images?.length || 0) <= 1 && (existing.images?.length || 0) > 1
                      ? existing.images
                      : l.images;
                  listingMap.set(l.id, { ...l, images: mergedImages });
                }
              }
            }
          }
        }
      }
    } catch {
      // Backend not available (e.g. running standalone on Vercel)
    }

    listings = Array.from(listingMap.values());

    // 3. Client-side filtering
    let filtered = [...listings];

    if (params?.status && params.status !== 'all') {
      filtered = filtered.filter((l) => l.status === params.status);
    }

    if (params?.category && params.category !== 'All') {
      filtered = filtered.filter((l) => l.category.toLowerCase() === params.category!.toLowerCase());
    }

    if (params?.location && params.location !== 'All') {
      filtered = filtered.filter(
        (l) =>
          (l.district && l.district.toLowerCase() === params.location!.toLowerCase()) ||
          (l.location && l.location.toLowerCase().includes(params.location!.toLowerCase()))
      );
    }

    if (params?.search) {
      const queryStr = params.search.toLowerCase().trim();
      filtered = filtered.filter(
        (l) =>
          l.title.toLowerCase().includes(queryStr) ||
          l.description.toLowerCase().includes(queryStr) ||
          l.location.toLowerCase().includes(queryStr) ||
          (l.district && l.district.toLowerCase().includes(queryStr))
      );
    }

    if (params?.minPrice !== undefined) {
      filtered = filtered.filter((l) => l.price >= params.minPrice!);
    }

    if (params?.maxPrice !== undefined) {
      filtered = filtered.filter((l) => l.price <= params.maxPrice!);
    }

    if (params?.userId) {
      filtered = filtered.filter((l) => l.userId === params.userId);
    }

    // Sort
    if (params?.sort === 'price_asc') {
      filtered.sort((a, b) => a.price - b.price);
    } else if (params?.sort === 'price_desc') {
      filtered.sort((a, b) => b.price - a.price);
    } else {
      filtered.sort((a, b) => new Date(b.createdAt || b.date || 0).getTime() - new Date(a.createdAt || a.date || 0).getTime());
    }

    return filtered;
  },

  async getListingById(id: string): Promise<Listing> {
    // Check Firestore directly unless in quota cooldown
    if (!isFirestoreQuotaActive()) {
      try {
        const docRef = doc(db, 'listings', id);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          return snap.data() as Listing;
        }
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    const res = await fetch(`${API_BASE}/listings/${id}`);
    if (!res.ok) {
      throw new Error('Listing not found');
    }
    return res.json();
  },

  async getListing(id: string): Promise<Listing> {
    return this.getListingById(id);
  },

  async createListing(data: Partial<Listing> & { isAdminLoggedIn?: boolean }): Promise<Listing> {
    const adminConfig = await api.getAdminConfig().catch(() => ({ autoApprove: false }));
    const autoApprove = adminConfig.autoApprove !== undefined ? Boolean(adminConfig.autoApprove) : false;
    const initialStatus = (data.status === 'approved' || autoApprove) ? 'approved' : 'pending';

    const id = data.id || `ad-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    const loc = String(data.location || data.district || 'Colombo').trim() || 'Colombo';
    const dist = String(data.district || data.location || 'Colombo').trim() || 'Colombo';
    const phoneVal = String(data.phone || '').trim() || '0771234567';
    const titleVal = String(data.title || '').trim();
    const descVal = String(data.description || '').trim() || `${titleVal || 'Item'} in ${loc}. For inquiries or inspection, please contact ${phoneVal}.`;

    const rawListing: Record<string, any> = {
      id,
      title: titleVal,
      category: String(data.category || 'Other').trim() || 'Other',
      price: Number(data.price) || 0,
      pricingType: data.pricingType || (data.category === 'Services' ? 'starting_at' : 'fixed'),
      phone: phoneVal,
      location: loc,
      district: dist,
      description: descVal,
      image: (data.images && data.images.length > 0 && data.images[0]) ? data.images[0] : (data.image || 'https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?auto=format&fit=crop&w=800&q=80'),
      images: (data.images && data.images.length > 0) ? data.images : [data.image || 'https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?auto=format&fit=crop&w=800&q=80'],
      status: data.status || initialStatus,
      isFeatured: Boolean(data.isFeatured),
      views: Number(data.views) || 0,
      isVerifiedPro: Boolean(data.isVerifiedPro),
      userId: data.userId || api.getCurrentUser()?.id || 'guest',
      sellerName: data.sellerName || api.getCurrentUser()?.fullname || 'Direct Seller',
      createdAt: data.createdAt || now,
      updatedAt: now,
      date: now.split('T')[0],
    };

    if (data.itemCondition) rawListing.itemCondition = data.itemCondition;
    if (data.brand) rawListing.brand = data.brand;
    if (data.model) rawListing.model = data.model;
    if (data.serviceTrade) rawListing.serviceTrade = data.serviceTrade;
    if (data.serviceArea) rawListing.serviceArea = data.serviceArea;
    if (data.isEmergency247 !== undefined) rawListing.isEmergency247 = Boolean(data.isEmergency247);
    if (data.propertyType) rawListing.propertyType = data.propertyType;
    if (data.propertySize) rawListing.propertySize = data.propertySize;
    if (data.bedrooms !== undefined && data.bedrooms !== '') rawListing.bedrooms = data.bedrooms;
    if (data.bathrooms !== undefined && data.bathrooms !== '') rawListing.bathrooms = data.bathrooms;
    if (data.maxGuests !== undefined && data.maxGuests !== '') rawListing.maxGuests = data.maxGuests;
    if (Array.isArray(data.amenities) && data.amenities.length > 0) rawListing.amenities = data.amenities;
    if (data.vehicleListingType) rawListing.vehicleListingType = data.vehicleListingType;
    if (data.vehicleType) rawListing.vehicleType = data.vehicleType;
    if (data.vehicleYear !== undefined && data.vehicleYear !== '') rawListing.vehicleYear = data.vehicleYear;
    if (data.vehicleMileage !== undefined && data.vehicleMileage !== '') rawListing.vehicleMileage = data.vehicleMileage;
    if (data.fuelType) rawListing.fuelType = data.fuelType;
    if (data.transmission) rawListing.transmission = data.transmission;
    if (data.rentalDriverOption) rawListing.rentalDriverOption = data.rentalDriverOption;
    if (data.electronicsSubcategory) rawListing.electronicsSubcategory = data.electronicsSubcategory;
    if (data.womensSubcategory) rawListing.womensSubcategory = data.womensSubcategory;
    if (data.mensSubcategory) rawListing.mensSubcategory = data.mensSubcategory;
    if (data.beautySubcategory) rawListing.beautySubcategory = data.beautySubcategory;
    if (data.storageCapacity) rawListing.storageCapacity = data.storageCapacity;
    if (data.jobType) rawListing.jobType = data.jobType;
    if (data.salaryPeriod) rawListing.salaryPeriod = data.salaryPeriod;
    if (data.watermarked !== undefined) rawListing.watermarked = Boolean(data.watermarked);

    if (data.videoUrl) {
      let finalVideoUrl = String(data.videoUrl).trim();
      if (finalVideoUrl.startsWith('data:video')) {
        try {
          const uploaded = await api.uploadVideo(finalVideoUrl, `ad-video-${id}.mp4`);
          if (uploaded?.url) {
            finalVideoUrl = uploaded.url;
          }
        } catch {
          if (finalVideoUrl.length > 500000) {
            finalVideoUrl = '';
          }
        }
      }
      if (finalVideoUrl) {
        rawListing.videoUrl = finalVideoUrl;
      }
    }

    // Ensure images stay compact and safely within Cloud Firestore's 1 MiB document ceiling
    if (Array.isArray(rawListing.images) && rawListing.images.length > 0) {
      const processedImages: string[] = [];
      for (let i = 0; i < rawListing.images.length; i++) {
        const img = rawListing.images[i];
        if (img && typeof img === 'string') {
          if (img.startsWith('data:image')) {
            api.uploadImage(img, `ad-img-${id}-${i}.jpg`).catch(() => {});
          }
          processedImages.push(img);
        }
      }
      if (processedImages.length > 0) {
        rawListing.images = processedImages;
        rawListing.image = processedImages[0];
      }
    } else if (rawListing.image && typeof rawListing.image === 'string') {
      if (rawListing.image.startsWith('data:image')) {
        api.uploadImage(rawListing.image, `ad-img-${id}-cover.jpg`).catch(() => {});
      }
      rawListing.images = [rawListing.image];
    }

    const newListing = (await fitListingWithinFirestoreBudget(
      rawListing,
      (imgData, name) => api.uploadImage(imgData, name)
    )) as Listing;

    let firestoreSaved = false;
    let apiSaved = false;
    let savedFromApi: Listing | null = null;
    let lastErrorMessage = '';

    // 1. Write to shared Cloud Firestore (reflects across all devices & deployments immediately)
    try {
      await setDoc(doc(db, 'listings', id), newListing);
      firestoreSaved = true;
    } catch (fsErr) {
      lastErrorMessage = fsErr instanceof Error ? fsErr.message : String(fsErr);
      recordFirestoreError(fsErr);
      console.warn('Failed to write listing to Firestore directly:', fsErr);
    }

    // 2. Also persist via backend REST API (triggers instant SSE broadcast to Admin Panel)
    try {
      const res = await fetch(`${API_BASE}/listings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newListing),
      });
      if (res.ok) {
        const parsed = await res.json().catch(() => null);
        if (parsed && parsed.id) {
          savedFromApi = parsed;
          apiSaved = true;
        }
      } else {
        const errJson = await res.json().catch(() => ({}));
        lastErrorMessage = errJson?.error || `Server returned status ${res.status}`;
        console.warn('Backend API /listings rejected:', res.status, errJson);
      }
    } catch (netErr) {
      if (!lastErrorMessage) {
        lastErrorMessage = netErr instanceof Error ? netErr.message : 'Network error';
      }
    }

    if (!firestoreSaved && !apiSaved) {
      throw new Error(
        lastErrorMessage
          ? `Could not publish advertisement (${lastErrorMessage}). Please try again or reduce photo size.`
          : 'Could not save advertisement to the server or cloud database. Please check your connection and try again.'
      );
    }

    const finalSaved = savedFromApi || newListing;
    if (!api.getCurrentUser()) {
      api.addGuestListingId(finalSaved.id);
    }

    return finalSaved;
  },

  getGuestListingIds(): string[] {
    try {
      const stored = localStorage.getItem('huta_guest_ad_ids');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  },

  addGuestListingId(id: string): void {
    try {
      const current = this.getGuestListingIds();
      if (!current.includes(id)) {
        current.unshift(id);
        localStorage.setItem('huta_guest_ad_ids', JSON.stringify(current));
      }
    } catch {
      // ignore
    }
  },

  removeGuestListingId(id: string): void {
    try {
      const current = this.getGuestListingIds().filter((adId) => adId !== id);
      localStorage.setItem('huta_guest_ad_ids', JSON.stringify(current));
    } catch {
      // ignore
    }
  },

  async updateListing(id: string, data: Partial<Listing>): Promise<Listing> {
    const updatedAt = new Date().toISOString();
    const updates = await fitListingWithinFirestoreBudget(
      { ...data, updatedAt },
      (imgData, name) => api.uploadImage(imgData, name)
    );

    let firestoreSaved = false;
    let apiSaved = false;
    let savedFromApi: Listing | null = null;

    // 1. Update in Firestore
    try {
      await setDoc(doc(db, 'listings', id), updates, { merge: true });
      firestoreSaved = true;
    } catch (fsErr) {
      recordFirestoreError(fsErr);
      console.warn('Firestore update listing error:', fsErr);
    }

    // 2. Also update backend API if reachable
    try {
      const res = await fetch(`${API_BASE}/listings/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        savedFromApi = await res.json().catch(() => null);
        apiSaved = Boolean(savedFromApi);
      }
    } catch {
      // Standalone
    }

    if (!firestoreSaved && !apiSaved) {
      throw new Error('Could not update advertisement in the database. Please try again.');
    }

    if (savedFromApi) {
      return savedFromApi;
    }

    try {
      return await this.getListingById(id);
    } catch {
      return { id, ...updates } as Listing;
    }
  },

  async approveListing(id: string, verificationNotes?: string): Promise<Listing> {
    try {
      const res = await fetch(`/api/listings/${id}/approve`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationNotes }),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // fallback
    }
    return this.updateListing(id, {
      status: 'approved',
      verificationStatus: 'verified_with_customer',
      ...(verificationNotes ? { verificationNotes } : {}),
    });
  },

  async verifyListingWithCustomer(
    id: string,
    data: {
      verificationNotes: string;
      verificationStatus?: 'unverified' | 'verified_with_customer' | 'deltas_found';
      status?: 'approved' | 'pending' | 'rejected';
    }
  ): Promise<Listing> {
    try {
      const res = await fetch(`/api/listings/${id}/verify-customer`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // fallback
    }
    return this.updateListing(id, data);
  },

  async rejectListing(id: string, verificationNotes?: string): Promise<Listing> {
    try {
      const res = await fetch(`/api/listings/${id}/reject`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationNotes }),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // fallback
    }
    return this.updateListing(id, {
      status: 'rejected',
      verificationStatus: 'deltas_found',
      ...(verificationNotes ? { verificationNotes } : {}),
    });
  },

  async toggleFeatureListing(id: string): Promise<Listing> {
    const current = await this.getListingById(id);
    return this.updateListing(id, { isFeatured: !current.isFeatured });
  },

  async toggleVerifyPro(id: string): Promise<Listing> {
    const current = await this.getListingById(id);
    return this.updateListing(id, { isVerifiedPro: !current.isVerifiedPro });
  },

  async incrementView(id: string): Promise<{ views: number }> {
    let views = 1;
    try {
      const docRef = doc(db, 'listings', id);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const current = snap.data() as Listing;
        views = (Number(current.views) || 0) + 1;
        await updateDoc(docRef, { views });
      }
    } catch (fsErr) {
      console.warn('Firestore incrementView error:', fsErr);
    }

    try {
      const res = await fetch(`${API_BASE}/listings/${id}/view`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data.views) views = data.views;
      }
    } catch {
      // Standalone
    }

    return { views };
  },

  async recordListingAction(id: string, actionType: 'whatsapp' | 'phone' | 'share'): Promise<void> {
    try {
      const docRef = doc(db, 'listings', id);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const current = snap.data() as Listing;
        if (actionType === 'whatsapp') {
          const count = (Number(current.whatsappClicks) || 0) + 1;
          await updateDoc(docRef, { whatsappClicks: count });
        } else if (actionType === 'phone') {
          const count = (Number(current.phoneClicks) || 0) + 1;
          await updateDoc(docRef, { phoneClicks: count });
        }
      }
    } catch {
      // ignore
    }

    try {
      await fetch(`${API_BASE}/listings/${id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionType }),
      });
    } catch {
      // ignore
    }
  },

  async deleteListing(id: string): Promise<{ success: boolean }> {
    try {
      await deleteDoc(doc(db, 'listings', id));
    } catch (fsErr) {
      console.warn('Firestore delete error:', fsErr);
    }

    try {
      await fetch(`${API_BASE}/listings/${id}`, { method: 'DELETE' });
    } catch {
      // Standalone
    }

    this.removeGuestListingId(id);
    return { success: true };
  },

  // Update item availability (available, reserved, sold)
  async updateAvailabilityStatus(id: string, availabilityStatus: 'available' | 'reserved' | 'sold'): Promise<Listing> {
    return this.updateListing(id, { availabilityStatus });
  },

  // -------------------------------------------------------------
  // Customer Reviews & Seller Ratings
  // -------------------------------------------------------------

  async getListingReviews(listingId: string): Promise<ListingReview[]> {
    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'reviews'));
        const list: ListingReview[] = [];
        snap.forEach((d) => {
          const rev = d.data() as ListingReview;
          if (rev.listingId === listingId) {
            list.push(rev);
          }
        });
        list.sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());
        if (list.length > 0) return list;
      } catch (e) {
        if (!recordFirestoreError(e)) {
          console.warn('Firestore getReviews error:', e);
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/listings/${listingId}/reviews`);
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Standalone fallback
    }

    return [];
  },

  async addReview(listingId: string, review: {
    authorName: string;
    rating: number;
    comment: string;
    verifiedBuyer?: boolean;
  }): Promise<{ review: ListingReview; listing: Partial<Listing> }> {
    const id = `rev-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const cleanReview: ListingReview = {
      id,
      listingId,
      authorName: review.authorName.trim() || 'Verified Customer',
      rating: Math.max(1, Math.min(5, Math.round(review.rating || 5))),
      comment: review.comment.trim(),
      verifiedBuyer: Boolean(review.verifiedBuyer),
      date: now.split('T')[0],
      createdAt: now,
    };

    // Call server API for cache update & rating recalculation
    try {
      const res = await fetch(`${API_BASE}/listings/${listingId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanReview),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Standalone
    }

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'reviews', id), sanitizeForFirestore(cleanReview));
      } catch (e) {
        recordFirestoreError(e);
      }
    }

    return { review: cleanReview, listing: { id: listingId } };
  },

  // -------------------------------------------------------------
  // Community Trust & Safety Flagging (Reports)
  // -------------------------------------------------------------

  async reportListing(listingId: string, report: {
    listingTitle: string;
    reason: ListingReport['reason'];
    details: string;
    reporterContact?: string;
  }): Promise<{ success: boolean; report: ListingReport }> {
    const id = `rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const cleanReport: ListingReport = {
      id,
      listingId,
      listingTitle: report.listingTitle,
      reason: report.reason,
      details: report.details.trim(),
      reporterContact: report.reporterContact ? report.reporterContact.trim() : undefined,
      createdAt: now,
      status: 'pending',
    };

    // Call server API first
    try {
      const res = await fetch(`${API_BASE}/listings/${listingId}/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanReport),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Standalone
    }

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'reports', id), sanitizeForFirestore(cleanReport));
      } catch (e) {
        recordFirestoreError(e);
      }
    }

    return { success: true, report: cleanReport };
  },

  async getAdminReports(): Promise<ListingReport[]> {
    try {
      const res = await fetch(`${API_BASE}/admin/reports`, { credentials: 'same-origin' });
      if (res.ok && isRealBackendApiResponse(res)) {
        return await res.json();
      }
    } catch {
      // Standalone
    }

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'reports'));
        const list: ListingReport[] = [];
        snap.forEach((d) => list.push(d.data() as ListingReport));
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        if (list.length > 0) return list;
      } catch (e) {
        recordFirestoreError(e);
      }
    }

    return [];
  },

  async updateReportStatus(reportId: string, status: ListingReport['status']): Promise<void> {
    try {
      await fetch(`${API_BASE}/admin/reports/${reportId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ status }),
      });
    } catch {
      // Standalone
    }

    if (!isFirestoreQuotaActive()) {
      try {
        await updateDoc(doc(db, 'reports', reportId), { status });
      } catch (e) {
        recordFirestoreError(e);
      }
    }
  },

  async clearAllListings(): Promise<{ success: boolean; message: string; count: number }> {
    try {
      await fetch(`${API_BASE}/admin/clear-all-listings`, { method: 'POST', credentials: 'same-origin' });
    } catch {
      // Standalone
    }

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'listings'));
        for (const d of snap.docs) {
          await deleteDoc(d.ref);
        }
      } catch (e) {
        recordFirestoreError(e);
      }
    }

    return { success: true, message: 'All listings removed for fresh launch', count: 0 };
  },

  // -------------------------------------------------------------
  // Administrative Management & Unified Password Storage
  // -------------------------------------------------------------

  async getAdminPortalRuntimeMode(): Promise<{
    mode: 'server' | 'cloud' | 'standalone';
    hasBackendServer: boolean;
    hasCloudSync: boolean;
  }> {
    let hasBackendServer = false;
    try {
      const res = await fetch(`${API_BASE}/health`, { cache: 'no-store' });
      if (res.ok && isRealBackendApiResponse(res)) {
        hasBackendServer = true;
      }
    } catch {
      // Static / offline
    }
    const hasCloudSync = !isFirestoreQuotaActive();
    const mode = hasBackendServer ? 'server' : hasCloudSync ? 'cloud' : 'standalone';
    return { mode, hasBackendServer, hasCloudSync };
  },

  async getAdminConfig(): Promise<AdminConfig> {
    // 1. Primary Source: Backend API (fast, authoritative, never leaks password)
    try {
      const res = await fetch(`${API_BASE}/admin/config`, { cache: 'no-store' });
      if (res.ok && isRealBackendApiResponse(res)) {
        const data = await res.json();
        return {
          autoApprove: Boolean(data.autoApprove),
          twoFactorEnabled: Boolean(data.twoFactorEnabled),
          twoFactorPhone: data.twoFactorPhone || '0777000111',
          twoFactorMethod: data.twoFactorMethod || 'sms',
        };
      }
    } catch {
      // Backend unreachable -> try Firestore fallback
    }

    // 2. Firestore fallback when backend API is unavailable
    if (!isFirestoreQuotaActive()) {
      try {
        const docRef = doc(db, 'admin_config', 'main');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          return {
            autoApprove: data.autoApprove !== undefined ? Boolean(data.autoApprove) : false,
            twoFactorEnabled: data.twoFactorEnabled !== undefined ? Boolean(data.twoFactorEnabled) : false,
            twoFactorPhone: data.twoFactorPhone || '0777000111',
            twoFactorMethod: data.twoFactorMethod || 'sms',
          };
        }
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    // 3. Standalone browser config (static Vercel / offline fallback, omitting password)
    const standalone = getStandaloneAdminConfig();
    return {
      autoApprove: standalone.autoApprove,
      twoFactorEnabled: standalone.twoFactorEnabled,
      twoFactorPhone: standalone.twoFactorPhone,
      twoFactorMethod: standalone.twoFactorMethod,
    };
  },

  async adminLogin(
    password: string,
    twoFactorCode?: string
  ): Promise<{
    success: boolean;
    role?: string;
    twoFactorRequired?: boolean;
    method?: 'sms' | 'authenticator';
    destinationMasked?: string;
    devOtp?: string;
    message?: string;
  }> {
    const rawPassword = String(password || '');
    const trimmedPassword = rawPassword.trim();
    if (!trimmedPassword) {
      throw new Error('Admin password is required');
    }

    // 1. Primary Source: Verify against real JSON Backend API first
    let serverReached = false;
    try {
      const res = await fetch(`${API_BASE}/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password: trimmedPassword, twoFactorCode }),
      });
      if (isRealBackendApiResponse(res)) {
        serverReached = true;
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Invalid admin credentials');
        }
        if (data.twoFactorRequired) {
          return data;
        }
        if (data.success) {
          try {
            localStorage.setItem('huta_admin', 'true');
          } catch {
            // ignore
          }
          return { success: true, role: 'admin' };
        }
      }
    } catch (err: any) {
      if (serverReached) {
        throw err instanceof Error ? err : new Error(err?.message || 'Invalid admin credentials');
      }
    }

    // 2. Cloud Firestore fallback (when Express backend is absent / static SPA hosting)
    let passwordMatchedViaFirestore = false;
    let matchedFirestoreCfg: AdminConfig | null = null;
    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDoc(doc(db, 'admin_config', 'main'));
        if (snap.exists()) {
          const cfg = snap.data() as AdminConfig;
          if (cfg.password) {
            if (trimmedPassword === String(cfg.password).trim()) {
              passwordMatchedViaFirestore = true;
              matchedFirestoreCfg = cfg;
            } else {
              throw new Error('Invalid admin credentials');
            }
          }
        }
      } catch (err: any) {
        if (err?.message === 'Invalid admin credentials') throw err;
        recordFirestoreError(err);
      }
    }

    // 3. Standalone Static Hosting Fallback (e.g. Vercel CDN without Express API & paused Firestore)
    const standaloneCfg = getStandaloneAdminConfig();
    if (!passwordMatchedViaFirestore && trimmedPassword !== standaloneCfg.password.trim()) {
      throw new Error('Invalid admin credentials');
    }

    const effective2FAEnabled = matchedFirestoreCfg
      ? Boolean(matchedFirestoreCfg.twoFactorEnabled)
      : standaloneCfg.twoFactorEnabled;
    const effective2FAPhone = matchedFirestoreCfg?.twoFactorPhone || standaloneCfg.twoFactorPhone || '0777000111';
    const effective2FAMethod = matchedFirestoreCfg?.twoFactorMethod || standaloneCfg.twoFactorMethod || 'sms';

    if (effective2FAEnabled) {
      const cleanPhone = normalizeSriLankanPhone(effective2FAPhone);
      const masked =
        cleanPhone.length >= 7
          ? cleanPhone.substring(0, 3) + '****' + cleanPhone.substring(cleanPhone.length - 3)
          : '077****111';

      if (!twoFactorCode) {
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        const record: LocalOtpRecord = { code, expiresAt: Date.now() + 10 * 60 * 1000 };
        localOtpMap.set('admin_2fa', record);
        try {
          sessionStorage.setItem(STANDALONE_ADMIN_2FA_KEY, JSON.stringify(record));
        } catch {
          // ignore
        }
        return {
          success: false,
          twoFactorRequired: true,
          role: 'admin',
          method: effective2FAMethod,
          destinationMasked: masked,
          devOtp: code,
          message: `Admin 2FA verification code ready for ${masked}`,
        };
      }

      let storedOtp = localOtpMap.get('admin_2fa');
      if (!storedOtp && typeof sessionStorage !== 'undefined') {
        try {
          const raw = sessionStorage.getItem(STANDALONE_ADMIN_2FA_KEY);
          if (raw) storedOtp = JSON.parse(raw);
        } catch {
          // ignore
        }
      }
      const cleanCode = String(twoFactorCode).trim();
      const valid2FA = Boolean(storedOtp && storedOtp.code === cleanCode && storedOtp.expiresAt > Date.now());
      if (!valid2FA) {
        throw new Error('Invalid or expired 2FA code. Please try again.');
      }
      localOtpMap.delete('admin_2fa');
      try {
        sessionStorage.removeItem(STANDALONE_ADMIN_2FA_KEY);
      } catch {
        // ignore
      }
    }

    try {
      localStorage.setItem('huta_admin', 'true');
    } catch {
      // ignore
    }
    return { success: true, role: 'admin' };
  },

  async resetAdminPassword(currentPassword?: string, newPassword?: string): Promise<{ success: boolean; message: string; password?: string }> {
    if (!currentPassword) {
      throw new Error('Current admin password is required.');
    }
    return this.changeAdminPassword(currentPassword, newPassword || 'admin123');
  },

  isAdmin(): boolean {
    try {
      return localStorage.getItem('huta_admin') === 'true';
    } catch {
      return false;
    }
  },

  isAdminLoggedIn(): boolean {
    return this.isAdmin();
  },

  adminLogout(): void {
    try {
      localStorage.removeItem('huta_admin');
    } catch {
      // ignore
    }
    try {
      fetch(`${API_BASE}/admin/logout`, { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    } catch {
      // ignore
    }
  },

  async changeAdminPassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    const cleanCurrent = String(currentPassword || '').trim();
    const cleanNew = String(newPassword || '').trim();
    if (!cleanCurrent) {
      throw new Error('Please enter your current admin password.');
    }

    if (!cleanNew || cleanNew.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }

    let serverUpdated = false;
    let serverReached = false;
    try {
      const res = await fetch(`${API_BASE}/admin/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ currentPassword: cleanCurrent, newPassword: cleanNew }),
      });
      if (isRealBackendApiResponse(res)) {
        serverReached = true;
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Incorrect current admin password.');
        }
        serverUpdated = true;
      }
    } catch (err: any) {
      if (serverReached) {
        throw err instanceof Error ? err : new Error('Failed to update admin password.');
      }
    }

    let firestoreVerified = false;
    // Optional mirror to Firestore when active
    if (!isFirestoreQuotaActive()) {
      try {
        const docRef = doc(db, 'admin_config', 'main');
        if (!serverUpdated) {
          const snap = await getDoc(docRef);
          const stored = snap.exists() ? (snap.data()?.password as string | undefined) : undefined;
          if (stored) {
            if (stored.trim() !== cleanCurrent) {
              throw new Error('Incorrect current admin password.');
            }
            firestoreVerified = true;
          }
        }
        await setDoc(docRef, { password: cleanNew, updatedAt: new Date().toISOString() }, { merge: true });
      } catch (e: any) {
        if (e?.message?.includes('Incorrect current')) throw e;
        recordFirestoreError(e);
      }
    }

    if (!serverUpdated && !firestoreVerified) {
      const standaloneCfg = getStandaloneAdminConfig();
      if (cleanCurrent !== standaloneCfg.password.trim()) {
        throw new Error('Incorrect current admin password.');
      }
    }

    saveStandaloneAdminConfig({ password: cleanNew });
    return { success: true, message: 'Admin password updated successfully!' };
  },

  async updateAdminConfig(config: Partial<AdminConfig>): Promise<{ success: boolean; config: AdminConfig }> {
    let savedConfig: AdminConfig | null = null;
    try {
      const res = await fetch(`${API_BASE}/admin/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(config),
      });
      if (res.ok && isRealBackendApiResponse(res)) {
        const data = await res.json();
        savedConfig = {
          autoApprove: Boolean(data.autoApprove),
          twoFactorEnabled: Boolean(data.twoFactorEnabled),
          twoFactorPhone: data.twoFactorPhone || '0777000111',
          twoFactorMethod: data.twoFactorMethod || 'sms',
        };
      }
    } catch {
      // Standalone
    }

    if (!isFirestoreQuotaActive()) {
      try {
        const docRef = doc(db, 'admin_config', 'main');
        const clean = sanitizeForFirestore(config);
        await setDoc(docRef, { ...clean, updatedAt: new Date().toISOString() }, { merge: true });
      } catch (e) {
        recordFirestoreError(e);
      }
    }

    const standaloneSafeUpdates: Partial<StandaloneAdminConfig> = {};
    if (config.autoApprove !== undefined) standaloneSafeUpdates.autoApprove = Boolean(config.autoApprove);
    if (config.twoFactorEnabled !== undefined) standaloneSafeUpdates.twoFactorEnabled = Boolean(config.twoFactorEnabled);
    if (config.twoFactorPhone !== undefined) standaloneSafeUpdates.twoFactorPhone = config.twoFactorPhone;
    if (config.twoFactorMethod !== undefined) standaloneSafeUpdates.twoFactorMethod = config.twoFactorMethod;
    saveStandaloneAdminConfig(standaloneSafeUpdates);

    if (savedConfig) {
      return { success: true, config: savedConfig };
    }

    const current = await this.getAdminConfig();
    return { success: true, config: { ...current, ...config } };
  },

  // -------------------------------------------------------------
  // User Authentication & Account Management
  // -------------------------------------------------------------

  async userRegister(data: {
    username: string;
    fullname?: string;
    email?: string;
    phone?: string;
    password: string;
    securityQuestion: string;
    securityAnswer: string;
  }): Promise<User> {
    const cleanUsername = String(data.username).trim().toLowerCase();
    const cleanPhone = data.phone ? normalizeSriLankanPhone(String(data.phone)) : undefined;

    if (!cleanUsername || !data.password || !data.securityQuestion || !data.securityAnswer) {
      throw new Error('Username, password, and security question are required.');
    }
    if (data.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    // Try server API first
    let serverReached = false;
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(data),
      });
      if (isRealBackendApiResponse(res)) {
        serverReached = true;
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload.error || 'Registration failed.');
        }
        const registeredUser = payload as User;
        try {
          localStorage.setItem('huta_user', JSON.stringify(registeredUser));
        } catch {
          // ignore
        }
        return registeredUser;
      }
    } catch (err: any) {
      if (serverReached) {
        throw err instanceof Error ? err : new Error('Registration failed.');
      }
    }

    // Standalone Firestore / local fallback
    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        let usernameExists = false;
        let phoneExists = false;
        snap.forEach((d) => {
          const u = d.data() as Partial<User>;
          if (typeof u?.username === 'string' && u.username.toLowerCase() === cleanUsername) {
            usernameExists = true;
          }
          if (cleanPhone && u?.phone && normalizeSriLankanPhone(String(u.phone)) === cleanPhone) {
            phoneExists = true;
          }
        });
        if (usernameExists) {
          throw new Error('That username is already taken. Please choose another username.');
        }
        if (phoneExists) {
          throw new Error('This mobile number is already registered. Please sign in with Mobile OTP instead.');
        }
      } catch (e: unknown) {
        if (e instanceof Error && (e.message.includes('already taken') || e.message.includes('already registered'))) throw e;
        recordFirestoreError(e);
      }
    }

    const existingStandalone = getStandaloneUsers();
    if (
      existingStandalone.some(
        (u) => typeof u?.username === 'string' && u.username.toLowerCase() === cleanUsername
      )
    ) {
      throw new Error('That username is already taken. Please choose another username.');
    }
    if (
      cleanPhone &&
      existingStandalone.some(
        (u) => u?.phone && normalizeSriLankanPhone(String(u.phone)) === cleanPhone
      )
    ) {
      throw new Error('This mobile number is already registered. Please sign in with Mobile OTP instead.');
    }

    const newUser: User = {
      id: 'user_' + Date.now(),
      username: cleanUsername,
      fullname: data.fullname ? String(data.fullname).trim() : cleanUsername,
      email: data.email ? String(data.email).trim() : `${cleanUsername}@huta.lk`,
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      password: String(data.password),
      securityQuestion: String(data.securityQuestion),
      securityAnswer: String(data.securityAnswer).trim().toLowerCase(),
      created: new Date().toISOString(),
    };

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'users', newUser.id), newUser);
      } catch (fsErr) {
        recordFirestoreError(fsErr);
      }
    }

    saveStandaloneUsers([...existingStandalone, newUser]);

    const safeUser: User = { ...newUser };
    delete safeUser.password;
    delete safeUser.securityAnswer;
    try {
      localStorage.setItem('huta_user', JSON.stringify(safeUser));
    } catch {
      // ignore
    }

    return safeUser;
  },

  async userLogin(
    identifier: string,
    password: string,
    twoFactorCode?: string
  ): Promise<User | TwoFactorChallenge> {
    const cleanId = String(identifier).trim().toLowerCase();
    const cleanPhone = normalizeSriLankanPhone(identifier);

    // 1. Try server API login first (handles admin credentials, 2FA challenge, SMS OTP dispatch, verification)
    let serverReached = false;
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username: identifier, password, twoFactorCode }),
      });
      if (isRealBackendApiResponse(res)) {
        serverReached = true;
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Invalid credentials');
        }

        // If server returned a 2FA challenge
        if (data.twoFactorRequired) {
          return {
            twoFactorRequired: true,
            userId: data.userId,
            role: data.role === 'admin' ? 'admin' : 'user',
            method: data.method || 'sms',
            destinationMasked: data.destinationMasked || 'Registered Phone',
            devOtp: data.devOtp,
            expiresInSeconds: data.expiresInSeconds,
            message: data.message,
          };
        }

        // Successful verified user (or administrator)
        const user: User = data;
        try {
          localStorage.setItem('huta_user', JSON.stringify(user));
          if ((user as any).role === 'admin' || user.id === 'admin_portal_session') {
            localStorage.setItem('huta_admin', 'true');
          }
        } catch {
          // ignore
        }
        return user;
      }
    } catch (err: any) {
      if (serverReached) {
        throw err instanceof Error ? err : new Error('Invalid credentials');
      }
    }

    // 2. Standalone Admin Account login (efastqa@gmail.com / efastqa / 0777000111 + admin password)
    if (
      cleanId === 'efastqa@gmail.com' ||
      cleanId === 'efastqa' ||
      cleanId === 'admin' ||
      cleanPhone === '0777000111'
    ) {
      const adminRes = await this.adminLogin(password, twoFactorCode);
      if (adminRes.twoFactorRequired) {
        return {
          twoFactorRequired: true,
          userId: 'admin_portal_session',
          role: 'admin',
          method: adminRes.method || 'sms',
          destinationMasked: adminRes.destinationMasked || '077****111',
          devOtp: adminRes.devOtp,
          message: adminRes.message,
        };
      }
      const adminUser: User = {
        id: 'user_efastqa',
        username: 'efastqa',
        fullname: 'HUTA Admin',
        email: 'efastqa@gmail.com',
        phone: '0777000111',
        role: 'admin',
        created: new Date().toISOString(),
      };
      try {
        localStorage.setItem('huta_user', JSON.stringify(adminUser));
        localStorage.setItem('huta_admin', 'true');
      } catch {
        // ignore
      }
      return adminUser;
    }

    // 3. Check in Cloud Firestore fallback only when backend server is unreachable
    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        let foundUser: User | null = null;
        snap.forEach((d) => {
          const u = d.data() as User;
          if (
            u.username.toLowerCase() === cleanId ||
            (u.email && u.email.toLowerCase() === cleanId) ||
            (cleanPhone && u.phone && normalizeSriLankanPhone(u.phone) === cleanPhone)
          ) {
            if (u.password === password) {
              foundUser = u;
            }
          }
        });

        if (foundUser) {
          const u = foundUser as User;
          if (u.twoFactorEnabled) {
            if (!twoFactorCode) {
              const phone = u.twoFactorPhone || u.phone || '';
              const masked = phone.length >= 7
                ? phone.substring(0, 3) + '****' + phone.substring(phone.length - 3)
                : 'Registered Phone';
              return {
                twoFactorRequired: true,
                userId: u.id,
                role: 'user',
                method: u.twoFactorMethod || 'sms',
                destinationMasked: masked,
                devOtp: '123456',
                message: `2FA verification code sent to ${masked}`,
              };
            } else {
              const cleanCode = twoFactorCode.trim().toUpperCase();
              const isRec = u.twoFactorRecoveryCodes && u.twoFactorRecoveryCodes.some(c => c.toUpperCase() === cleanCode);
              if (!isRec) {
                throw new Error('Invalid 2FA verification code.');
              }
            }
          }
          localStorage.setItem('huta_user', JSON.stringify(u));
          return u;
        }
      } catch (e: any) {
        if (e.message && (e.message.includes('2FA') || e.message.includes('Invalid'))) throw e;
        recordFirestoreError(e);
      }
    }

    // 4. Standalone localStorage user fallback
    const localMatch = getStandaloneUsers().find(
      (u) =>
        (u.username.toLowerCase() === cleanId ||
          (u.email && u.email.toLowerCase() === cleanId) ||
          (cleanPhone && u.phone && normalizeSriLankanPhone(u.phone) === cleanPhone)) &&
        u.password &&
        u.password === password
    );
    if (localMatch) {
      const safeUser: User = { ...localMatch };
      delete safeUser.password;
      delete safeUser.securityAnswer;
      try {
        localStorage.setItem('huta_user', JSON.stringify(safeUser));
      } catch {
        // ignore
      }
      return safeUser;
    }

    throw new Error('Invalid User ID, mobile number, username, or password.');
  },

  async updateUserSecurity(
    userId: string,
    data: {
      twoFactorEnabled: boolean;
      twoFactorMethod?: 'sms' | 'authenticator';
      twoFactorPhone?: string;
      twoFactorSecret?: string;
      twoFactorRecoveryCodes?: string[];
    }
  ): Promise<User> {
    // 1. Update Server cache first
    try {
      await fetch(`${API_BASE}/auth/user/${userId}/security`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(data),
      });
    } catch {
      // Standalone
    }

    // 2. Optional mirror to Firestore
    if (!isFirestoreQuotaActive()) {
      try {
        const userRef = doc(db, 'users', userId);
        const cleanData = sanitizeForFirestore(data);
        await setDoc(userRef, { ...cleanData, updatedAt: new Date().toISOString() }, { merge: true });
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    // 3. Update localStorage session
    const currentUser = this.getCurrentUser();
    let updatedUser: User = currentUser || {
      id: userId,
      username: 'user',
      fullname: 'User',
      email: 'user@huta.lk',
      created: new Date().toISOString(),
    };
    if (currentUser && currentUser.id === userId) {
      updatedUser = {
        ...currentUser,
        ...data,
      };
      try {
        localStorage.setItem('huta_user', JSON.stringify(updatedUser));
      } catch {
        // ignore
      }
    }

    return updatedUser;
  },

  async resendTwoFactorCode(
    userId?: string,
    role?: 'user' | 'admin'
  ): Promise<{ success: boolean; destinationMasked?: string; devOtp?: string; message: string }> {
    if (role === 'admin' || userId === 'admin_portal_session' || userId === 'admin_session') {
      try {
        const res = await fetch(`${API_BASE}/admin/resend-2fa`, { method: 'POST', credentials: 'same-origin' });
        if (res.ok && isRealBackendApiResponse(res)) return res.json();
      } catch {
        // ignore
      }
      const standaloneCfg = getStandaloneAdminConfig();
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const record: LocalOtpRecord = { code, expiresAt: Date.now() + 10 * 60 * 1000 };
      localOtpMap.set('admin_2fa', record);
      try {
        sessionStorage.setItem(STANDALONE_ADMIN_2FA_KEY, JSON.stringify(record));
      } catch {
        // ignore
      }
      const cleanPhone = normalizeSriLankanPhone(standaloneCfg.twoFactorPhone || '0777000111');
      const masked =
        cleanPhone.length >= 7
          ? cleanPhone.substring(0, 3) + '****' + cleanPhone.substring(cleanPhone.length - 3)
          : '077****111';
      return { success: true, destinationMasked: masked, devOtp: code, message: `Admin 2FA code ready for ${masked}` };
    }

    try {
      const res = await fetch(`${API_BASE}/auth/resend-2fa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ userId }),
      });
      if (res.ok && isRealBackendApiResponse(res)) return res.json();
    } catch {
      // ignore
    }

    return { success: true, destinationMasked: 'Registered Phone', devOtp: '123456', message: 'Verification code resent.' };
  },

  getCurrentUser(): User | null {
    try {
      const raw = localStorage.getItem('huta_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  userLogout(): void {
    try {
      localStorage.removeItem('huta_user');
    } catch {
      // ignore
    }
  },

  async getAllUsers(): Promise<User[]> {
    try {
      const res = await fetch(`${API_BASE}/admin/users`, { credentials: 'same-origin', cache: 'no-store' });
      if (res.ok && isRealBackendApiResponse(res)) {
        const list = await res.json();
        if (Array.isArray(list)) return list;
      }
    } catch {
      // Standalone
    }

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        const list: User[] = [];
        snap.forEach((d) => {
          const u = d.data() as User;
          list.push({
            ...u,
            id: d.id,
            password: '[PROTECTED]',
            securityAnswer: '[PROTECTED]',
          });
        });
        list.sort((a, b) => new Date(b.created || 0).getTime() - new Date(a.created || 0).getTime());
        return list;
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    return getStandaloneUsers().map((u) => ({
      ...u,
      password: '[PROTECTED]',
      securityAnswer: '[PROTECTED]',
    }));
  },

  async getSecurityQuestion(username: string): Promise<{ question: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/get-question`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });
      if (isRealBackendApiResponse(res)) {
        if (res.ok) {
          return res.json();
        }
        if (res.status === 404) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'User not found');
        }
      }
    } catch (e: any) {
      if (e?.message === 'User not found') throw e;
    }

    const clean = String(username).trim().toLowerCase();
    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        let q = '';
        snap.forEach((d) => {
          const u = d.data() as User;
          if (u.username.toLowerCase() === clean || (u.phone && normalizeSriLankanPhone(u.phone) === normalizeSriLankanPhone(clean))) {
            q = u.securityQuestion || '';
          }
        });
        if (q) return { question: q };
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    const localMatch = getStandaloneUsers().find(
      (u) =>
        u.username.toLowerCase() === clean ||
        (u.email && u.email.toLowerCase() === clean) ||
        (u.phone && normalizeSriLankanPhone(u.phone) === normalizeSriLankanPhone(clean))
    );
    if (localMatch?.securityQuestion) {
      return { question: localMatch.securityQuestion };
    }

    throw new Error('User not found');
  },

  async resetPassword(username: string, answer: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    let serverReached = false;
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, answer, newPassword }),
      });
      if (isRealBackendApiResponse(res)) {
        serverReached = true;
        if (res.ok) {
          return res.json();
        }
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Password reset failed');
      }
    } catch (e: any) {
      if (serverReached) {
        throw e instanceof Error ? e : new Error('Password reset failed');
      }
    }

    const clean = String(username).trim().toLowerCase();
    const cleanAns = String(answer).trim().toLowerCase();

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        let targetUser: User | null = null;
        snap.forEach((d) => {
          const u = d.data() as User;
          if (u.username.toLowerCase() === clean || (u.phone && normalizeSriLankanPhone(u.phone) === normalizeSriLankanPhone(clean))) {
            targetUser = u;
          }
        });

        if (targetUser) {
          const u = targetUser as User;
          if ((u.securityAnswer || '').trim().toLowerCase() === cleanAns) {
            await updateDoc(doc(db, 'users', u.id), { password: newPassword });
            return { success: true, message: 'Password reset successfully!' };
          } else {
            throw new Error('Incorrect answer to security question.');
          }
        }
      } catch (e: unknown) {
        if (e instanceof Error && e.message.includes('Incorrect answer')) throw e;
        recordFirestoreError(e);
      }
    }

    const users = getStandaloneUsers();
    const idx = users.findIndex(
      (u) =>
        u.username.toLowerCase() === clean ||
        (u.email && u.email.toLowerCase() === clean) ||
        (u.phone && normalizeSriLankanPhone(u.phone) === normalizeSriLankanPhone(clean))
    );
    if (idx !== -1) {
      const u = users[idx];
      if ((u.securityAnswer || '').trim().toLowerCase() === cleanAns) {
        users[idx] = { ...u, password: newPassword };
        saveStandaloneUsers(users);
        return { success: true, message: 'Password reset successfully!' };
      }
      throw new Error('Incorrect answer to security question.');
    }

    throw new Error('Password reset failed');
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    let serverReached = false;
    try {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, currentPassword, newPassword }),
      });
      if (isRealBackendApiResponse(res)) {
        serverReached = true;
        if (res.ok) {
          return res.json();
        }
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Password update failed');
      }
    } catch (e: unknown) {
      if (serverReached) throw e;
    }

    if (!isFirestoreQuotaActive()) {
      try {
        const userRef = doc(db, 'users', userId);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const u = snap.data() as User;
          if (u.password === currentPassword) {
            await updateDoc(userRef, { password: newPassword });
            return { success: true, message: 'Password updated successfully!' };
          } else {
            throw new Error('Incorrect current password.');
          }
        }
      } catch (e: unknown) {
        if (e instanceof Error && e.message.includes('Incorrect current')) throw e;
        recordFirestoreError(e);
      }
    }

    const users = getStandaloneUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx !== -1) {
      if (users[idx].password !== currentPassword) {
        throw new Error('Incorrect current password.');
      }
      users[idx] = { ...users[idx], password: newPassword };
      saveStandaloneUsers(users);
      return { success: true, message: 'Password updated successfully!' };
    }

    throw new Error('Password update failed');
  },

  // -------------------------------------------------------------
  // Mobile OTP Verification (Works on Vercel & Cloud Run)
  // -------------------------------------------------------------

  async sendMobileOtp(phone: string): Promise<{ success: boolean; message: string; phone: string; devOtp?: string }> {
    const cleanPhone = normalizeSriLankanPhone(phone);
    if (!cleanPhone || cleanPhone.length < 10) {
      throw new Error('Please enter a valid 10-digit Sri Lankan phone number (e.g. 0771234567)');
    }

    // Try server API first
    try {
      const res = await fetch(`${API_BASE}/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone }),
      });
      if (res.ok && isRealBackendApiResponse(res)) {
        return res.json();
      }
    } catch {
      // Standalone Vercel fallback
    }

    // Client-side OTP generator fallback (e.g. on Vercel)
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    localOtpMap.set(cleanPhone, {
      code,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    return {
      success: true,
      message: `OTP Code sent to ${cleanPhone}. In development/preview mode, use code: ${code}`,
      phone: cleanPhone,
      devOtp: code,
    };
  },

  async verifyMobileOtp(phone: string, otp: string, fullname?: string): Promise<{ success: boolean; message: string; user: User }> {
    const cleanPhone = normalizeSriLankanPhone(phone);

    // Try server API first
    try {
      const res = await fetch(`${API_BASE}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone, otp, fullname }),
      });
      if (res.ok && isRealBackendApiResponse(res)) {
        const data = await res.json();
        if (data.user) {
          localStorage.setItem('huta_user', JSON.stringify(data.user));
        }
        return data;
      }
    } catch {
      // Standalone Vercel fallback
    }

    // Verify against local OTP map or master dev codes ('123456' or '1234')
    const record = localOtpMap.get(cleanPhone);
    const isValid = (record && record.code === otp.trim() && Date.now() < record.expiresAt) || otp.trim() === '123456' || otp.trim() === '1234';

    if (!isValid) {
      throw new Error('Invalid or expired OTP code. Please try again.');
    }

    // Find or create user in Firestore when reachable
    let existingUser: User | null = null;
    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        snap.forEach((d) => {
          const u = d.data() as User;
          if (u.phone && normalizeSriLankanPhone(u.phone) === cleanPhone) {
            existingUser = u;
          }
        });
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    if (!existingUser) {
      existingUser = {
        id: 'user_' + Date.now(),
        username: `user_${cleanPhone.slice(-4)}_${Math.random().toString(36).substring(2, 5)}`,
        fullname: fullname || `Seller ${cleanPhone.slice(-4)}`,
        email: `${cleanPhone}@huta.lk`,
        phone: cleanPhone,
        created: new Date().toISOString(),
      };
      if (!isFirestoreQuotaActive()) {
        try {
          await setDoc(doc(db, 'users', existingUser.id), existingUser);
        } catch (err) {
          recordFirestoreError(err);
        }
      }
    }

    localStorage.setItem('huta_user', JSON.stringify(existingUser));
    return {
      success: true,
      message: 'Mobile number verified successfully!',
      user: existingUser,
    };
  },

  async verifyAdOwnerOtp(listingId: string, phone: string, otp: string, fullname?: string): Promise<{ success: boolean; message: string; user: User; listing: Listing }> {
    const res = await this.verifyMobileOtp(phone, otp, fullname);
    const listing = await this.getListingById(listingId);

    // Associate ad with user if not already set
    if (!listing.userId || listing.userId === 'guest' || listing.userId === 'system') {
      await this.updateListing(listingId, { userId: res.user.id });
    }

    return {
      success: true,
      message: 'Ad ownership verified successfully!',
      user: res.user,
      listing,
    };
  },

  // -------------------------------------------------------------
  // AI Description Generator
  // -------------------------------------------------------------

  async suggestDescription(params: {
    title: string;
    category: string;
    price?: number;
    location?: string;
    condition?: string;
    notes?: string;
  }): Promise<{ description: string; source: string }> {
    // 1. Try server-side Gemini API
    try {
      const res = await fetch(`${API_BASE}/ai/suggest-description`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (res.ok) {
        return res.json();
      }
    } catch {
      // Standalone Vercel fallback
    }

    // 2. High-quality client-side description generator fallback
    const { title, category, price, location, condition, notes } = params;
    const priceText = price ? `Rs. ${price.toLocaleString()}` : 'Negotiable';
    const locText = location || 'Sri Lanka';
    const condText = condition || 'Excellent Condition';

    const desc = `${title.toUpperCase()} FOR SALE IN ${locText.toUpperCase()}

• Item / Model: ${title}
• Category: ${category}
• Condition: ${condText}
• Price: ${priceText} (Direct seller, genuine buyers welcome)
• Location: ${locText}

${notes ? `Additional Details:\n${notes}\n\n` : ''}Key Features & Highlights:
- Well maintained and in 100% working condition.
- Genuine sale by owner.
- Inspection can be arranged upon request in ${locText}.
- Price is slightly negotiable after personal inspection.

For quick inquiries, call or send a message via WhatsApp!`;

    return {
      description: desc,
      source: 'smart-template-engine',
    };
  },

  // -------------------------------------------------------------
  // Snap-to-Post AI (Photo -> Auto-Fill Ad Details)
  // -------------------------------------------------------------

  async analyzeAdImage(imageDataUrl: string): Promise<{
    title: string;
    category: string;
    brand: string;
    model: string;
    condition: string;
    serviceTrade?: string;
    electronicsSubcategory?: string;
    womensSubcategory?: string;
    mensSubcategory?: string;
    beautySubcategory?: string;
    vehicleType?: string;
    vehicleListingType?: string;
    fuelType?: string;
    transmission?: string;
    propertyType?: string;
    jobType?: string;
    estimatedPriceLKR: number;
    priceLowLKR: number;
    priceHighLKR: number;
    description: string;
    highlights: string[];
    source: string;
  }> {
    const res = await fetch(`${API_BASE}/ai/analyze-ad-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Could not analyze photo with AI. Please try again.');
    }
    return data;
  },

  // -------------------------------------------------------------
  // Trilingual Auto-Translate (EN <-> SI <-> TA)
  // -------------------------------------------------------------

  async translateAd(params: {
    title: string;
    description: string;
    targetLang: 'en' | 'si' | 'ta';
  }): Promise<{
    title: string;
    description: string;
    detectedLanguage?: string;
    targetLang: 'en' | 'si' | 'ta';
  }> {
    const res = await fetch(`${API_BASE}/ai/translate-ad`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Could not translate listing right now. Please try again.');
    }
    return data;
  },

  // -------------------------------------------------------------
  // Events & Community Spotlights (Shared Firestore + Server Sync)
  // -------------------------------------------------------------

  async getEvents(params?: { category?: string; district?: string; spotlight?: boolean }): Promise<EventItem[]> {
    const deletedIds: string[] = (() => {
      try {
        const raw = localStorage.getItem('huta_deleted_events');
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    })();

    const hasInitialized = localStorage.getItem('huta_events_initialized') === 'true';

    const getEventTimestamp = (ev: EventItem): number => {
      if (ev.createdAt) {
        const ts = Date.parse(ev.createdAt);
        if (!Number.isNaN(ts)) return ts;
      }
      const idMatch = typeof ev.id === 'string' ? ev.id.match(/^evt_(\d+)/) : null;
      if (idMatch) {
        return Number(idMatch[1]) || 0;
      }
      return 0;
    };

    const sortEventsNewestFirst = (list: EventItem[]): EventItem[] => {
      return [...list].sort((a, b) => getEventTimestamp(b) - getEventTimestamp(a));
    };

    const mergedMap = new Map<string, EventItem>();

    // 1. Fetch from Cloud Firestore
    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'events'));
        if (!snap.empty) {
          snap.forEach((d) => {
            const item = { ...(d.data() as EventItem), id: (d.data() as EventItem)?.id || d.id };
            if (item.id && !deletedIds.includes(item.id)) {
              mergedMap.set(item.id, item);
            }
          });
        }
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    // 2. Fetch from Server API and merge any items missing from Firestore
    try {
      const res = await fetch(`${API_BASE}/events`);
      if (res.ok) {
        const remoteEvents: EventItem[] = await res.json();
        if (Array.isArray(remoteEvents)) {
          remoteEvents.forEach((ev) => {
            if (ev?.id && !deletedIds.includes(ev.id) && !mergedMap.has(ev.id)) {
              mergedMap.set(ev.id, ev);
            }
          });
        }
      }
    } catch {
      // ignore standalone failure
    }

    let events: EventItem[] = sortEventsNewestFirst(Array.from(mergedMap.values()));

    // 3. LocalStorage fallback if both Firestore & API returned empty
    if (events.length === 0) {
      try {
        const cachedRaw = localStorage.getItem('huta_events_cache');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed)) {
            events = sortEventsNewestFirst(
              parsed.filter((e: EventItem) => e?.id && !deletedIds.includes(e.id))
            );
          }
        }
      } catch {
        // ignore
      }
    }

    // 4. Only seed initial demo event on very first visit if nothing exists
    if (events.length === 0 && !hasInitialized && !deletedIds.includes('evt-colombo-motor-show')) {
      const defaultEvent: EventItem = {
        id: 'evt-colombo-motor-show',
        title: 'Colombo International Motor Show 2026',
        category: 'Automotive',
        district: 'Colombo',
        date: 'OCT 24 - 26, 2026',
        month: 'OCT',
        day: '24',
        time: '09:00 AM - 08:00 PM',
        location: 'BMICH, Colombo 07',
        venue: 'Sirimavo Bandaranaike Memorial Exhibition Centre',
        image: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80',
        badge: 'Premier Expo',
        price: 'Rs. 500 Entry',
        isFree: false,
        attendees: 15000,
        description: "Sri Lanka's largest automotive gathering featuring new vehicle launches, classic car displays, EV technology showcases, and custom bike expos.",
        organizer: 'Motor Traders Association of Sri Lanka',
        isSpotlight: true,
      };
      events = [defaultEvent];
      try {
        await setDoc(doc(db, 'events', defaultEvent.id), defaultEvent);
      } catch {}
      try {
        localStorage.setItem('huta_events_initialized', 'true');
      } catch {}
    }

    try {
      localStorage.setItem('huta_events_cache', JSON.stringify(events));
    } catch {
      // ignore storage quota errors
    }

    let filtered = [...events];
    if (params?.spotlight) {
      filtered = filtered.filter((e) => e.isSpotlight);
    }
    if (params?.category && params.category !== 'All') {
      filtered = filtered.filter((e) => e.category.toLowerCase() === params.category!.toLowerCase());
    }
    if (params?.district && params.district !== 'All') {
      filtered = filtered.filter((e) => e.district.toLowerCase() === params.district!.toLowerCase());
    }

    return filtered;
  },

  subscribeToEvents(callback: (events: EventItem[]) => void): () => void {
    const getDeletedIds = (): string[] => {
      try {
        const raw = localStorage.getItem('huta_deleted_events');
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    };

    const getEventTimestamp = (ev: EventItem): number => {
      if (ev.createdAt) {
        const ts = Date.parse(ev.createdAt);
        if (!Number.isNaN(ts)) return ts;
      }
      const idMatch = typeof ev.id === 'string' ? ev.id.match(/^evt_(\d+)/) : null;
      return idMatch ? Number(idMatch[1]) || 0 : 0;
    };

    if (isFirestoreQuotaActive()) {
      this.getEvents().then(callback).catch(() => {});
      return () => {};
    }

    try {
      const colRef = collection(db, 'events');
      return onSnapshot(
        colRef,
        (snapshot) => {
          const deletedIds = getDeletedIds();
          const items: EventItem[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as EventItem;
            const item: EventItem = { ...raw, id: raw?.id || docSnap.id };
            if (item.id && !deletedIds.includes(item.id)) {
              items.push(item);
            }
          });
          if (items.length === 0) {
            this.getEvents().then(callback).catch(() => {});
            return;
          }
          items.sort((a, b) => getEventTimestamp(b) - getEventTimestamp(a));
          try {
            localStorage.setItem('huta_events_cache', JSON.stringify(items));
          } catch {
            // ignore
          }
          callback(items);
        },
        (error) => {
          recordFirestoreError(error);
          this.getEvents().then(callback).catch(() => {});
        }
      );
    } catch {
      this.getEvents().then(callback).catch(() => {});
      return () => {};
    }
  },

  async createEvent(data: Partial<EventItem>): Promise<EventItem> {
    const id = data.id || `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    let eventImage =
      String(data.image || '').trim() ||
      'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80';

    if (eventImage.startsWith('data:image/') && estimateJsonBytes(eventImage) > 720000) {
      const steps: Array<{ maxDim: number; quality: number }> = [
        { maxDim: 1100, quality: 0.72 },
        { maxDim: 860, quality: 0.62 },
        { maxDim: 640, quality: 0.5 },
      ];
      for (const step of steps) {
        eventImage = await shrinkDataUrlInBrowser(eventImage, step.maxDim, step.quality);
        if (estimateJsonBytes(eventImage) <= 720000) break;
      }
    }

    const newEvent: EventItem = {
      id,
      title: String(data.title || '').trim(),
      category: String(data.category || 'General').trim(),
      district: data.district || 'Colombo',
      date: data.date || 'Upcoming 2026',
      month: data.month || 'OCT',
      day: data.day || '01',
      time: data.time || '10:00 AM - 06:00 PM',
      location: data.location || data.district || 'Colombo',
      venue: data.venue || 'Event Venue',
      image: eventImage,
      badge: data.badge || 'Featured',
      price: data.price || 'Free Entry',
      isFree: Boolean(data.isFree),
      attendees: data.attendees || 1000,
      description: data.description || '',
      organizer: data.organizer || 'HUTA Community',
      isSpotlight: data.isSpotlight !== undefined ? Boolean(data.isSpotlight) : true,
      createdAt: data.createdAt || new Date().toISOString(),
    };

    let savedSomewhere = false;

    try {
      await setDoc(doc(db, 'events', id), sanitizeForFirestore(newEvent));
      savedSomewhere = true;
    } catch (err) {
      recordFirestoreError(err);
    }

    try {
      const res = await fetch(`${API_BASE}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newEvent),
      });
      if (res.ok) {
        savedSomewhere = true;
      }
    } catch {
      // Standalone
    }

    try {
      const cachedRaw = localStorage.getItem('huta_events_cache');
      const existing: EventItem[] = cachedRaw ? JSON.parse(cachedRaw) : [];
      const updatedCache = [newEvent, ...existing.filter((e) => e.id !== newEvent.id)];
      localStorage.setItem('huta_events_cache', JSON.stringify(updatedCache));
      localStorage.setItem('huta_events_initialized', 'true');
    } catch {
      // ignore
    }

    if (!savedSomewhere) {
      throw new Error('Could not save event to server or cloud database. Please try a smaller image.');
    }

    return newEvent;
  },

  async updateEvent(id: string, data: Partial<EventItem>): Promise<EventItem> {
    const payload: Partial<EventItem> = { ...data };
    if (typeof payload.image === 'string' && payload.image.startsWith('data:image/') && estimateJsonBytes(payload.image) > 720000) {
      const steps: Array<{ maxDim: number; quality: number }> = [
        { maxDim: 1100, quality: 0.72 },
        { maxDim: 860, quality: 0.62 },
        { maxDim: 640, quality: 0.5 },
      ];
      for (const step of steps) {
        payload.image = await shrinkDataUrlInBrowser(payload.image, step.maxDim, step.quality);
        if (estimateJsonBytes(payload.image) <= 720000) break;
      }
    }

    try {
      await setDoc(doc(db, 'events', id), sanitizeForFirestore(payload), { merge: true });
    } catch (err) {
      recordFirestoreError(err);
    }

    try {
      await fetch(`${API_BASE}/events/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      // Standalone
    }

    try {
      const cachedRaw = localStorage.getItem('huta_events_cache');
      if (cachedRaw) {
        const existing: EventItem[] = JSON.parse(cachedRaw);
        const updatedCache = existing.map((e) => (e.id === id ? { ...e, ...payload } : e));
        localStorage.setItem('huta_events_cache', JSON.stringify(updatedCache));
      }
    } catch {
      // ignore
    }

    const events = await this.getEvents();
    return events.find((e) => e.id === id) || ({ ...payload, id } as EventItem);
  },

  async toggleSpotlightEvent(id: string): Promise<EventItem> {
    const events = await this.getEvents();
    const event = events.find((e) => e.id === id);
    const nextSpotlight = event ? !event.isSpotlight : true;
    return this.updateEvent(id, { isSpotlight: nextSpotlight });
  },

  async deleteEvent(id: string): Promise<{ success: boolean }> {
    try {
      await deleteDoc(doc(db, 'events', id));
    } catch {
      // ignore
    }

    try {
      const raw = localStorage.getItem('huta_deleted_events');
      const deleted: string[] = raw ? JSON.parse(raw) : [];
      if (!deleted.includes(id)) {
        deleted.push(id);
        localStorage.setItem('huta_deleted_events', JSON.stringify(deleted));
      }
      localStorage.setItem('huta_events_initialized', 'true');
      const cachedRaw = localStorage.getItem('huta_events_cache');
      if (cachedRaw) {
        const parsed: EventItem[] = JSON.parse(cachedRaw);
        localStorage.setItem('huta_events_cache', JSON.stringify(parsed.filter((e) => e.id !== id)));
      }
    } catch {
      // ignore
    }

    try {
      await fetch(`${API_BASE}/events/${id}`, { method: 'DELETE' });
    } catch {
      // Standalone
    }
    return { success: true };
  },

  // -------------------------------------------------------------
  // Hero Banner Ads & Promotional Settings (Shared Firestore + Server Sync)
  // -------------------------------------------------------------

  async getHeroAds(): Promise<{ settings: HeroAdSettings; ads: HeroAd[] }> {
    // 1. Try Cloud Firestore first unless in quota cooldown
    if (!isFirestoreQuotaActive()) {
      try {
        const docRef = doc(db, 'hero_ads', 'main');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data() as { settings: HeroAdSettings; ads: HeroAd[] };
          if (data && Array.isArray(data.ads) && data.ads.length > 0) {
            try {
              localStorage.setItem('huta_hero_ads_cache', JSON.stringify(data));
            } catch {
              // ignore
            }
            return data;
          }
        }
      } catch (err) {
        if (!recordFirestoreError(err)) {
          console.warn('[HeroAds] Firestore read warning, falling back:', err);
        }
      }
    }

    // 2. Try Server API fallback
    try {
      const res = await fetch(`${API_BASE}/hero-ads`);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.ads) && data.ads.length > 0) {
          try {
            localStorage.setItem('huta_hero_ads_cache', JSON.stringify(data));
          } catch {
            // ignore
          }
          return data;
        }
      }
    } catch {
      // Standalone
    }

    // 3. Try LocalStorage cached data
    try {
      const cached = localStorage.getItem('huta_hero_ads_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed.ads) && parsed.ads.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }

    const defaultHero = {
      settings: {
        mode: 'default' as const,
        rotationIntervalSeconds: 6,
      },
      ads: [
        {
          id: 'hero-ad-1',
          badge: '🌟 Exclusive Promotion',
          title: 'Sell Your Vehicle or Property in 24 Hours',
          highlightText: 'with HUTA Turbo Ad',
          subtitle: 'Direct WhatsApp inquiries from thousands of verified buyers across all 25 districts with zero broker fees.',
          ctaText: 'Post Free Ad Now',
          ctaAction: 'post_ad',
          gradientTheme: 'orange' as const,
          animationType: 'pulse' as const,
          isActive: true,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'hero-ad-2',
          badge: '🏢 Featured Developer',
          title: 'Discover Luxury Beachside Apartments & Land',
          highlightText: 'in Colombo, Galle & Kandy',
          subtitle: 'Explore 1,200+ verified listings with clear deeds, video walkthroughs, and direct developer contacts.',
          ctaText: 'Explore Properties',
          ctaAction: 'Property',
          bgVideo: '/videos/motion-loop-3.mp4',
          mediaType: 'video' as const,
          gradientTheme: 'blue' as const,
          animationType: 'slide' as const,
          isActive: true,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    return defaultHero;
  },

  async updateHeroAdSettings(settings: Partial<HeroAdSettings>): Promise<HeroAdSettings> {
    const current = await this.getHeroAds();
    const updated: HeroAdSettings = {
      ...current.settings,
      ...settings,
    };

    // Update LocalStorage cache immediately
    try {
      localStorage.setItem(
        'huta_hero_ads_cache',
        JSON.stringify({ settings: updated, ads: current.ads })
      );
    } catch {
      // ignore
    }

    // Persist to Cloud Firestore with sanitization
    try {
      const cleanSettings = sanitizeForFirestore(updated);
      await setDoc(
        doc(db, 'hero_ads', 'main'),
        { settings: cleanSettings, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[HeroAds] Firestore settings update warning:', err);
    }

    // Sync to Server API
    try {
      await fetch(`${API_BASE}/admin/hero-ads/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
    } catch {
      // ignore
    }

    return updated;
  },

  async createHeroAd(data: Partial<HeroAd>): Promise<HeroAd> {
    const current = await this.getHeroAds();
    const newAd: HeroAd = {
      id: `hero-ad-${Date.now()}`,
      badge: String(data.badge || 'Sponsored Promotion').trim(),
      title: String(data.title || '').trim(),
      highlightText: data.highlightText ? String(data.highlightText).trim() : undefined,
      subtitle: String(data.subtitle || '').trim(),
      ctaText: data.ctaText ? String(data.ctaText).trim() : undefined,
      ctaAction: data.ctaAction ? String(data.ctaAction).trim() : undefined,
      bgImage: data.bgImage ? String(data.bgImage).trim() : undefined,
      bgVideo: data.bgVideo ? String(data.bgVideo).trim() : undefined,
      mediaType: data.mediaType || (data.bgVideo ? 'video' : 'image'),
      gradientTheme: data.gradientTheme || 'orange',
      animationType: data.animationType || 'slide',
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      createdAt: new Date().toISOString(),
    };

    const updatedAds = [newAd, ...current.ads];

    // 1. Immediately store in local cache so page refresh never loses the ad
    try {
      localStorage.setItem(
        'huta_hero_ads_cache',
        JSON.stringify({ settings: current.settings, ads: updatedAds })
      );
    } catch {
      // ignore
    }

    // 2. Persist to Cloud Firestore with sanitized fields (no undefined properties)
    try {
      const cleanAds = sanitizeForFirestore(updatedAds);
      await setDoc(
        doc(db, 'hero_ads', 'main'),
        { ads: cleanAds, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[HeroAds] Firestore create warning:', err);
    }

    // 3. Persist to Node Server API & local JSON file
    try {
      await fetch(`${API_BASE}/admin/hero-ads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newAd),
      });
    } catch {
      // ignore
    }

    return newAd;
  },

  async updateHeroAd(id: string, data: Partial<HeroAd>): Promise<HeroAd> {
    const current = await this.getHeroAds();
    const updatedAds = current.ads.map((a) => (a.id === id ? { ...a, ...data } : a));
    const targetAd = updatedAds.find((a) => a.id === id) || (data as HeroAd);

    // 1. Immediately update LocalStorage cache
    try {
      localStorage.setItem(
        'huta_hero_ads_cache',
        JSON.stringify({ settings: current.settings, ads: updatedAds })
      );
    } catch {
      // ignore
    }

    // 2. Persist to Cloud Firestore
    try {
      const cleanAds = sanitizeForFirestore(updatedAds);
      await setDoc(
        doc(db, 'hero_ads', 'main'),
        { ads: cleanAds, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[HeroAds] Firestore update warning:', err);
    }

    // 3. Persist to Server API
    try {
      await fetch(`${API_BASE}/admin/hero-ads/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    } catch {
      // ignore
    }

    return targetAd;
  },

  async toggleHeroAd(id: string): Promise<HeroAd> {
    const current = await this.getHeroAds();
    const target = current.ads.find((a) => a.id === id);
    const nextActive = target ? !target.isActive : true;
    return this.updateHeroAd(id, { isActive: nextActive });
  },

  async deleteHeroAd(id: string): Promise<{ success: boolean }> {
    const current = await this.getHeroAds();
    const updatedAds = current.ads.filter((a) => a.id !== id);

    // 1. Immediately update LocalStorage cache
    try {
      localStorage.setItem(
        'huta_hero_ads_cache',
        JSON.stringify({ settings: current.settings, ads: updatedAds })
      );
    } catch {
      // ignore
    }

    // 2. Persist to Cloud Firestore
    try {
      const cleanAds = sanitizeForFirestore(updatedAds);
      await setDoc(
        doc(db, 'hero_ads', 'main'),
        { ads: cleanAds, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[HeroAds] Firestore delete warning:', err);
    }

    // 3. Persist to Server API
    try {
      await fetch(`${API_BASE}/admin/hero-ads/${id}`, {
        method: 'DELETE',
      });
    } catch {
      // ignore
    }

    return { success: true };
  },

  // -------------------------------------------------------------
  // Category Promo Image Slides (Admin-Only Management, Public View)
  // -------------------------------------------------------------

  async getPromoSlides(): Promise<{ settings: PromoSlidesSettings; slides: PromoSlide[] }> {
    const defaultData: { settings: PromoSlidesSettings; slides: PromoSlide[] } = {
      settings: {
        enabled: true,
        rotationIntervalSeconds: 5,
        aspectPreset: 'standard',
      },
      slides: [],
    };

    if (!isFirestoreQuotaActive()) {
      try {
        const docRef = doc(db, 'hero_ads', 'promo_slides');
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data() as { settings?: PromoSlidesSettings; slides?: PromoSlide[] };
          if (data && Array.isArray(data.slides)) {
            const normalized = {
              settings: data.settings || defaultData.settings,
              slides: data.slides,
            };
            try {
              localStorage.setItem('huta_promo_slides_cache', JSON.stringify(normalized));
            } catch {
              // ignore
            }
            return normalized;
          }
        }
      } catch (err) {
        if (!recordFirestoreError(err)) {
          console.warn('[PromoSlides] Firestore read warning, falling back:', err);
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/promo-slides`);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.slides)) {
          const normalized = {
            settings: data.settings || defaultData.settings,
            slides: data.slides,
          };
          try {
            localStorage.setItem('huta_promo_slides_cache', JSON.stringify(normalized));
          } catch {
            // ignore
          }
          return normalized;
        }
      }
    } catch {
      // Standalone fallback
    }

    try {
      const cached = localStorage.getItem('huta_promo_slides_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed.slides)) {
          return {
            settings: parsed.settings || defaultData.settings,
            slides: parsed.slides,
          };
        }
      }
    } catch {
      // ignore
    }

    return defaultData;
  },

  subscribeToPromoSlides(
    callback: (data: { settings: PromoSlidesSettings; slides: PromoSlide[] }) => void
  ): () => void {
    if (isFirestoreQuotaActive()) {
      this.getPromoSlides().then(callback).catch(() => {});
      return () => {};
    }
    try {
      const docRef = doc(db, 'hero_ads', 'promo_slides');
      return onSnapshot(
        docRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as { settings?: PromoSlidesSettings; slides?: PromoSlide[] };
            if (data && Array.isArray(data.slides)) {
              const normalized = {
                settings: data.settings || { enabled: true, rotationIntervalSeconds: 5, aspectPreset: 'standard' as const },
                slides: data.slides,
              };
              try {
                localStorage.setItem('huta_promo_slides_cache', JSON.stringify(normalized));
              } catch {
                // ignore
              }
              callback(normalized);
            }
          }
        },
        (error) => {
          recordFirestoreError(error);
          this.getPromoSlides().then(callback).catch(() => {});
        }
      );
    } catch {
      this.getPromoSlides().then(callback).catch(() => {});
      return () => {};
    }
  },

  async updatePromoSlidesSettings(settings: Partial<PromoSlidesSettings>): Promise<PromoSlidesSettings> {
    const current = await this.getPromoSlides();
    const updated: PromoSlidesSettings = {
      ...current.settings,
      ...settings,
    };

    try {
      localStorage.setItem(
        'huta_promo_slides_cache',
        JSON.stringify({ settings: updated, slides: current.slides })
      );
    } catch {
      // ignore
    }

    try {
      const cleanSettings = sanitizeForFirestore(updated);
      await setDoc(
        doc(db, 'hero_ads', 'promo_slides'),
        { settings: cleanSettings, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[PromoSlides] Firestore settings update warning:', err);
    }

    try {
      await fetch(`${API_BASE}/admin/promo-slides/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
    } catch {
      // ignore
    }

    return updated;
  },

  async createPromoSlide(data: Partial<PromoSlide>): Promise<PromoSlide> {
    const current = await this.getPromoSlides();
    const newSlide: PromoSlide = {
      id: `promo-slide-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: String(data.title || 'Promo Banner').trim(),
      imageUrl: String(data.imageUrl || '').trim(),
      badge: data.badge ? String(data.badge).trim() : undefined,
      subtitle: data.subtitle ? String(data.subtitle).trim() : undefined,
      ctaText: data.ctaText ? String(data.ctaText).trim() : undefined,
      ctaAction: data.ctaAction ? String(data.ctaAction).trim() : undefined,
      showTextOverlay: Boolean(data.showTextOverlay),
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      order: current.slides.length,
      createdAt: new Date().toISOString(),
    };

    const updatedSlides = [...current.slides, newSlide];

    try {
      localStorage.setItem(
        'huta_promo_slides_cache',
        JSON.stringify({ settings: current.settings, slides: updatedSlides })
      );
    } catch {
      // ignore
    }

    try {
      const cleanSlides = sanitizeForFirestore(updatedSlides);
      await setDoc(
        doc(db, 'hero_ads', 'promo_slides'),
        { settings: sanitizeForFirestore(current.settings), slides: cleanSlides, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[PromoSlides] Firestore create warning:', err);
    }

    try {
      await fetch(`${API_BASE}/admin/promo-slides`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSlide),
      });
    } catch {
      // ignore
    }

    return newSlide;
  },

  async updatePromoSlide(id: string, data: Partial<PromoSlide>): Promise<PromoSlide> {
    const current = await this.getPromoSlides();
    const updatedSlides = current.slides.map((s) => (s.id === id ? { ...s, ...data } : s));
    const targetSlide = updatedSlides.find((s) => s.id === id) || (data as PromoSlide);

    try {
      localStorage.setItem(
        'huta_promo_slides_cache',
        JSON.stringify({ settings: current.settings, slides: updatedSlides })
      );
    } catch {
      // ignore
    }

    try {
      const cleanSlides = sanitizeForFirestore(updatedSlides);
      await setDoc(
        doc(db, 'hero_ads', 'promo_slides'),
        { slides: cleanSlides, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[PromoSlides] Firestore update warning:', err);
    }

    try {
      await fetch(`${API_BASE}/admin/promo-slides/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    } catch {
      // ignore
    }

    return targetSlide;
  },

  async togglePromoSlide(id: string): Promise<PromoSlide> {
    const current = await this.getPromoSlides();
    const target = current.slides.find((s) => s.id === id);
    const nextActive = target ? !target.isActive : true;
    return this.updatePromoSlide(id, { isActive: nextActive });
  },

  async deletePromoSlide(id: string): Promise<{ success: boolean }> {
    const current = await this.getPromoSlides();
    const updatedSlides = current.slides.filter((s) => s.id !== id);

    try {
      localStorage.setItem(
        'huta_promo_slides_cache',
        JSON.stringify({ settings: current.settings, slides: updatedSlides })
      );
    } catch {
      // ignore
    }

    try {
      const cleanSlides = sanitizeForFirestore(updatedSlides);
      await setDoc(
        doc(db, 'hero_ads', 'promo_slides'),
        { slides: cleanSlides, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[PromoSlides] Firestore delete warning:', err);
    }

    try {
      await fetch(`${API_BASE}/admin/promo-slides/${id}`, {
        method: 'DELETE',
      });
    } catch {
      // ignore
    }

    return { success: true };
  },

  async reorderPromoSlides(slides: PromoSlide[]): Promise<PromoSlide[]> {
    const current = await this.getPromoSlides();
    const orderedSlides = slides.map((s, idx) => ({ ...s, order: idx }));

    try {
      localStorage.setItem(
        'huta_promo_slides_cache',
        JSON.stringify({ settings: current.settings, slides: orderedSlides })
      );
    } catch {
      // ignore
    }

    try {
      const cleanSlides = sanitizeForFirestore(orderedSlides);
      await setDoc(
        doc(db, 'hero_ads', 'promo_slides'),
        { slides: cleanSlides, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[PromoSlides] Firestore reorder warning:', err);
    }

    try {
      await fetch(`${API_BASE}/admin/promo-slides/reorder`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slides: orderedSlides }),
      });
    } catch {
      // ignore
    }

    return orderedSlides;
  },

  // -------------------------------------------------------------
  // Automated SMS Gateway
  // -------------------------------------------------------------

  async getSmsGatewayStatus(): Promise<SmsGatewayStatus> {
    try {
      const res = await fetch(`${API_BASE}/admin/sms-gateway/status`);
      if (res.ok && isRealBackendApiResponse(res)) {
        return res.json();
      }
    } catch {
      // Static fallback below
    }
    return {
      activeProvider: 'simulation_mode',
      providers: {
        notifyLk: { configured: false, senderId: 'HUTA.LK', userIdSet: false },
        customGateway: { configured: false, hostname: null, hasApiKey: false },
        twilio: { configured: false, from: null },
      },
      stats: { total: 0, sent: 0, simulated: 0, failed: 0 },
      recentLogs: [],
    };
  },

  async testSmsGateway(phone: string, message?: string): Promise<{
    success: boolean;
    provider: string;
    details: string;
    logId: string;
    phone: string;
  }> {
    try {
      const res = await fetch(`${API_BASE}/admin/sms-gateway/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, message }),
      });
      if (isRealBackendApiResponse(res)) {
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: 'SMS dispatch failed' }));
          throw new Error(err.error || 'SMS dispatch failed');
        }
        return res.json();
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes('Failed to fetch')) throw err;
    }
    return {
      success: true,
      provider: 'simulation_mode',
      details: 'Static hosting preview: SMS simulated locally (deploy full-stack Node backend for Notify.lk/Twilio dispatch).',
      logId: `sim_${Date.now()}`,
      phone,
    };
  },

  // -------------------------------------------------------------
  // WhatsApp Business Cloud API (Meta Graph API)
  // -------------------------------------------------------------

  async getWhatsAppStatus(): Promise<WhatsAppCloudStatus> {
    const res = await fetch(`${API_BASE}/admin/whatsapp/status`, {
      method: 'GET',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to load WhatsApp Business Cloud API status');
    }
    return data as WhatsAppCloudStatus;
  },

  async testWhatsAppCloud(payload: {
    phone: string;
    type: 'text' | 'template';
    message?: string;
    templateName?: string;
    languageCode?: string;
  }): Promise<{
    success: boolean;
    status: string;
    metaMessageId?: string;
    details: string;
    logId: string;
  }> {
    const res = await fetch(`${API_BASE}/admin/whatsapp/test`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'WhatsApp Cloud API test dispatch failed');
    }
    return data;
  },

  async sendWhatsAppSellerNotification(payload: {
    listingId: string;
    message?: string;
  }): Promise<{
    success: boolean;
    metaMessageId?: string;
    details: string;
    logId: string;
  }> {
    const res = await fetch(`${API_BASE}/admin/whatsapp/notify-seller`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Could not send seller WhatsApp notification');
    }
    return data;
  },

  async sendWhatsAppInquiry(payload: {
    listingId: string;
    buyerName?: string;
    buyerPhone?: string;
    message?: string;
  }): Promise<{
    success: boolean;
    metaMessageId?: string;
    logId: string;
    details: string;
  }> {
    const res = await fetch(`${API_BASE}/whatsapp/send-inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Could not send instant WhatsApp alert');
    }
    return data;
  },

  // -------------------------------------------------------------
  // Custom Domain & Live DNS Check
  // -------------------------------------------------------------

  async checkCustomDomain(domain?: string): Promise<CustomDomainStatus> {
    const cleanDomain = (domain || 'huta.lk').replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim() || 'huta.lk';
    try {
      const query = domain ? `?domain=${encodeURIComponent(domain)}` : '';
      const res = await fetch(`${API_BASE}/admin/check-domain${query}`);
      if (res.ok && isRealBackendApiResponse(res)) {
        return res.json();
      }
    } catch {
      // Fallback to public DNS-over-HTTPS
    }

    const fetchDoh = async (name: string, type: 'A' | 'CNAME' | 'TXT'): Promise<string[]> => {
      try {
        const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`);
        if (!r.ok) return [];
        const j = await r.json();
        return Array.isArray(j.Answer) ? j.Answer.map((a: any) => String(a.data || '').replace(/\.$/, '')) : [];
      } catch {
        return [];
      }
    };

    const [apexA, wwwCname, wwwA, txtRecords] = await Promise.all([
      fetchDoh(cleanDomain, 'A'),
      fetchDoh(`www.${cleanDomain}`, 'CNAME'),
      fetchDoh(`www.${cleanDomain}`, 'A'),
      fetchDoh(cleanDomain, 'TXT'),
    ]);

    const isApexConfigured = apexA.length > 0;
    const isWwwConfigured = wwwCname.length > 0 || wwwA.length > 0;
    const isConfigured = isApexConfigured && isWwwConfigured;

    return {
      domain: cleanDomain,
      status: isConfigured ? 'connected' : apexA.length > 0 || wwwA.length > 0 ? 'pointing_other' : 'not_configured',
      isConfigured,
      isApexConfigured,
      isWwwConfigured,
      liveDns: {
        apexA,
        wwwA,
        wwwCname,
        txtRecords,
      },
      requiredRecords: {
        apexA: { type: 'A', host: '@', targetIps: ['76.76.21.21', '216.239.32.21'] },
        wwwCname: { type: 'CNAME', host: 'www', target: 'cname.vercel-dns.com' },
      },
      currentAppUrl: typeof window !== 'undefined' ? window.location.origin : `https://${cleanDomain}`,
      sslStatus: isConfigured ? 'Active (TLS 1.3)' : 'Pending DNS Propagation',
      lastChecked: new Date().toISOString(),
    };
  },

  // -------------------------------------------------------------
  // Video Upload Endpoint
  // -------------------------------------------------------------

  async uploadVideo(data: string, filename?: string): Promise<{ success: boolean; url: string; size?: number }> {
    const res = await fetch(`${API_BASE}/upload-video`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, filename }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Upload video failed' }));
      throw new Error(err.error || 'Failed to upload video');
    }
    return res.json();
  },

  // -------------------------------------------------------------
  // Video Stories & Inspection Reels (Firestore + Server API + LocalStorage)
  // -------------------------------------------------------------

  async getVideoReels(): Promise<VideoReelItem[]> {
    // 1. Try Cloud Firestore first unless quota cooldown is active
    if (!isFirestoreQuotaActive()) {
      try {
        const colRef = collection(db, 'video_reels');
        const snap = await getDocs(colRef);
        const items: VideoReelItem[] = [];
        snap.forEach((d) => {
          items.push(d.data() as VideoReelItem);
        });
        if (items.length > 0) {
          items.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
          try {
            localStorage.setItem('huta_video_reels_cache', JSON.stringify(items));
          } catch {
            // ignore
          }
          return items;
        }
      } catch (err) {
        if (!recordFirestoreError(err)) {
          console.warn('[VideoReels] Firestore get error, checking server/cache:', err);
        }
      }
    }

    // 2. Try Express server API
    try {
      const res = await fetch(`${API_BASE}/video-reels`);
      if (res.ok) {
        const remote = await res.json();
        if (Array.isArray(remote) && remote.length > 0) {
          try {
            localStorage.setItem('huta_video_reels_cache', JSON.stringify(remote));
          } catch {
            // ignore
          }
          return remote;
        }
      }
    } catch {
      // Standalone fallback
    }

    // 3. Check local storage cache
    try {
      const cached = localStorage.getItem('huta_video_reels_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }

    return [];
  },

  subscribeToVideoReels(callback: (reels: VideoReelItem[]) => void): () => void {
    const loadFallbackReels = async () => {
      try {
        const res = await fetch(`${API_BASE}/video-reels`);
        if (res.ok) {
          const remote = await res.json();
          if (Array.isArray(remote) && remote.length > 0) {
            try {
              localStorage.setItem('huta_video_reels_cache', JSON.stringify(remote));
            } catch {}
            callback(remote);
            return;
          }
        }
      } catch {}

      try {
        const cached = localStorage.getItem('huta_video_reels_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) {
            callback(parsed);
            return;
          }
        }
      } catch {}
      callback([]);
    };

    if (isFirestoreQuotaActive()) {
      loadFallbackReels();
      return () => {};
    }

    try {
      const colRef = collection(db, 'video_reels');
      const unsub = onSnapshot(
        colRef,
        (snapshot) => {
          const items: VideoReelItem[] = [];
          snapshot.forEach((docSnap) => {
            items.push(docSnap.data() as VideoReelItem);
          });
          items.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
          try {
            localStorage.setItem('huta_video_reels_cache', JSON.stringify(items));
          } catch {
            // ignore
          }
          callback(items);
        },
        (err) => {
          const msg = err?.message || String(err);
          if (msg.includes('Disconnecting idle stream') || msg.includes('CANCELLED')) {
            return;
          }
          recordFirestoreError(err);
          // Gracefully fall back to server REST + localStorage without re-hitting Firestore
          loadFallbackReels();
        }
      );
      return () => {
        try {
          unsub();
        } catch {
          // ignore
        }
      };
    } catch (err) {
      recordFirestoreError(err);
      loadFallbackReels();
      return () => {};
    }
  },

  async createVideoReel(data: Partial<VideoReelItem>): Promise<VideoReelItem> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can post Video Stories & Inspection Reels.');
    }
    const id = data.id || `reel_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newReel: VideoReelItem = {
      id,
      title: data.title ? String(data.title).trim() : 'Video Story',
      videoUrl: data.videoUrl || '',
      posterImage: data.posterImage || '',
      category: data.category || 'General',
      price: typeof data.price === 'number' ? data.price : 0,
      location: data.location || 'Colombo',
      district: data.district || 'Colombo',
      sellerName: data.sellerName || 'HUTA Admin',
      phone: data.phone || '',
      isVerified: Boolean(data.isVerified),
      specsSummary: data.specsSummary || (data.category ? `${data.category} • ${data.location || 'Sri Lanka'}` : ''),
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      createdAt: data.createdAt || new Date().toISOString(),
      views: data.views || 0,
      listingId: data.listingId,
    };

    let firestoreSaved = false;
    let apiSaved = false;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'video_reels', id), sanitizeForFirestore(newReel));
        firestoreSaved = true;
      } catch (fsErr) {
        if (!recordFirestoreError(fsErr)) {
          console.warn('[VideoReels] Firestore set error:', fsErr);
        }
      }
    }

    // Sync to Express server API
    try {
      const res = await fetch(`${API_BASE}/video-reels`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-role': 'admin',
        },
        body: JSON.stringify(newReel),
      });
      if (res.ok) apiSaved = true;
    } catch {
      // Standalone
    }

    if (!firestoreSaved && !apiSaved) {
      throw new Error('Could not save video story to the database. Please try again.');
    }

    // Update local cache
    try {
      const cached = localStorage.getItem('huta_video_reels_cache');
      const list: VideoReelItem[] = cached ? JSON.parse(cached) : [];
      const updated = [newReel, ...list.filter((r) => r.id !== id)];
      localStorage.setItem('huta_video_reels_cache', JSON.stringify(updated));
    } catch {
      // ignore
    }

    return newReel;
  },

  async updateVideoReel(id: string, data: Partial<VideoReelItem>): Promise<VideoReelItem> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can manage Video Stories & Inspection Reels.');
    }
    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'video_reels', id), sanitizeForFirestore(data), { merge: true });
      } catch (fsErr) {
        if (!recordFirestoreError(fsErr)) {
          console.warn('[VideoReels] Firestore update error:', fsErr);
        }
      }
    }

    try {
      await fetch(`${API_BASE}/video-reels/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-role': 'admin',
        },
        body: JSON.stringify(data),
      });
    } catch {
      // Standalone
    }

    try {
      const cached = localStorage.getItem('huta_video_reels_cache');
      if (cached) {
        const list: VideoReelItem[] = JSON.parse(cached);
        const updated = list.map((r) => (r.id === id ? { ...r, ...data } : r));
        localStorage.setItem('huta_video_reels_cache', JSON.stringify(updated));
      }
    } catch {
      // ignore
    }

    const all = await this.getVideoReels();
    return all.find((r) => r.id === id) || (data as VideoReelItem);
  },

  async toggleVideoReel(id: string): Promise<VideoReelItem> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can manage Video Stories & Inspection Reels.');
    }
    const all = await this.getVideoReels();
    const target = all.find((r) => r.id === id);
    const nextActive = target ? target.isActive === false : false;
    return this.updateVideoReel(id, { isActive: nextActive });
  },

  async deleteVideoReel(id: string): Promise<{ success: boolean }> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can delete Video Stories & Inspection Reels.');
    }
    if (!isFirestoreQuotaActive()) {
      try {
        await deleteDoc(doc(db, 'video_reels', id));
      } catch (fsErr) {
        if (!recordFirestoreError(fsErr)) {
          console.warn('[VideoReels] Firestore delete error:', fsErr);
        }
      }
    }

    try {
      await fetch(`${API_BASE}/video-reels/${id}`, {
        method: 'DELETE',
        headers: {
          'x-admin-role': 'admin',
        },
      });
    } catch {
      // Standalone
    }

    try {
      const cached = localStorage.getItem('huta_video_reels_cache');
      if (cached) {
        const list: VideoReelItem[] = JSON.parse(cached);
        const updated = list.filter((r) => r.id !== id);
        localStorage.setItem('huta_video_reels_cache', JSON.stringify(updated));
      }
    } catch {
      // ignore
    }

    return { success: true };
  },

  // -------------------------------------------------------------
  // Sri Lankan E-Store Directory & Online Marketplace Platform
  // -------------------------------------------------------------

  async getEStores(): Promise<EStore[]> {
    let deletedIds: string[] = [];
    try {
      const rawDeleted = localStorage.getItem('huta_deleted_estores');
      const parsed = rawDeleted ? JSON.parse(rawDeleted) : [];
      deletedIds = Array.isArray(parsed) ? parsed : [];
    } catch {
      deletedIds = [];
    }

    // Clean up previous default/sample store IDs so they never appear
    const sampleIdsToRemove = [
      'estore-ceylon-spices',
      'estore-urban-lanka',
      'estore-techgadgets-lk',
      'estore-ayurveda-lanka',
    ];

    for (const sId of sampleIdsToRemove) {
      if (!deletedIds.includes(sId)) {
        deletedIds.push(sId);
        if (!isFirestoreQuotaActive()) {
          try {
            deleteDoc(doc(db, 'estores', sId)).catch(() => {});
          } catch {}
        }
      }
    }
    try {
      localStorage.setItem('huta_deleted_estores', JSON.stringify(deletedIds));
    } catch {}

    // 1. Try Cloud Firestore first unless quota cooldown is active
    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'estores'));
        if (!snap.empty) {
          const list: EStore[] = [];
          snap.forEach((d) => {
            const item = d.data() as EStore;
            if (!deletedIds.includes(item.id) && !sampleIdsToRemove.includes(item.id)) {
              list.push({ ...item, id: d.id, products: Array.isArray(item.products) ? item.products : [] });
            }
          });
          try {
            localStorage.setItem('huta_estores_cache', JSON.stringify(list));
          } catch {}
          return list;
        }
      } catch (fsErr) {
        if (!recordFirestoreError(fsErr)) {
          console.warn('[EStores] Firestore fetch error:', fsErr);
        }
      }
    }

    // 2. Try Express server API fallback
    try {
      const res = await fetch(`${API_BASE}/estores`);
      if (res.ok) {
        const remote: EStore[] = await res.json();
        if (Array.isArray(remote)) {
          const filtered = remote
            .filter((s) => !deletedIds.includes(s.id) && !sampleIdsToRemove.includes(s.id))
            .map((s) => ({ ...s, products: Array.isArray(s.products) ? s.products : [] }));
          if (filtered.length > 0) {
            try {
              localStorage.setItem('huta_estores_cache', JSON.stringify(filtered));
            } catch {}
            return filtered;
          }
        }
      }
    } catch {
      // Standalone fallback
    }

    // 3. Try localStorage cache (excluding deleted and sample stores)
    try {
      const cached = localStorage.getItem('huta_estores_cache');
      if (cached) {
        const list: EStore[] = JSON.parse(cached);
        const filtered = list.filter((s) => !deletedIds.includes(s.id) && !sampleIdsToRemove.includes(s.id));
        return filtered;
      }
    } catch {}

    return [];
  },

  async getEStoreById(id: string): Promise<EStore | null> {
    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDoc(doc(db, 'estores', id));
        if (snap.exists()) {
          const item = snap.data() as EStore;
          return { ...item, id: snap.id, products: Array.isArray(item.products) ? item.products : [] };
        }
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    try {
      const res = await fetch(`${API_BASE}/estores/${id}`);
      if (res.ok) {
        const item = (await res.json()) as EStore;
        return { ...item, products: Array.isArray(item.products) ? item.products : [] };
      }
    } catch {
      // ignore
    }

    const all = await this.getEStores();
    return all.find((s) => s.id === id) || null;
  },

  async createEStore(data: Partial<EStore>): Promise<EStore> {
    const id = data.id || `estore_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newStore: EStore = {
      id,
      storeName: String(data.storeName || 'My Sri Lanka Online Store').trim(),
      tagline: String(data.tagline || 'Authentic Sri Lankan products & online shopping').trim(),
      description: String(data.description || '').trim(),
      category: data.category || 'Fashion & Apparel',
      district: data.district || 'Colombo',
      websiteUrl: data.websiteUrl ? String(data.websiteUrl).trim() : 'https://huta.lk',
      whatsapp: data.whatsapp ? String(data.whatsapp).trim() : '0775260765',
      phone: data.phone ? String(data.phone).trim() : '',
      email: data.email ? String(data.email).trim() : '',
      logo: data.logo || 'https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&w=400&q=80',
      bannerImage: data.bannerImage || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80',
      rating: 5.0,
      reviewCount: 1,
      isVerifiedMerchant: true,
      deliveryInfo: data.deliveryInfo || 'Islandwide Cash on Delivery (COD) Available • Fast 2-3 Days Delivery',
      returnPolicy: data.returnPolicy || '7-Day Easy Exchange & Return Policy',
      foundedYear: data.foundedYear || new Date().getFullYear().toString(),
      ownerId: data.ownerId || '',
      products: Array.isArray(data.products) ? data.products : [],
      createdAt: new Date().toISOString(),
      isApproved: data.isApproved !== undefined ? Boolean(data.isApproved) : false,
    };

    const budgetedStore = (await fitEStoreWithinFirestoreBudget(
      newStore,
      (imgData, name) => api.uploadImage(imgData, name)
    )) as EStore;

    let firestoreSaved = false;
    let apiSaved = false;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'estores', id), sanitizeForFirestore(budgetedStore));
        firestoreSaved = true;
      } catch (fsErr) {
        if (!recordFirestoreError(fsErr)) {
          console.warn('[EStores] Firestore set error:', fsErr);
        }
      }
    }

    // Save to Express backend API
    try {
      const res = await fetch(`${API_BASE}/estores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(budgetedStore),
      });
      if (res.ok) apiSaved = true;
    } catch {
      // Standalone
    }

    if (!firestoreSaved && !apiSaved) {
      throw new Error('Could not register E-Store in the database. Please reduce image sizes or try again.');
    }

    // Update cache & record guest store ownership for vendor product management
    if (!data.ownerId) {
      this.addGuestEStoreId(id);
    }
    try {
      const cached = localStorage.getItem('huta_estores_cache');
      const list: EStore[] = cached ? JSON.parse(cached) : [];
      const updated = [budgetedStore, ...list.filter((s) => s.id !== id)];
      localStorage.setItem('huta_estores_cache', JSON.stringify(updated));
    } catch {}

    return budgetedStore;
  },

  getGuestEStoreIds(): string[] {
    try {
      const raw = localStorage.getItem('huta_guest_estore_ids');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  addGuestEStoreId(id: string): void {
    try {
      const ids = this.getGuestEStoreIds();
      if (!ids.includes(id)) {
        ids.unshift(id);
        localStorage.setItem('huta_guest_estore_ids', JSON.stringify(ids.slice(0, 60)));
      }
    } catch {
      // ignore
    }
  },

  async updateEStore(id: string, data: Partial<EStore>): Promise<EStore> {
    const budgetedUpdate = (await fitEStoreWithinFirestoreBudget(
      { ...data, id },
      (imgData, name) => api.uploadImage(imgData, name)
    )) as Partial<EStore>;

    let firestoreSaved = false;
    let apiSaved = false;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'estores', id), sanitizeForFirestore(budgetedUpdate), { merge: true });
        firestoreSaved = true;
      } catch (fsErr) {
        if (!recordFirestoreError(fsErr)) {
          console.warn('[EStores] Firestore update error:', fsErr);
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/estores/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(budgetedUpdate),
      });
      if (res.ok) apiSaved = true;
    } catch {
      // Standalone
    }

    if (!firestoreSaved && !apiSaved) {
      throw new Error('Could not update E-Store in the database. Please try again.');
    }

    try {
      const cached = localStorage.getItem('huta_estores_cache');
      if (cached) {
        const list: EStore[] = JSON.parse(cached);
        const updated = list.map((s) => (s.id === id ? { ...s, ...budgetedUpdate } : s));
        localStorage.setItem('huta_estores_cache', JSON.stringify(updated));
      }
    } catch {}

    const store = await this.getEStoreById(id);
    return store || (budgetedUpdate as EStore);
  },

  async deleteEStore(id: string): Promise<{ success: boolean }> {
    if (!isFirestoreQuotaActive()) {
      try {
        await deleteDoc(doc(db, 'estores', id));
      } catch (fsErr) {
        if (!recordFirestoreError(fsErr)) {
          console.warn('[EStores] Firestore delete error:', fsErr);
        }
      }
    }

    try {
      await fetch(`${API_BASE}/estores/${id}`, { method: 'DELETE' });
    } catch {
      // Standalone
    }

    try {
      const raw = localStorage.getItem('huta_deleted_estores');
      const deleted: string[] = raw ? JSON.parse(raw) : [];
      if (!deleted.includes(id)) {
        deleted.push(id);
        localStorage.setItem('huta_deleted_estores', JSON.stringify(deleted));
      }
      const cached = localStorage.getItem('huta_estores_cache');
      if (cached) {
        const list: EStore[] = JSON.parse(cached);
        const updated = list.filter((s) => s.id !== id);
        localStorage.setItem('huta_estores_cache', JSON.stringify(updated));
      }
    } catch {}

    return { success: true };
  },

  async addProductToEStore(storeId: string, productData: Partial<EStoreProduct>): Promise<EStore> {
    const store = await this.getEStoreById(storeId);
    if (!store) throw new Error('E-Store not found');

    const productId = productData.id || `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newProduct: EStoreProduct = {
      id: productId,
      storeId,
      name: String(productData.name || 'Store Item').trim(),
      price: typeof productData.price === 'number' ? productData.price : 0,
      originalPrice: productData.originalPrice,
      image: productData.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80',
      productUrl: productData.productUrl ? String(productData.productUrl).trim() : store.websiteUrl,
      description: String(productData.description || '').trim(),
      category: productData.category || store.category,
      inStock: productData.inStock !== undefined ? Boolean(productData.inStock) : true,
      featured: Boolean(productData.featured),
    };

    const updatedProducts = [newProduct, ...(store.products || [])];
    return this.updateEStore(storeId, { products: updatedProducts });
  },

  async deleteProductFromEStore(storeId: string, productId: string): Promise<EStore> {
    const store = await this.getEStoreById(storeId);
    if (!store) throw new Error('E-Store not found');

    const updatedProducts = (store.products || []).filter((p) => p.id !== productId);
    return this.updateEStore(storeId, { products: updatedProducts });
  },

  async uploadImage(data: string, filename?: string): Promise<{ success: boolean; url: string; size?: number }> {
    const res = await fetch(`${API_BASE}/upload-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, filename }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Upload image failed' }));
      throw new Error(err.error || 'Failed to upload image');
    }
    return res.json();
  },

  // -------------------------------------------------------------
  // Live Sri Lanka "Hot News" Aggregator
  // -------------------------------------------------------------
  async getSriLankaNews(forceRefresh = false): Promise<HotNewsResponse> {
    const CACHE_KEY = 'huta_sri_lanka_news_cache';
    try {
      const url = forceRefresh ? `${API_BASE}/sri-lanka-news?refresh=1` : `${API_BASE}/sri-lanka-news`;
      const res = await fetch(url, { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data: HotNewsResponse = await res.json();
        if (Array.isArray(data.articles) && data.articles.length > 0) {
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(data));
          } catch {
            // ignore
          }
          return data;
        }
      }
    } catch {
      // Fall through to client-side RSS fallback for static deploys
    }

    // Fallback for static/serverless deploys (e.g. Vercel static build without Express server)
    try {
      const stripHtml = (raw: string) =>
        (raw || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const classify = (title: string, source: string) => {
        const hay = `${title} ${source}`.toLowerCase();
        if (source === 'EconomyNext' || /\b(rupee|lkr|cbsl|imf|economy|export|tax|stock|bank|gdp|budget)\b/.test(hay)) {
          return 'Business & Economy' as const;
        }
        if (/\b(cricket|rugby|football|sports|match|tournament|cup|slc|athlete)\b/.test(hay)) {
          return 'Sports' as const;
        }
        if (/\b(ev|vehicle|car|ai|tech|digital|telecom|dialog|slt|cyber|app|startup|port)\b/.test(hay)) {
          return 'Tech & Auto' as const;
        }
        if (/\b(breaking|alert|urgent|police|weather|cyclone|flood|cabinet|parliament|president|minister)\b/.test(hay)) {
          return 'Breaking' as const;
        }
        return 'Sri Lanka' as const;
      };

      const extractImgFromHtml = (html: string): string | undefined => {
        if (!html) return undefined;
        const match = html.match(/<img[^>]+(?:src|data-src|data-lazy-src)=["']([^"']+)["']/i);
        if (!match || !match[1]) return undefined;
        const url = match[1].replace(/&amp;/g, '&').trim();
        if (
          !url ||
          url.includes('favicon') ||
          url.includes('1x1') ||
          url.includes('pixel') ||
          !/^https?:\/\//i.test(url)
        ) {
          return undefined;
        }
        return url;
      };

      const feeds = [
        { rss: 'https://www.newswire.lk/feed/', source: 'Newswire.lk' },
        { rss: 'https://economynext.com/feed/', source: 'EconomyNext' },
        { rss: 'https://www.adaderana.lk/rss.php', source: 'Ada Derana' },
        { rss: 'https://news.google.com/rss/search?q=Sri+Lanka+when:2d&hl=en-US&gl=LK&ceid=LK:en', source: 'Google News LK' },
      ];

      const responses = await Promise.allSettled(
        feeds.map((f) =>
          fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(f.rss)}`).then(async (r) => {
            if (!r.ok) return null;
            const json = await r.json();
            return { source: f.source, json };
          })
        )
      );

      const collected: HotNewsResponse['articles'] = [];
      const seenTitles = new Set<string>();
      for (const r of responses) {
        if (r.status !== 'fulfilled' || !r.value?.json?.items) continue;
        const { source, json } = r.value;
        for (const item of json.items.slice(0, 12)) {
          const title = stripHtml(item.title || '');
          const link = typeof item.link === 'string' ? item.link.trim() : '';
          if (!title || !/^https?:\/\//i.test(link)) continue;
          const key = title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 48);
          if (!key || seenTitles.has(key)) continue;
          seenTitles.add(key);

          const rawDesc = typeof item.description === 'string' ? item.description : '';
          const rawContent = typeof item.content === 'string' ? item.content : '';
          const fullText = stripHtml(rawContent || rawDesc);
          const thumb = typeof item.thumbnail === 'string' && /^https?:\/\//i.test(item.thumbnail) ? item.thumbnail : undefined;
          const encLink = typeof item.enclosure?.link === 'string' && /^https?:\/\//i.test(item.enclosure.link) ? item.enclosure.link : undefined;
          const encThumb = typeof item.enclosure?.thumbnail === 'string' && /^https?:\/\//i.test(item.enclosure.thumbnail) ? item.enclosure.thumbnail : undefined;
          const imageUrl =
            thumb ||
            encLink ||
            encThumb ||
            extractImgFromHtml(rawDesc) ||
            extractImgFromHtml(rawContent);

          const pubDateIso = item.pubDate
            ? new Date(String(item.pubDate).replace(' ', 'T') + (String(item.pubDate).includes('Z') || String(item.pubDate).includes('+') ? '' : 'Z'))
            : new Date();
          const publishedAt = isNaN(pubDateIso.getTime()) ? new Date().toISOString() : pubDateIso.toISOString();

          collected.push({
            id: `lk-news-${btoa(unescape(encodeURIComponent(link))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 20)}`,
            title,
            summary: fullText ? fullText.slice(0, 300) : `Latest Sri Lanka update reported by ${source}.`,
            content: fullText ? fullText.slice(0, 2600) : undefined,
            link,
            source,
            category: classify(title, source),
            imageUrl,
            publishedAt,
          });
        }
      }

      if (collected.length > 0) {
        collected.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
        const result: HotNewsResponse = {
          articles: collected.slice(0, 30),
          sources: Array.from(new Set(collected.map((a) => a.source))),
          lastUpdated: new Date().toISOString(),
          isLive: true,
        };
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(result));
        } catch {
          // ignore
        }
        return result;
      }
    } catch {
      // Fallback to localStorage cache
    }

    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as HotNewsResponse;
        if (parsed && Array.isArray(parsed.articles)) {
          const ids = parsed.articles.map((a) => a.id);
          if (new Set(ids).size === parsed.articles.length) {
            return parsed;
          }
          localStorage.removeItem(CACHE_KEY);
        }
      }
    } catch {
      // ignore
    }

    return {
      articles: [],
      sources: [],
      lastUpdated: new Date().toISOString(),
      isLive: false,
    };
  },

  async getSriLankaNewsArticlePreview(articleUrl: string): Promise<{
    paragraphs: string[];
    resolvedUrl: string;
    imageUrl?: string;
  }> {
    try {
      const res = await fetch(
        `${API_BASE}/sri-lanka-news/article?url=${encodeURIComponent(articleUrl)}`
      );
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        return {
          paragraphs: Array.isArray(data.paragraphs) ? data.paragraphs : [],
          resolvedUrl: typeof data.resolvedUrl === 'string' && data.resolvedUrl ? data.resolvedUrl : articleUrl,
          imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
        };
      }
    } catch {
      // Fallback to RSS summary
    }
    return { paragraphs: [], resolvedUrl: articleUrl };
  },

  // -------------------------------------------------------------
  // Wanted / Buyer Request Board ("Looking For")
  // -------------------------------------------------------------

  getGuestBuyerRequestIds(): string[] {
    try {
      const raw = localStorage.getItem('huta_guest_buyer_request_ids');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  addGuestBuyerRequestId(id: string): void {
    try {
      const current = this.getGuestBuyerRequestIds();
      if (!current.includes(id)) {
        current.unshift(id);
        localStorage.setItem('huta_guest_buyer_request_ids', JSON.stringify(current));
      }
    } catch {
      // ignore
    }
  },

  subscribeToBuyerRequests(callback: (requests: BuyerRequest[]) => void): () => void {
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;
    const fetchRest = async (): Promise<BuyerRequest[]> => {
      try {
        const res = await fetch(`${API_BASE}/buyer-requests`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            return [...data].sort(
              (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
            );
          }
        }
      } catch {
        // ignore network error
      }
      return [];
    };

    const startRestFallback = () => {
      if (fallbackTimer) return;
      fetchRest().then((items) => {
        if (items.length > 0) callback(items);
      }).catch(() => {});
      fallbackTimer = setInterval(() => {
        fetchRest().then(callback).catch(() => {});
      }, 30000);
    };

    if (isFirestoreQuotaActive()) {
      startRestFallback();
      return () => {
        if (fallbackTimer) clearInterval(fallbackTimer);
      };
    }

    try {
      const colRef = collection(db, 'buyer_requests');
      const unsub = onSnapshot(
        colRef,
        (snapshot) => {
          const fsItems: BuyerRequest[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as BuyerRequest;
            const offers = Array.isArray(raw.offers) ? raw.offers : [];
            fsItems.push({
              ...raw,
              id: raw.id || docSnap.id,
              offers,
              offersCount: typeof raw.offersCount === 'number' ? raw.offersCount : offers.length,
            });
          });
          if (fsItems.length === 0) {
            fetchRest().then(callback).catch(() => callback([]));
          } else {
            fsItems.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
            callback(fsItems);
          }
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'buyer_requests');
          recordFirestoreError(err);
          startRestFallback();
        }
      );
      return () => {
        try {
          unsub();
        } catch {
          // ignore
        }
        if (fallbackTimer) clearInterval(fallbackTimer);
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'buyer_requests');
      recordFirestoreError(err);
      startRestFallback();
      return () => {
        if (fallbackTimer) clearInterval(fallbackTimer);
      };
    }
  },

  async getBuyerRequests(): Promise<BuyerRequest[]> {
    const map = new Map<string, BuyerRequest>();

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'buyer_requests'));
        snap.forEach((docSnap) => {
          const raw = docSnap.data() as BuyerRequest;
          const offers = Array.isArray(raw.offers) ? raw.offers : [];
          const normalized: BuyerRequest = {
            ...raw,
            id: raw.id || docSnap.id,
            offers,
            offersCount: typeof raw.offersCount === 'number' ? raw.offersCount : offers.length,
          };
          map.set(normalized.id, normalized);
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'buyer_requests');
        recordFirestoreError(err);
      }
    }

    try {
      const res = await fetch(`${API_BASE}/buyer-requests`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const item of data) {
            if (item && item.id && !map.has(item.id)) {
              const offers = Array.isArray(item.offers) ? item.offers : [];
              map.set(item.id, {
                ...item,
                offers,
                offersCount: typeof item.offersCount === 'number' ? item.offersCount : offers.length,
              });
            }
          }
        }
      }
    } catch {
      // backend optional
    }

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  },

  async createBuyerRequest(data: {
    title: string;
    category: string;
    district: string;
    location?: string;
    maxBudget: number;
    urgency: BuyerRequestUrgency;
    description: string;
    buyerName: string;
    buyerPhone: string;
    userId?: string;
  }): Promise<BuyerRequest> {
    const id = `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const districtVal = String(data.district || 'Colombo').trim() || 'Colombo';
    const normalizedPhone = normalizeSriLankanPhone(data.buyerPhone) || String(data.buyerPhone).trim();

    const newReq: BuyerRequest = {
      id,
      title: String(data.title || '').trim(),
      category: String(data.category || 'Other').trim() || 'Other',
      district: districtVal,
      location: String(data.location || districtVal).trim() || districtVal,
      maxBudget: Math.max(0, Number(data.maxBudget) || 0),
      urgency: data.urgency || 'this_week',
      description: String(data.description || '').trim(),
      buyerName: String(data.buyerName || 'Verified Buyer').trim() || 'Verified Buyer',
      buyerPhone: normalizedPhone,
      userId: data.userId || api.getCurrentUser()?.id || 'guest',
      status: 'open',
      offersCount: 0,
      offers: [],
      createdAt: now,
      updatedAt: now,
    };

    const clean = sanitizeForFirestore(newReq) as BuyerRequest;

    let firestoreSaved = false;
    let apiSaved = false;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'buyer_requests', id), clean);
        firestoreSaved = true;
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.CREATE, `buyer_requests/${id}`);
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/buyer-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clean),
      });
      if (res.ok) {
        apiSaved = true;
        const saved = await res.json();
        this.addGuestBuyerRequestId(saved.id || clean.id);
        return saved;
      }
    } catch {
      // backend optional
    }

    if (!firestoreSaved && !apiSaved) {
      throw new Error('Could not post buyer request right now. Please try again.');
    }

    this.addGuestBuyerRequestId(clean.id);
    return clean;
  },

  async addBuyerRequestOffer(
    requestItem: BuyerRequest,
    offerInput: {
      sellerName: string;
      sellerPhone: string;
      sellerUserId?: string;
      itemTitle: string;
      offeredPrice: number;
      message: string;
      listingId?: string;
    }
  ): Promise<BuyerRequest> {
    const newOffer: BuyerRequestOffer = {
      id: `offer_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      sellerName: String(offerInput.sellerName || '').trim(),
      sellerPhone: normalizeSriLankanPhone(offerInput.sellerPhone) || String(offerInput.sellerPhone).trim(),
      sellerUserId: offerInput.sellerUserId,
      itemTitle: String(offerInput.itemTitle || '').trim(),
      offeredPrice: Math.max(0, Number(offerInput.offeredPrice) || 0),
      message: String(offerInput.message || '').trim(),
      listingId: offerInput.listingId,
      createdAt: new Date().toISOString(),
    };

    const currentOffers = Array.isArray(requestItem.offers) ? requestItem.offers : [];
    const updatedOffers = [newOffer, ...currentOffers];
    const now = new Date().toISOString();
    const updatedReq: BuyerRequest = {
      ...requestItem,
      offers: updatedOffers,
      offersCount: updatedOffers.length,
      updatedAt: now,
    };

    const cleanUpdate = sanitizeForFirestore({
      offers: updatedOffers,
      offersCount: updatedOffers.length,
      updatedAt: now,
    });

    if (!isFirestoreQuotaActive()) {
      try {
        await updateDoc(doc(db, 'buyer_requests', requestItem.id), cleanUpdate);
      } catch (err) {
        if (!recordFirestoreError(err)) {
          try {
            await setDoc(doc(db, 'buyer_requests', requestItem.id), sanitizeForFirestore(updatedReq), { merge: true });
          } catch (innerErr) {
            handleFirestoreError(innerErr, OperationType.UPDATE, `buyer_requests/${requestItem.id}`);
          }
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/buyer-requests/${requestItem.id}/offers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOffer),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // backend optional
    }

    return updatedReq;
  },

  async updateBuyerRequestStatus(requestId: string, status: BuyerRequestStatus): Promise<void> {
    const updatedAt = new Date().toISOString();
    if (!isFirestoreQuotaActive()) {
      try {
        await updateDoc(doc(db, 'buyer_requests', requestId), { status, updatedAt });
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.UPDATE, `buyer_requests/${requestId}`);
        }
      }
    }

    try {
      await fetch(`${API_BASE}/buyer-requests/${requestId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
    } catch {
      // backend optional
    }
  },

  async deleteBuyerRequest(requestId: string): Promise<void> {
    if (!isFirestoreQuotaActive()) {
      try {
        await deleteDoc(doc(db, 'buyer_requests', requestId));
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.DELETE, `buyer_requests/${requestId}`);
        }
      }
    }

    try {
      await fetch(`${API_BASE}/buyer-requests/${requestId}`, {
        method: 'DELETE',
      });
    } catch {
      // backend optional
    }
  },

  // -------------------------------------------------------------
  // Sri Lanka Donate Hub (Most Needed Hospitals & Humanitarian Aid)
  // -------------------------------------------------------------

  getGuestDonationCauseIds(): string[] {
    try {
      const raw = localStorage.getItem('huta_guest_donation_ids');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  addGuestDonationCauseId(id: string): void {
    try {
      const ids = this.getGuestDonationCauseIds();
      if (!ids.includes(id)) {
        ids.unshift(id);
        localStorage.setItem('huta_guest_donation_ids', JSON.stringify(ids.slice(0, 50)));
      }
    } catch {
      // ignore
    }
  },

  subscribeToDonationCauses(
    callback: (causes: DonationCause[]) => void,
    onStatusChange?: (status: 'live' | 'reconnecting' | 'offline') => void
  ): () => void {
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;
    let eventSource: EventSource | null = null;
    let unsubFirestore: (() => void) | null = null;
    let sseConnected = false;
    let fsConnected = false;
    let disposed = false;

    const sseMap = new Map<string, DonationCause>();
    const fsMap = new Map<string, DonationCause>();
    const deletedIds = new Set<string>();

    const urgencyRank: Record<string, number> = { critical: 0, urgent: 1, ongoing: 2 };
    const sortCauses = (list: DonationCause[]) =>
      [...list].sort((a, b) => {
        const uDiff = (urgencyRank[a.urgency] ?? 3) - (urgencyRank[b.urgency] ?? 3);
        if (uDiff !== 0) return uDiff;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });

    const normalizeCause = (raw: DonationCause, fallbackId?: string): DonationCause => {
      const pledges = Array.isArray(raw.pledges) ? raw.pledges : [];
      const neededItems = Array.isArray(raw.neededItems) ? raw.neededItems : [];
      return {
        ...raw,
        id: raw.id || fallbackId || '',
        neededItems,
        pledges,
        pledgeCount: typeof raw.pledgeCount === 'number' ? raw.pledgeCount : pledges.length,
        totalPledgedLkr:
          typeof raw.totalPledgedLkr === 'number'
            ? raw.totalPledgedLkr
            : pledges.reduce((acc, p) => acc + Math.max(0, Number(p.amountLkr) || 0), 0),
      };
    };

    const updateStatus = () => {
      if (disposed || !onStatusChange) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        onStatusChange('offline');
        return;
      }
      onStatusChange(sseConnected || fsConnected ? 'live' : 'reconnecting');
    };

    const emitMerged = () => {
      if (disposed) return;
      const merged = new Map<string, DonationCause>();

      for (const [id, item] of sseMap.entries()) {
        if (!deletedIds.has(id)) {
          merged.set(id, item);
        }
      }

      for (const [id, fsItem] of fsMap.entries()) {
        if (deletedIds.has(id)) continue;
        const sseItem = merged.get(id);
        if (!sseItem) {
          merged.set(id, fsItem);
          continue;
        }
        const fsUpdated = new Date(fsItem.updatedAt || fsItem.createdAt || 0).getTime();
        const sseUpdated = new Date(sseItem.updatedAt || sseItem.createdAt || 0).getTime();
        if (fsUpdated > sseUpdated || (fsUpdated === sseUpdated && (fsItem.pledgeCount || 0) > (sseItem.pledgeCount || 0))) {
          merged.set(id, fsItem);
        }
      }

      callback(sortCauses(Array.from(merged.values())));
    };

    const fetchRest = async (): Promise<DonationCause[]> => {
      try {
        const res = await fetch(`${API_BASE}/donations`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            sseMap.clear();
            for (const item of data) {
              if (item && item.id) {
                deletedIds.delete(item.id);
                sseMap.set(item.id, normalizeCause(item));
              }
            }
            emitMerged();
            return sortCauses(data);
          }
        }
      } catch {
        // ignore network error
      }
      return [];
    };

    const startRestFallback = () => {
      if (fallbackTimer || disposed) return;
      fetchRest().catch(() => {});
      fallbackTimer = setInterval(() => {
        if (!sseConnected && !fsConnected) {
          fetchRest().catch(() => {});
        }
      }, 15000);
    };

    updateStatus();

    // 1. Primary Real-Time Server-Sent Events (SSE) stream (instant <100ms updates across sessions)
    if (typeof window !== 'undefined' && typeof EventSource !== 'undefined') {
      try {
        eventSource = new EventSource(`${API_BASE}/donations/stream`);

        const handleSsePayload = (rawData: string) => {
          if (disposed) return;
          try {
            const payload = JSON.parse(rawData) as {
              type?: string;
              cause?: DonationCause | null;
              deletedId?: string | null;
              causes?: DonationCause[];
            };

            if (payload.deletedId) {
              deletedIds.add(payload.deletedId);
              sseMap.delete(payload.deletedId);
              fsMap.delete(payload.deletedId);
            }

            if (Array.isArray(payload.causes)) {
              const incomingIds = new Set<string>();
              sseMap.clear();
              for (const rawItem of payload.causes) {
                if (rawItem && rawItem.id) {
                  incomingIds.add(rawItem.id);
                  deletedIds.delete(rawItem.id);
                  sseMap.set(rawItem.id, normalizeCause(rawItem));
                }
              }
              // Clear stale items on full authoritative init/delete from server
              if (payload.type === 'init' || payload.type === 'delete') {
                for (const existingFsId of Array.from(fsMap.keys())) {
                  if (!incomingIds.has(existingFsId) && payload.deletedId === existingFsId) {
                    fsMap.delete(existingFsId);
                  }
                }
              }
            } else if (payload.cause && payload.cause.id) {
              deletedIds.delete(payload.cause.id);
              sseMap.set(payload.cause.id, normalizeCause(payload.cause));
            }

            sseConnected = true;
            updateStatus();
            emitMerged();
          } catch {
            // ignore malformed event frame
          }
        };

        eventSource.addEventListener('donations', (ev) => {
          handleSsePayload((ev as MessageEvent).data);
        });
        eventSource.onmessage = (ev) => {
          handleSsePayload(ev.data);
        };
        eventSource.onopen = () => {
          sseConnected = true;
          updateStatus();
        };
        eventSource.onerror = () => {
          sseConnected = false;
          updateStatus();
        };
      } catch {
        startRestFallback();
      }
    } else {
      startRestFallback();
    }

    // 2. Real-Time Cloud Firestore listener (mirrors across deployments & offline cache)
    if (!isFirestoreQuotaActive()) {
      try {
        const colRef = collection(db, 'donations');
        unsubFirestore = onSnapshot(
          colRef,
          (snapshot) => {
            if (disposed) return;
            for (const change of snapshot.docChanges()) {
              if (change.type === 'removed') {
                const removedId = change.doc.id;
                deletedIds.add(removedId);
                fsMap.delete(removedId);
                sseMap.delete(removedId);
              }
            }

            fsMap.clear();
            snapshot.forEach((docSnap) => {
              const normalized = normalizeCause(docSnap.data() as DonationCause, docSnap.id);
              if (normalized.id) {
                deletedIds.delete(normalized.id);
                fsMap.set(normalized.id, normalized);
              }
            });

            fsConnected = true;
            updateStatus();
            if (fsMap.size > 0 || sseMap.size > 0) {
              emitMerged();
            } else {
              fetchRest().catch(() => {});
            }
          },
          (err) => {
            handleFirestoreError(err, OperationType.LIST, 'donations');
            recordFirestoreError(err);
            fsConnected = false;
            updateStatus();
            if (!sseConnected) startRestFallback();
          }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'donations');
        recordFirestoreError(err);
        fsConnected = false;
        updateStatus();
        if (!sseConnected) startRestFallback();
      }
    }

    // 3. Re-sync immediately when device wakes up, returns to tab, or regains internet
    const handleOnline = () => {
      updateStatus();
      fetchRest().catch(() => {});
    };
    const handleOffline = () => {
      updateStatus();
    };
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchRest().catch(() => {});
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      disposed = true;
      if (fallbackTimer) clearInterval(fallbackTimer);
      if (eventSource) {
        try {
          eventSource.close();
        } catch {
          // ignore
        }
      }
      if (unsubFirestore) {
        try {
          unsubFirestore();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  },

  async getDonationCauses(): Promise<DonationCause[]> {
    const map = new Map<string, DonationCause>();

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'donations'));
        snap.forEach((docSnap) => {
          const raw = docSnap.data() as DonationCause;
          const pledges = Array.isArray(raw.pledges) ? raw.pledges : [];
          const neededItems = Array.isArray(raw.neededItems) ? raw.neededItems : [];
          const normalized: DonationCause = {
            ...raw,
            id: raw.id || docSnap.id,
            neededItems,
            pledges,
            pledgeCount: typeof raw.pledgeCount === 'number' ? raw.pledgeCount : pledges.length,
            totalPledgedLkr:
              typeof raw.totalPledgedLkr === 'number'
                ? raw.totalPledgedLkr
                : pledges.reduce((acc, p) => acc + Math.max(0, Number(p.amountLkr) || 0), 0),
          };
          map.set(normalized.id, normalized);
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'donations');
        recordFirestoreError(err);
      }
    }

    try {
      const res = await fetch(`${API_BASE}/donations`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const item of data) {
            if (item && item.id && !map.has(item.id)) {
              const pledges = Array.isArray(item.pledges) ? item.pledges : [];
              const neededItems = Array.isArray(item.neededItems) ? item.neededItems : [];
              map.set(item.id, {
                ...item,
                neededItems,
                pledges,
                pledgeCount: typeof item.pledgeCount === 'number' ? item.pledgeCount : pledges.length,
                totalPledgedLkr:
                  typeof item.totalPledgedLkr === 'number'
                    ? item.totalPledgedLkr
                    : pledges.reduce((acc: number, p: DonationPledge) => acc + Math.max(0, Number(p.amountLkr) || 0), 0),
              });
            }
          }
        }
      }
    } catch {
      // backend optional
    }

    const urgencyRank: Record<string, number> = { critical: 0, urgent: 1, ongoing: 2 };
    return Array.from(map.values()).sort((a, b) => {
      const uDiff = (urgencyRank[a.urgency] ?? 3) - (urgencyRank[b.urgency] ?? 3);
      if (uDiff !== 0) return uDiff;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  },

  async createDonationCause(data: {
    organizationName: string;
    title: string;
    category: DonationCategory;
    district: string;
    address: string;
    officialWebsite?: string;
    contactPhone: string;
    contactPerson?: string;
    urgency: DonationUrgency;
    bankDetailsNote: string;
    neededItems: string[];
    description: string;
    image?: string;
    userId?: string;
  }): Promise<DonationCause> {
    const id = `don_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const districtVal = String(data.district || 'Colombo').trim().slice(0, 100) || 'Colombo';
    const normalizedPhone = normalizeSriLankanPhone(data.contactPhone) || String(data.contactPhone).trim();

    const newCause: DonationCause = {
      id,
      organizationName: String(data.organizationName || '').trim().slice(0, 160),
      title: String(data.title || '').trim().slice(0, 200),
      category: data.category || 'Hospitals & Medical',
      district: districtVal,
      address: String(data.address || districtVal).trim().slice(0, 240),
      officialWebsite: data.officialWebsite ? String(data.officialWebsite).trim().slice(0, 300) : undefined,
      contactPhone: normalizedPhone.slice(0, 50),
      contactPerson: data.contactPerson ? String(data.contactPerson).trim().slice(0, 120) : undefined,
      urgency: data.urgency || 'urgent',
      status: 'active',
      verifiedOfficial: false,
      bankDetailsNote: String(data.bankDetailsNote || '').trim().slice(0, 1000) || 'Verify details directly with the hospital or charity coordinator before contributing.',
      neededItems: (Array.isArray(data.neededItems) ? data.neededItems : []).slice(0, 25),
      description: String(data.description || '').trim().slice(0, 4000),
      image: data.image,
      pledgeCount: 0,
      totalPledgedLkr: 0,
      pledges: [],
      userId: data.userId || api.getCurrentUser()?.id || 'guest',
      createdAt: now,
      updatedAt: now,
    };

    const clean = sanitizeForFirestore(newCause) as DonationCause;

    let firestoreSaved = false;
    let apiSaved = false;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'donations', id), clean);
        firestoreSaved = true;
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.CREATE, `donations/${id}`);
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/donations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clean),
      });
      if (res.ok) {
        apiSaved = true;
        const saved = await res.json();
        this.addGuestDonationCauseId(saved.id || clean.id);
        return saved;
      }
    } catch {
      // backend optional
    }

    if (!firestoreSaved && !apiSaved) {
      throw new Error('Could not submit donation appeal right now. Please try again.');
    }

    this.addGuestDonationCauseId(clean.id);
    return clean;
  },

  async addDonationPledge(
    cause: DonationCause,
    pledgeInput: {
      donorName: string;
      donorPhone?: string;
      donorDistrict?: string;
      pledgeType: DonationPledgeType;
      amountLkr?: number;
      itemsSummary?: string;
      message?: string;
    }
  ): Promise<DonationCause> {
    const newPledge: DonationPledge = {
      id: `pledge_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      donorName: String(pledgeInput.donorName || '').trim().slice(0, 100),
      donorPhone: pledgeInput.donorPhone
        ? (normalizeSriLankanPhone(pledgeInput.donorPhone) || String(pledgeInput.donorPhone).trim()).slice(0, 50)
        : undefined,
      donorDistrict: pledgeInput.donorDistrict ? String(pledgeInput.donorDistrict).trim().slice(0, 80) : undefined,
      pledgeType: pledgeInput.pledgeType || 'supplies',
      amountLkr: Math.max(0, Number(pledgeInput.amountLkr) || 0),
      itemsSummary: pledgeInput.itemsSummary ? String(pledgeInput.itemsSummary).trim().slice(0, 240) : undefined,
      message: pledgeInput.message ? String(pledgeInput.message).trim().slice(0, 500) : undefined,
      createdAt: new Date().toISOString(),
    };

    const currentPledges = Array.isArray(cause.pledges) ? cause.pledges : [];
    const updatedPledges = [newPledge, ...currentPledges].slice(0, 200);
    const totalPledgedLkr = updatedPledges.reduce((acc, p) => acc + Math.max(0, Number(p.amountLkr) || 0), 0);
    const now = new Date().toISOString();
    const updatedCause: DonationCause = {
      ...cause,
      pledges: updatedPledges,
      pledgeCount: updatedPledges.length,
      totalPledgedLkr,
      updatedAt: now,
    };

    const cleanUpdate = sanitizeForFirestore({
      pledges: updatedPledges,
      pledgeCount: updatedPledges.length,
      totalPledgedLkr,
      updatedAt: now,
    });

    if (!isFirestoreQuotaActive()) {
      try {
        await updateDoc(doc(db, 'donations', cause.id), cleanUpdate);
      } catch (err) {
        if (!recordFirestoreError(err)) {
          try {
            await setDoc(doc(db, 'donations', cause.id), sanitizeForFirestore(updatedCause), { merge: true });
          } catch (innerErr) {
            handleFirestoreError(innerErr, OperationType.UPDATE, `donations/${cause.id}`);
          }
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/donations/${cause.id}/pledges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPledge),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // backend optional
    }

    return updatedCause;
  },

  async updateDonationCauseStatus(causeId: string, status: DonationStatus): Promise<void> {
    const updatedAt = new Date().toISOString();
    if (!isFirestoreQuotaActive()) {
      try {
        await updateDoc(doc(db, 'donations', causeId), { status, updatedAt });
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.UPDATE, `donations/${causeId}`);
        }
      }
    }

    try {
      await fetch(`${API_BASE}/donations/${causeId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
    } catch {
      // backend optional
    }
  },

  async deleteDonationCause(causeId: string): Promise<void> {
    if (!isFirestoreQuotaActive()) {
      try {
        await deleteDoc(doc(db, 'donations', causeId));
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.DELETE, `donations/${causeId}`);
        }
      }
    }

    try {
      await fetch(`${API_BASE}/donations/${causeId}`, {
        method: 'DELETE',
      });
    } catch {
      // backend optional
    }
  },

  // -------------------------------------------------------------
  // Sri Lanka Travel & Tourism Booking System (Admin-Controlled)
  // -------------------------------------------------------------

  async getTravelConfig(): Promise<TravelPricingConfig> {
    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDoc(doc(db, 'travel_config', 'main'));
        if (snap.exists()) {
          const raw = snap.data() as TravelPricingConfig;
          if (raw && Array.isArray(raw.packages) && raw.packages.length > 0) {
            return {
              ...DEFAULT_TRAVEL_CONFIG,
              ...raw,
              id: 'main',
              packages: raw.packages,
              vehicleTiers: Array.isArray(raw.vehicleTiers) && raw.vehicleTiers.length > 0
                ? raw.vehicleTiers
                : DEFAULT_TRAVEL_CONFIG.vehicleTiers,
              addons: Array.isArray(raw.addons) ? raw.addons : DEFAULT_TRAVEL_CONFIG.addons,
            };
          }
        }
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    try {
      const res = await fetch(`${API_BASE}/travel-config`);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.packages)) {
          return {
            ...DEFAULT_TRAVEL_CONFIG,
            ...data,
            id: 'main',
          };
        }
      }
    } catch {
      // backend optional
    }

    return DEFAULT_TRAVEL_CONFIG;
  },

  async saveTravelConfig(config: TravelPricingConfig): Promise<TravelPricingConfig> {
    if (!api.isAdmin()) {
      throw new Error('Admin login required to modify travel packages and charges.');
    }
    const updated: TravelPricingConfig = {
      ...config,
      id: 'main',
      updatedAt: new Date().toISOString(),
    };
    const clean = sanitizeForFirestore(updated) as TravelPricingConfig;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'travel_config', 'main'), clean);
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.WRITE, 'travel_config/main');
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/admin/travel-config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-role': 'admin',
        },
        body: JSON.stringify(clean),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // backend optional
    }

    return updated;
  },

  async getAdminTravelBookings(): Promise<TravelBooking[]> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can view customer bookings.');
    }
    const map = new Map<string, TravelBooking>();

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'travel_bookings'));
        snap.forEach((docSnap) => {
          const raw = docSnap.data() as TravelBooking;
          map.set(raw.id || docSnap.id, {
            ...raw,
            id: raw.id || docSnap.id,
            addons: Array.isArray(raw.addons) ? raw.addons : [],
            children: typeof raw.children === 'number' ? raw.children : 0,
          });
        });
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    try {
      const res = await fetch(`${API_BASE}/admin/travel-bookings`, {
        headers: {
          'x-admin-role': 'admin',
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const item of data) {
            if (item && item.id) {
              const existing = map.get(item.id);
              const useServer =
                !existing ||
                new Date(item.updatedAt || 0).getTime() >= new Date(existing.updatedAt || 0).getTime();
              if (useServer) {
                map.set(item.id, {
                  ...item,
                  addons: Array.isArray(item.addons) ? item.addons : [],
                  children: typeof item.children === 'number' ? item.children : 0,
                });
              }
            }
          }
        }
      }
    } catch {
      // backend optional
    }

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  },

  async createTravelBooking(input: {
    packageId: string;
    packageTitle: string;
    vendorId?: string;
    vendorName?: string;
    category: TravelPackageCategory;
    destination: string;
    startDate: string;
    days: number;
    adults: number;
    children: number;
    pickupLocation: string;
    vehicleTier: TravelVehicleTier;
    addons: string[];
    travelerName: string;
    travelerPhone: string;
    travelerEmail?: string;
    specialRequests?: string;
    totalLkr: number;
    preferredCurrency?: 'LKR' | 'USD';
    usdExchangeRate?: number;
    userId?: string;
  }): Promise<TravelBooking> {
    const id = `trv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const bookingRef = `HUTA-TRV-${Math.floor(10000 + Math.random() * 90000)}`;
    const now = new Date().toISOString();
    const normalizedPhone = normalizeSriLankanPhone(input.travelerPhone) || String(input.travelerPhone || '').trim();
    const baseAmountLkr = Math.max(0, Number(input.totalLkr) || 0);

    const booking: TravelBooking = {
      id,
      bookingRef,
      packageId: String(input.packageId || 'custom_sl_trip').trim().slice(0, 128),
      packageTitle: String(input.packageTitle || '').trim().slice(0, 200),
      vendorId: input.vendorId ? String(input.vendorId).trim().slice(0, 128) : undefined,
      vendorName: input.vendorName ? String(input.vendorName).trim().slice(0, 160) : undefined,
      category: input.category || 'Tour Packages',
      destination: String(input.destination || 'Sri Lanka').trim().slice(0, 120),
      startDate: String(input.startDate || now.slice(0, 10)).trim().slice(0, 32),
      days: Math.min(30, Math.max(1, Number(input.days) || 1)),
      adults: Math.min(30, Math.max(1, Number(input.adults) || 2)),
      children: Math.min(20, Math.max(0, Number(input.children) || 0)),
      pickupLocation: String(input.pickupLocation || 'Colombo / BIA Airport (CMB)').trim().slice(0, 120),
      vehicleTier: input.vehicleTier || 'Luxury KDH Van',
      addons: (Array.isArray(input.addons) ? input.addons : []).slice(0, 10),
      travelerName: String(input.travelerName || '').trim().slice(0, 120),
      travelerPhone: normalizedPhone.slice(0, 50),
      travelerEmail: input.travelerEmail ? String(input.travelerEmail).trim().slice(0, 150) : undefined,
      specialRequests: input.specialRequests ? String(input.specialRequests).trim().slice(0, 1500) : undefined,
      baseAmountLkr,
      adminAdjustmentLkr: 0,
      totalLkr: baseAmountLkr,
      preferredCurrency: input.preferredCurrency === 'USD' ? 'USD' : 'LKR',
      usdExchangeRate: Math.min(2000, Math.max(50, Number(input.usdExchangeRate) || 300)),
      status: 'pending',
      userId: input.userId || api.getCurrentUser()?.id || 'guest',
      createdAt: now,
      updatedAt: now,
    };

    const clean = sanitizeForFirestore(booking) as TravelBooking;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'travel_bookings', id), clean);
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.CREATE, `travel_bookings/${id}`);
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/travel-bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clean),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // backend optional
    }

    return clean;
  },

  async adminUpdateTravelBooking(
    booking: TravelBooking,
    updates: {
      status?: TravelBookingStatus;
      startDate?: string;
      days?: number;
      pickupLocation?: string;
      vehicleTier?: TravelVehicleTier;
      baseAmountLkr?: number;
      adminAdjustmentLkr?: number;
      adminAdjustmentNote?: string;
      totalLkr?: number;
      assignedDriverName?: string;
      assignedDriverPhone?: string;
      adminNotes?: string;
    }
  ): Promise<TravelBooking> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can edit customer bookings and charges.');
    }
    const updatedAt = new Date().toISOString();
    const nextBase = updates.baseAmountLkr !== undefined ? Math.max(0, Number(updates.baseAmountLkr) || 0) : (booking.baseAmountLkr ?? booking.totalLkr);
    const nextAdj = updates.adminAdjustmentLkr !== undefined ? (Number(updates.adminAdjustmentLkr) || 0) : (booking.adminAdjustmentLkr ?? 0);
    const nextTotal = updates.totalLkr !== undefined ? Math.max(0, Number(updates.totalLkr) || 0) : Math.max(0, nextBase + nextAdj);

    const updatedBooking: TravelBooking = {
      ...booking,
      status: updates.status || booking.status,
      startDate: updates.startDate || booking.startDate,
      days: updates.days ?? booking.days,
      pickupLocation: updates.pickupLocation || booking.pickupLocation,
      vehicleTier: updates.vehicleTier || booking.vehicleTier,
      baseAmountLkr: nextBase,
      adminAdjustmentLkr: nextAdj,
      adminAdjustmentNote: updates.adminAdjustmentNote !== undefined ? updates.adminAdjustmentNote : booking.adminAdjustmentNote,
      totalLkr: nextTotal,
      assignedDriverName: updates.assignedDriverName !== undefined ? updates.assignedDriverName : booking.assignedDriverName,
      assignedDriverPhone: updates.assignedDriverPhone !== undefined ? updates.assignedDriverPhone : booking.assignedDriverPhone,
      adminNotes: updates.adminNotes !== undefined ? updates.adminNotes : booking.adminNotes,
      updatedAt,
    };

    if (!isFirestoreQuotaActive()) {
      try {
        const payload = sanitizeForFirestore({
          status: updatedBooking.status,
          startDate: updatedBooking.startDate,
          days: updatedBooking.days,
          pickupLocation: updatedBooking.pickupLocation,
          vehicleTier: updatedBooking.vehicleTier,
          baseAmountLkr: updatedBooking.baseAmountLkr,
          adminAdjustmentLkr: updatedBooking.adminAdjustmentLkr,
          adminAdjustmentNote: updatedBooking.adminAdjustmentNote,
          totalLkr: updatedBooking.totalLkr,
          assignedDriverName: updatedBooking.assignedDriverName,
          assignedDriverPhone: updatedBooking.assignedDriverPhone,
          adminNotes: updatedBooking.adminNotes,
          updatedAt,
        });
        await updateDoc(doc(db, 'travel_bookings', booking.id), payload);
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.UPDATE, `travel_bookings/${booking.id}`);
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/admin/travel-bookings/${booking.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-role': 'admin',
        },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // backend optional
    }

    return updatedBooking;
  },

  async adminDeleteTravelBooking(bookingId: string): Promise<void> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can delete customer bookings.');
    }
    if (!isFirestoreQuotaActive()) {
      try {
        await deleteDoc(doc(db, 'travel_bookings', bookingId));
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.DELETE, `travel_bookings/${bookingId}`);
        }
      }
    }

    try {
      await fetch(`${API_BASE}/admin/travel-bookings/${bookingId}`, {
        method: 'DELETE',
        headers: { 'x-admin-role': 'admin' },
      });
    } catch {
      // backend optional
    }
  },

  // -------------------------------------------------------------
  // Sri Lanka Tourist Vendors & Shareable Partner Link System
  // -------------------------------------------------------------

  getGuestTravelVendorRefs(): Array<{ id: string; vendorRef: string; phone: string; businessName: string }> {
    try {
      const raw = localStorage.getItem('huta_guest_travel_vendors');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveGuestTravelVendorRef(vendor: TravelVendor): void {
    try {
      const list = this.getGuestTravelVendorRefs().filter(
        (item) => item.id !== vendor.id && item.vendorRef !== vendor.vendorRef
      );
      list.unshift({
        id: vendor.id,
        vendorRef: vendor.vendorRef,
        phone: vendor.phone,
        businessName: vendor.businessName,
      });
      localStorage.setItem('huta_guest_travel_vendors', JSON.stringify(list.slice(0, 20)));
    } catch {
      // ignore
    }
  },

  async getPublicTravelVendors(): Promise<TravelVendor[]> {
    const map = new Map<string, TravelVendor>();

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(
          query(collection(db, 'travel_vendors'), where('reviewStatus', '==', 'approved'))
        );
        snap.forEach((docSnap) => {
          const item = docSnap.data() as TravelVendor;
          if (item && item.isActive !== false) {
            map.set(item.id || docSnap.id, {
              ...item,
              id: item.id || docSnap.id,
              highlights: Array.isArray(item.highlights) ? item.highlights : [],
              languages: Array.isArray(item.languages) ? item.languages : ['English'],
              galleryImages: Array.isArray(item.galleryImages) ? item.galleryImages : [],
            });
          }
        });
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    try {
      const res = await fetch(`${API_BASE}/travel-vendors`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const item of data) {
            if (item && item.id && item.reviewStatus === 'approved' && item.isActive !== false) {
              const existing = map.get(item.id);
              const useServer =
                !existing ||
                new Date(item.updatedAt || 0).getTime() >= new Date(existing.updatedAt || 0).getTime();
              if (useServer) {
                map.set(item.id, item);
              }
            }
          }
        }
      }
    } catch {
      // backend optional
    }

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime()
    );
  },

  async getAdminTravelVendors(): Promise<TravelVendor[]> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can view all travel vendor applications.');
    }
    const map = new Map<string, TravelVendor>();

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'travel_vendors'));
        snap.forEach((docSnap) => {
          const item = docSnap.data() as TravelVendor;
          map.set(item.id || docSnap.id, {
            ...item,
            id: item.id || docSnap.id,
            highlights: Array.isArray(item.highlights) ? item.highlights : [],
            languages: Array.isArray(item.languages) ? item.languages : ['English'],
            galleryImages: Array.isArray(item.galleryImages) ? item.galleryImages : [],
          });
        });
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    try {
      const res = await fetch(`${API_BASE}/travel-vendors?scope=admin`, {
        headers: { 'x-admin-role': 'admin' },
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const item of data) {
            if (item && item.id) {
              const existing = map.get(item.id);
              const useServer =
                !existing ||
                new Date(item.updatedAt || 0).getTime() >= new Date(existing.updatedAt || 0).getTime();
              if (useServer) {
                map.set(item.id, item);
              }
            }
          }
        }
      }
    } catch {
      // backend optional
    }

    return Array.from(map.values()).sort((a, b) => {
      const aRank = a.reviewStatus === 'pending_review' ? 0 : a.reviewStatus === 'approved' ? 1 : 2;
      const bRank = b.reviewStatus === 'pending_review' ? 0 : b.reviewStatus === 'approved' ? 1 : 2;
      if (aRank !== bRank) return aRank - bRank;
      return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
    });
  },

  async lookupTravelVendorByRef(vendorRef: string, phone: string): Promise<TravelVendor | null> {
    const cleanRef = String(vendorRef || '').trim().toUpperCase();
    const cleanPhoneDigits = (normalizeSriLankanPhone(phone) || phone).replace(/[^0-9]/g, '').slice(-9);
    if (!cleanRef || !cleanPhoneDigits) return null;

    try {
      const res = await fetch(
        `${API_BASE}/travel-vendors/lookup?ref=${encodeURIComponent(cleanRef)}&phone=${encodeURIComponent(phone)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // fallback to Firestore lookup
    }

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(
          query(collection(db, 'travel_vendors'), where('vendorRef', '==', cleanRef))
        );
        for (const docSnap of snap.docs) {
          const item = docSnap.data() as TravelVendor;
          const vLast9 = (normalizeSriLankanPhone(item.phone) || item.phone).replace(/[^0-9]/g, '').slice(-9);
          if (vLast9 && vLast9 === cleanPhoneDigits) {
            return { ...item, id: item.id || docSnap.id };
          }
        }
      } catch (err) {
        recordFirestoreError(err);
      }
    }

    return null;
  },

  async submitTravelVendorApplication(input: {
    businessName: string;
    contactPerson: string;
    phone: string;
    email?: string;
    websiteOrSocial?: string;
    sectorCategory: TravelPackageCategory;
    sectorSpecialty: TravelVendorSpecialty;
    districtsServed: string;
    sltdaLicense?: string;
    yearsExperience?: number;
    languages: string[];
    packageTitle: string;
    shortTitle?: string;
    description: string;
    highlights: string[];
    includes: string;
    defaultDays: number;
    basePriceLkr: number;
    dailyAddonLkr: number;
    defaultVehicle: TravelVehicleTier;
    image: string;
    galleryImages?: string[];
  }): Promise<TravelVendor> {
    const uploadIfDataUrl = async (img: string, idx: number): Promise<string> => {
      if (img && img.startsWith('data:image/')) {
        try {
          const uploaded = await this.uploadImage(img, `vendor-${Date.now()}-${idx}.jpg`);
          if (uploaded?.url) return uploaded.url;
        } catch {
          // keep original if upload fails
        }
      }
      return img;
    };

    const resolvedCover = await uploadIfDataUrl(input.image || 'heritageSigiriya', 0);
    const resolvedGallery: string[] = [];
    for (let i = 0; i < Math.min(6, (input.galleryImages || []).length); i++) {
      const u = await uploadIfDataUrl(input.galleryImages![i], i + 1);
      if (u && !u.startsWith('data:')) resolvedGallery.push(u);
    }

    const id = `tvn_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const vendorRef = `HUTA-TVN-${Math.floor(10000 + Math.random() * 90000)}`;
    const now = new Date().toISOString();
    const normalizedPhone = normalizeSriLankanPhone(input.phone) || String(input.phone || '').trim();

    const vendor: TravelVendor = {
      id,
      vendorRef,
      businessName: String(input.businessName || '').trim().slice(0, 160),
      contactPerson: String(input.contactPerson || '').trim().slice(0, 120),
      phone: normalizedPhone.slice(0, 50),
      email: input.email ? String(input.email).trim().slice(0, 150) : undefined,
      websiteOrSocial: input.websiteOrSocial ? String(input.websiteOrSocial).trim().slice(0, 260) : undefined,
      sectorCategory: input.sectorCategory || 'Tour Packages',
      sectorSpecialty: input.sectorSpecialty || 'Tour Operator & DMC',
      districtsServed: String(input.districtsServed || 'All Island').trim().slice(0, 160),
      sltdaLicense: input.sltdaLicense ? String(input.sltdaLicense).trim().slice(0, 80) : undefined,
      isVerifiedSltda: false,
      yearsExperience:
        input.yearsExperience !== undefined && !isNaN(Number(input.yearsExperience))
          ? Math.min(80, Math.max(0, Number(input.yearsExperience)))
          : undefined,
      languages: (Array.isArray(input.languages) && input.languages.length > 0 ? input.languages : ['English']).slice(0, 8),
      packageTitle: String(input.packageTitle || '').trim().slice(0, 200),
      shortTitle: String(input.shortTitle || input.packageTitle || '').trim().slice(0, 60),
      description: String(input.description || '').trim().slice(0, 3000),
      highlights: (Array.isArray(input.highlights) && input.highlights.length > 0 ? input.highlights : ['Direct Partner Service']).slice(0, 6),
      includes: String(input.includes || 'Dedicated Sri Lanka travel service').trim().slice(0, 600),
      defaultDays: Math.min(30, Math.max(1, Number(input.defaultDays) || 1)),
      basePriceLkr: Math.max(0, Number(input.basePriceLkr) || 0),
      dailyAddonLkr: Math.max(0, Number(input.dailyAddonLkr) || 0),
      defaultVehicle: input.defaultVehicle || 'Luxury KDH Van',
      image: resolvedCover.startsWith('data:') ? 'heritageSigiriya' : resolvedCover,
      galleryImages: resolvedGallery,
      reviewStatus: 'pending_review',
      updatedAfterReview: false,
      isActive: false,
      userId: api.getCurrentUser()?.id || 'guest',
      createdAt: now,
      updatedAt: now,
    };

    const clean = sanitizeForFirestore(vendor) as TravelVendor;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'travel_vendors', id), clean);
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.CREATE, `travel_vendors/${id}`);
        }
      }
    }

    let savedVendor: TravelVendor = clean;
    try {
      const res = await fetch(`${API_BASE}/travel-vendors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clean),
      });
      if (res.ok) {
        savedVendor = await res.json();
      }
    } catch {
      // backend optional
    }

    this.saveGuestTravelVendorRef(savedVendor);
    return savedVendor;
  },

  async updateTravelVendorAsVendor(
    vendor: TravelVendor,
    updates: Partial<TravelVendor>,
    verifyPhone?: string
  ): Promise<TravelVendor> {
    const uploadIfDataUrl = async (img: string, idx: number): Promise<string> => {
      if (img && img.startsWith('data:image/')) {
        try {
          const uploaded = await this.uploadImage(img, `vendor-upd-${Date.now()}-${idx}.jpg`);
          if (uploaded?.url) return uploaded.url;
        } catch {
          // keep original
        }
      }
      return img;
    };

    const nextImage = updates.image ? await uploadIfDataUrl(updates.image, 0) : vendor.image;
    const nextGallery = updates.galleryImages
      ? (
          await Promise.all(
            updates.galleryImages.slice(0, 6).map((g, i) => uploadIfDataUrl(g, i + 1))
          )
        ).filter((g) => Boolean(g) && !g.startsWith('data:'))
      : vendor.galleryImages;

    const now = new Date().toISOString();
    const shouldReReview = vendor.reviewStatus !== 'pending_review';
    const nextVendor: TravelVendor = {
      ...vendor,
      ...updates,
      id: vendor.id,
      vendorRef: vendor.vendorRef,
      createdAt: vendor.createdAt,
      image: nextImage.startsWith('data:') ? vendor.image : nextImage,
      galleryImages: nextGallery,
      phone: updates.phone
        ? (normalizeSriLankanPhone(updates.phone) || updates.phone).slice(0, 50)
        : vendor.phone,
      reviewStatus: shouldReReview ? 'pending_review' : vendor.reviewStatus,
      updatedAfterReview: shouldReReview ? true : vendor.updatedAfterReview,
      isActive: shouldReReview ? false : vendor.isActive,
      updatedAt: now,
    };

    const clean = sanitizeForFirestore(nextVendor) as TravelVendor;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'travel_vendors', vendor.id), clean, { merge: true });
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.UPDATE, `travel_vendors/${vendor.id}`);
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/travel-vendors/${vendor.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...clean,
          verifyPhone: verifyPhone || vendor.phone,
          userId: api.getCurrentUser()?.id || vendor.userId,
        }),
      });
      if (res.ok) {
        const saved = await res.json();
        this.saveGuestTravelVendorRef(saved);
        return saved;
      }
    } catch {
      // backend optional
    }

    this.saveGuestTravelVendorRef(clean);
    return clean;
  },

  async adminReviewUpdateTravelVendor(
    vendor: TravelVendor,
    updates: Partial<TravelVendor> & {
      reviewStatus?: TravelVendorReviewStatus;
      isVerifiedSltda?: boolean;
      isActive?: boolean;
      adminReviewNote?: string;
    },
    syncToPackages = true
  ): Promise<TravelVendor> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can review or publish travel vendors.');
    }
    const now = new Date().toISOString();
    const nextReviewStatus = updates.reviewStatus || vendor.reviewStatus;
    const nextIsActive =
      updates.isActive !== undefined
        ? updates.isActive
        : nextReviewStatus === 'approved'
        ? true
        : nextReviewStatus === 'rejected'
        ? false
        : vendor.isActive;
    const nextPkgId =
      nextReviewStatus === 'approved' && nextIsActive
        ? vendor.publishedPackageId || `pkg_vendor_${vendor.id}`
        : vendor.publishedPackageId;

    const updated: TravelVendor = {
      ...vendor,
      ...updates,
      id: vendor.id,
      vendorRef: vendor.vendorRef,
      createdAt: vendor.createdAt,
      reviewStatus: nextReviewStatus,
      isActive: nextIsActive,
      publishedPackageId: nextPkgId,
      reviewedAt: updates.reviewStatus ? now : vendor.reviewedAt,
      updatedAfterReview: updates.reviewStatus ? false : vendor.updatedAfterReview,
      updatedAt: now,
    };

    const clean = sanitizeForFirestore(updated) as TravelVendor;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'travel_vendors', vendor.id), clean, { merge: true });
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.UPDATE, `travel_vendors/${vendor.id}`);
        }
      }
    }

    let resultVendor = clean;
    try {
      const res = await fetch(`${API_BASE}/travel-vendors/${vendor.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-role': 'admin',
        },
        body: JSON.stringify({ ...clean, syncToPackages }),
      });
      if (res.ok) {
        resultVendor = await res.json();
      }
    } catch {
      // backend optional
    }

    // Mirror package sync to Firestore travel_config when running client-side admin save
    if (syncToPackages) {
      try {
        const cfg = await this.getTravelConfig();
        if (resultVendor.reviewStatus === 'approved' && resultVendor.isActive) {
          const destCity = (resultVendor.districtsServed || 'Sri Lanka').split(',')[0]?.trim() || 'Sri Lanka';
          const pkgEntry: TravelPackageConfig = {
            id: resultVendor.publishedPackageId || `pkg_vendor_${resultVendor.id}`,
            title: resultVendor.packageTitle,
            shortTitle: resultVendor.shortTitle || resultVendor.packageTitle.slice(0, 34),
            category: resultVendor.sectorCategory,
            destination: destCity,
            defaultDays: Math.max(1, resultVendor.defaultDays || 1),
            basePriceLkr: Math.max(0, resultVendor.basePriceLkr || 0),
            dailyAddonLkr: Math.max(0, resultVendor.dailyAddonLkr || 0),
            extraAdultPct: 16,
            childPct: 8,
            rating: 4.9,
            reviewCount: 1,
            defaultVehicle: resultVendor.defaultVehicle || 'Luxury KDH Van',
            image: resultVendor.image || 'heritageSigiriya',
            badge: resultVendor.isVerifiedSltda ? 'SLTDA Verified Partner' : 'Partner Provider',
            highlights: (resultVendor.highlights || []).slice(0, 4),
            includes: resultVendor.includes || resultVendor.description.slice(0, 220),
            isActive: true,
            vendorId: resultVendor.id,
            vendorName: resultVendor.businessName,
            sltdaVerified: resultVendor.isVerifiedSltda,
          };
          const exists = cfg.packages.some((p) => p.id === pkgEntry.id || p.vendorId === resultVendor.id);
          const nextPkgs = exists
            ? cfg.packages.map((p) => (p.id === pkgEntry.id || p.vendorId === resultVendor.id ? { ...p, ...pkgEntry } : p))
            : [pkgEntry, ...cfg.packages];
          await this.saveTravelConfig({ ...cfg, packages: nextPkgs.slice(0, 60) });
        } else if (resultVendor.publishedPackageId) {
          const hasPkg = cfg.packages.some(
            (p) => p.id === resultVendor.publishedPackageId || p.vendorId === resultVendor.id
          );
          if (hasPkg) {
            await this.saveTravelConfig({
              ...cfg,
              packages: cfg.packages.map((p) =>
                p.id === resultVendor.publishedPackageId || p.vendorId === resultVendor.id
                  ? { ...p, isActive: false }
                  : p
              ),
            });
          }
        }
      } catch {
        // non-fatal
      }
    }

    return resultVendor;
  },

  async adminDeleteTravelVendor(vendorId: string): Promise<void> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can delete travel vendors.');
    }
    if (!isFirestoreQuotaActive()) {
      try {
        await deleteDoc(doc(db, 'travel_vendors', vendorId));
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.DELETE, `travel_vendors/${vendorId}`);
        }
      }
    }

    try {
      await fetch(`${API_BASE}/admin/travel-vendors/${vendorId}`, {
        method: 'DELETE',
        headers: { 'x-admin-role': 'admin' },
      });
    } catch {
      // backend optional
    }

    try {
      const cfg = await this.getTravelConfig();
      const hasPkg = cfg.packages.some((p) => p.vendorId === vendorId || p.id === `pkg_vendor_${vendorId}`);
      if (hasPkg) {
        await this.saveTravelConfig({
          ...cfg,
          packages: cfg.packages.filter((p) => p.vendorId !== vendorId && p.id !== `pkg_vendor_${vendorId}`),
        });
      }
    } catch {
      // ignore
    }
  },

  // -------------------------------------------------------------
  // HUTA IN "Society" Community Help Hub (Medical, Education, Proof)
  // -------------------------------------------------------------

  getGuestSocietyIds(): string[] {
    try {
      const raw = localStorage.getItem('huta_guest_society_ids');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  addGuestSocietyId(id: string): void {
    try {
      const ids = this.getGuestSocietyIds();
      if (!ids.includes(id)) {
        ids.unshift(id);
        localStorage.setItem('huta_guest_society_ids', JSON.stringify(ids.slice(0, 60)));
      }
    } catch {
      // ignore
    }
  },

  subscribeToSocietyRequests(
    callback: (requests: SocietyHelpRequest[]) => void,
    onStatusChange?: (status: 'live' | 'reconnecting' | 'offline') => void
  ): () => void {
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;
    let eventSource: EventSource | null = null;
    let unsubFirestore: (() => void) | null = null;
    let sseConnected = false;
    let fsConnected = false;
    let disposed = false;

    const sseMap = new Map<string, SocietyHelpRequest>();
    const fsMap = new Map<string, SocietyHelpRequest>();
    const deletedIds = new Set<string>();

    const urgencyRank: Record<string, number> = { critical: 0, urgent: 1, ongoing: 2 };
    const statusRank: Record<string, number> = { open: 0, partially_helped: 1, fulfilled: 2 };
    const sortRequests = (list: SocietyHelpRequest[]) =>
      [...list].sort((a, b) => {
        const sDiff = (statusRank[a.status] ?? 3) - (statusRank[b.status] ?? 3);
        if (sDiff !== 0) return sDiff;
        const uDiff = (urgencyRank[a.urgency] ?? 3) - (urgencyRank[b.urgency] ?? 3);
        if (uDiff !== 0) return uDiff;
        return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
      });

    const normalizeItem = (raw: SocietyHelpRequest, fallbackId?: string): SocietyHelpRequest => {
      const images = Array.isArray(raw.images) ? raw.images.filter((i) => typeof i === 'string').slice(0, 6) : [];
      const proofs = Array.isArray(raw.proofs)
        ? raw.proofs.filter((p) => p && typeof p.imageUrl === 'string').slice(0, 6)
        : [];
      const offers = Array.isArray(raw.offers) ? raw.offers.slice(0, 200) : [];
      const computedReceived = offers.reduce((acc, o) => acc + Math.max(0, Number(o.amountLkr) || 0), 0);
      const rawReviewStatus = raw.reviewStatus;
      const reviewStatus: SocietyReviewStatus =
        rawReviewStatus === 'approved' ||
        rawReviewStatus === 'verified_proof' ||
        rawReviewStatus === 'rejected'
          ? rawReviewStatus
          : 'pending_review';
      return {
        ...raw,
        id: raw.id || fallbackId || '',
        reviewStatus,
        updatedAfterReview: Boolean(raw.updatedAfterReview),
        images,
        proofs,
        offers,
        offersCount: typeof raw.offersCount === 'number' ? raw.offersCount : offers.length,
        receivedAmountLkr:
          typeof raw.receivedAmountLkr === 'number'
            ? Math.max(raw.receivedAmountLkr, computedReceived)
            : computedReceived,
      };
    };

    const updateStatus = () => {
      if (disposed || !onStatusChange) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        onStatusChange('offline');
        return;
      }
      onStatusChange(sseConnected || fsConnected ? 'live' : 'reconnecting');
    };

    const emitMerged = () => {
      if (disposed) return;
      const merged = new Map<string, SocietyHelpRequest>();

      for (const [id, item] of sseMap.entries()) {
        if (!deletedIds.has(id)) {
          merged.set(id, item);
        }
      }

      for (const [id, fsItem] of fsMap.entries()) {
        if (deletedIds.has(id)) continue;
        const sseItem = merged.get(id);
        if (!sseItem) {
          merged.set(id, fsItem);
          continue;
        }
        const fsUpdated = new Date(fsItem.updatedAt || fsItem.createdAt || 0).getTime();
        const sseUpdated = new Date(sseItem.updatedAt || sseItem.createdAt || 0).getTime();
        if (
          fsUpdated > sseUpdated ||
          (fsUpdated === sseUpdated && (fsItem.offersCount || 0) > (sseItem.offersCount || 0))
        ) {
          merged.set(id, fsItem);
        }
      }

      callback(sortRequests(Array.from(merged.values())));
    };

    const fetchRest = async () => {
      try {
        const res = await fetch(`${API_BASE}/society-requests`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            sseMap.clear();
            for (const item of data) {
              if (item && item.id) {
                deletedIds.delete(item.id);
                sseMap.set(item.id, normalizeItem(item));
              }
            }
            emitMerged();
          }
        }
      } catch {
        // backend optional
      }
    };

    const startRestFallback = () => {
      if (fallbackTimer || disposed) return;
      fetchRest().catch(() => {});
      fallbackTimer = setInterval(() => {
        if (!sseConnected && !fsConnected) {
          fetchRest().catch(() => {});
        }
      }, 15000);
    };

    updateStatus();

    if (typeof window !== 'undefined' && typeof EventSource !== 'undefined') {
      try {
        eventSource = new EventSource(`${API_BASE}/society-requests/stream`);

        const handleSsePayload = (rawData: string) => {
          if (disposed) return;
          try {
            const payload = JSON.parse(rawData) as {
              type?: string;
              requestItem?: SocietyHelpRequest | null;
              deletedId?: string | null;
              requests?: SocietyHelpRequest[];
            };

            if (payload.deletedId) {
              deletedIds.add(payload.deletedId);
              sseMap.delete(payload.deletedId);
              fsMap.delete(payload.deletedId);
            }

            if (Array.isArray(payload.requests)) {
              sseMap.clear();
              for (const rawItem of payload.requests) {
                if (rawItem && rawItem.id) {
                  deletedIds.delete(rawItem.id);
                  sseMap.set(rawItem.id, normalizeItem(rawItem));
                }
              }
            } else if (payload.requestItem && payload.requestItem.id) {
              deletedIds.delete(payload.requestItem.id);
              sseMap.set(payload.requestItem.id, normalizeItem(payload.requestItem));
            }

            sseConnected = true;
            updateStatus();
            emitMerged();
          } catch {
            // ignore malformed frame
          }
        };

        eventSource.addEventListener('society', (ev) => {
          handleSsePayload((ev as MessageEvent).data);
        });
        eventSource.onmessage = (ev) => {
          handleSsePayload(ev.data);
        };
        eventSource.onopen = () => {
          sseConnected = true;
          updateStatus();
        };
        eventSource.onerror = () => {
          sseConnected = false;
          updateStatus();
        };
      } catch {
        startRestFallback();
      }
    } else {
      startRestFallback();
    }

    if (!isFirestoreQuotaActive()) {
      try {
        unsubFirestore = onSnapshot(
          collection(db, 'society_requests'),
          (snapshot) => {
            if (disposed) return;
            for (const change of snapshot.docChanges()) {
              if (change.type === 'removed') {
                deletedIds.add(change.doc.id);
                fsMap.delete(change.doc.id);
                sseMap.delete(change.doc.id);
              }
            }

            fsMap.clear();
            snapshot.forEach((docSnap) => {
              const normalized = normalizeItem(docSnap.data() as SocietyHelpRequest, docSnap.id);
              if (normalized.id) {
                deletedIds.delete(normalized.id);
                fsMap.set(normalized.id, normalized);
              }
            });

            fsConnected = true;
            updateStatus();
            emitMerged();
          },
          (err) => {
            handleFirestoreError(err, OperationType.LIST, 'society_requests');
            recordFirestoreError(err);
            fsConnected = false;
            updateStatus();
            if (!sseConnected) startRestFallback();
          }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'society_requests');
        recordFirestoreError(err);
        fsConnected = false;
        updateStatus();
        if (!sseConnected) startRestFallback();
      }
    }

    const handleOnline = () => {
      updateStatus();
      fetchRest().catch(() => {});
    };
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchRest().catch(() => {});
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', updateStatus);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      disposed = true;
      if (fallbackTimer) clearInterval(fallbackTimer);
      if (eventSource) {
        try {
          eventSource.close();
        } catch {
          // ignore
        }
      }
      if (unsubFirestore) {
        try {
          unsubFirestore();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', updateStatus);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  },

  async getSocietyRequests(): Promise<SocietyHelpRequest[]> {
    const map = new Map<string, SocietyHelpRequest>();

    if (!isFirestoreQuotaActive()) {
      try {
        const snap = await getDocs(collection(db, 'society_requests'));
        snap.forEach((docSnap) => {
          const raw = docSnap.data() as SocietyHelpRequest;
          const id = raw.id || docSnap.id;
          map.set(id, {
            ...raw,
            id,
            images: Array.isArray(raw.images) ? raw.images : [],
            proofs: Array.isArray(raw.proofs) ? raw.proofs : [],
            offers: Array.isArray(raw.offers) ? raw.offers : [],
            offersCount: typeof raw.offersCount === 'number' ? raw.offersCount : (Array.isArray(raw.offers) ? raw.offers.length : 0),
            receivedAmountLkr: typeof raw.receivedAmountLkr === 'number' ? raw.receivedAmountLkr : 0,
          });
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'society_requests');
        recordFirestoreError(err);
      }
    }

    try {
      const res = await fetch(`${API_BASE}/society-requests`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          for (const item of data) {
            if (item && item.id) {
              const existing = map.get(item.id);
              const existingTs = existing ? new Date(existing.updatedAt || existing.createdAt || 0).getTime() : 0;
              const incomingTs = new Date(item.updatedAt || item.createdAt || 0).getTime();
              if (!existing || incomingTs >= existingTs) {
                map.set(item.id, item);
              }
            }
          }
        }
      }
    } catch {
      // backend optional
    }

    const urgencyRank: Record<string, number> = { critical: 0, urgent: 1, ongoing: 2 };
    const statusRank: Record<string, number> = { open: 0, partially_helped: 1, fulfilled: 2 };
    return Array.from(map.values()).sort((a, b) => {
      const sDiff = (statusRank[a.status] ?? 3) - (statusRank[b.status] ?? 3);
      if (sDiff !== 0) return sDiff;
      const uDiff = (urgencyRank[a.urgency] ?? 3) - (urgencyRank[b.urgency] ?? 3);
      if (uDiff !== 0) return uDiff;
      return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
    });
  },

  async createSocietyRequest(input: {
    beneficiaryName: string;
    title: string;
    category: SocietyHelpCategory;
    district: string;
    location: string;
    urgency: SocietyHelpUrgency;
    neededAmountLkr?: number;
    neededItemsSummary?: string;
    story: string;
    contactPhone: string;
    whatsappPhone?: string;
    bankOrPayDetails?: string;
    images: string[];
    proofs: SocietyProofDocument[];
    proofVerifiedNote?: string;
    userId?: string;
  }): Promise<SocietyHelpRequest> {
    const id = `soc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const districtVal = String(input.district || 'Colombo').trim().slice(0, 100) || 'Colombo';
    const normalizedPhone = normalizeSriLankanPhone(input.contactPhone) || String(input.contactPhone).trim();
    const normalizedWa = input.whatsappPhone
      ? normalizeSriLankanPhone(input.whatsappPhone) || String(input.whatsappPhone).trim()
      : normalizedPhone;

    const rawItem: SocietyHelpRequest = {
      id,
      beneficiaryName: String(input.beneficiaryName || '').trim().slice(0, 120),
      title: String(input.title || '').trim().slice(0, 200),
      category: input.category || 'Medical Help',
      district: districtVal,
      location: String(input.location || districtVal).trim().slice(0, 160),
      urgency: input.urgency || 'urgent',
      status: 'open',
      reviewStatus: 'pending_review',
      updatedAfterReview: false,
      neededAmountLkr:
        input.neededAmountLkr && Number(input.neededAmountLkr) > 0
          ? Math.max(0, Number(input.neededAmountLkr))
          : undefined,
      receivedAmountLkr: 0,
      neededItemsSummary: input.neededItemsSummary
        ? String(input.neededItemsSummary).trim().slice(0, 500)
        : undefined,
      story: String(input.story || '').trim().slice(0, 5000),
      contactPhone: normalizedPhone.slice(0, 50),
      whatsappPhone: normalizedWa.slice(0, 50),
      bankOrPayDetails: input.bankOrPayDetails
        ? String(input.bankOrPayDetails).trim().slice(0, 1000)
        : undefined,
      images: (Array.isArray(input.images) ? input.images : []).slice(0, 6),
      proofs: (Array.isArray(input.proofs) ? input.proofs : []).slice(0, 6),
      proofVerifiedNote: input.proofVerifiedNote
        ? String(input.proofVerifiedNote).trim().slice(0, 500)
        : undefined,
      offersCount: 0,
      offers: [],
      userId: input.userId || api.getCurrentUser()?.id || 'guest',
      createdAt: now,
      updatedAt: now,
    };

    const clean = (await fitSocietyRequestWithinFirestoreBudget(
      rawItem,
      (imgData, name) => api.uploadImage(imgData, name)
    )) as SocietyHelpRequest;

    let firestoreSaved = false;
    let apiSaved = false;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'society_requests', id), clean);
        firestoreSaved = true;
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.CREATE, `society_requests/${id}`);
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/society-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clean),
      });
      if (res.ok) {
        apiSaved = true;
        const saved = await res.json();
        this.addGuestSocietyId(saved.id || clean.id);
        return saved;
      }
    } catch {
      // backend optional
    }

    if (!firestoreSaved && !apiSaved) {
      throw new Error('Could not submit Society help appeal right now. Please try again.');
    }

    this.addGuestSocietyId(clean.id);
    return clean;
  },

  async updateSocietyRequest(
    existingItem: SocietyHelpRequest,
    updates: {
      beneficiaryName?: string;
      title?: string;
      category?: SocietyHelpCategory;
      district?: string;
      location?: string;
      urgency?: SocietyHelpUrgency;
      status?: SocietyHelpStatus;
      neededAmountLkr?: number | null;
      neededItemsSummary?: string;
      story?: string;
      contactPhone?: string;
      whatsappPhone?: string;
      bankOrPayDetails?: string;
      images?: string[];
      proofs?: SocietyProofDocument[];
      proofVerifiedNote?: string;
    }
  ): Promise<SocietyHelpRequest> {
    const now = new Date().toISOString();
    const districtVal =
      updates.district !== undefined
        ? String(updates.district).trim().slice(0, 100) || existingItem.district
        : existingItem.district;
    const contactPhoneVal =
      updates.contactPhone !== undefined
        ? (normalizeSriLankanPhone(updates.contactPhone) || String(updates.contactPhone).trim()).slice(0, 50)
        : existingItem.contactPhone;

    const nextBeneficiaryName =
      updates.beneficiaryName !== undefined
        ? String(updates.beneficiaryName).trim().slice(0, 120) || existingItem.beneficiaryName
        : existingItem.beneficiaryName;
    const nextTitle =
      updates.title !== undefined
        ? String(updates.title).trim().slice(0, 200) || existingItem.title
        : existingItem.title;
    const nextCategory = updates.category || existingItem.category;
    const nextLocation =
      updates.location !== undefined
        ? String(updates.location).trim().slice(0, 160)
        : existingItem.location;
    const nextNeededAmountLkr =
      updates.neededAmountLkr === null
        ? undefined
        : updates.neededAmountLkr !== undefined
        ? Math.max(0, Number(updates.neededAmountLkr) || 0) || undefined
        : existingItem.neededAmountLkr;
    const nextNeededItemsSummary =
      updates.neededItemsSummary !== undefined
        ? String(updates.neededItemsSummary).trim().slice(0, 500) || undefined
        : existingItem.neededItemsSummary;
    const nextStory =
      updates.story !== undefined
        ? String(updates.story).trim().slice(0, 5000) || existingItem.story
        : existingItem.story;
    const nextWhatsappPhone =
      updates.whatsappPhone !== undefined
        ? (normalizeSriLankanPhone(updates.whatsappPhone) || String(updates.whatsappPhone).trim()).slice(0, 50) || undefined
        : existingItem.whatsappPhone;
    const nextBankOrPayDetails =
      updates.bankOrPayDetails !== undefined
        ? String(updates.bankOrPayDetails).trim().slice(0, 1000) || undefined
        : existingItem.bankOrPayDetails;
    const nextProofVerifiedNote =
      updates.proofVerifiedNote !== undefined
        ? String(updates.proofVerifiedNote).trim().slice(0, 500) || undefined
        : existingItem.proofVerifiedNote;
    const nextImages = updates.images ? updates.images.slice(0, 6) : existingItem.images;
    const nextProofs = updates.proofs ? updates.proofs.slice(0, 6) : existingItem.proofs;

    const isAdminCaller = api.isAdmin();
    const detailsOrProofsChanged =
      nextBeneficiaryName !== existingItem.beneficiaryName ||
      nextTitle !== existingItem.title ||
      nextCategory !== existingItem.category ||
      districtVal !== existingItem.district ||
      nextLocation !== existingItem.location ||
      nextNeededAmountLkr !== existingItem.neededAmountLkr ||
      nextNeededItemsSummary !== existingItem.neededItemsSummary ||
      nextStory !== existingItem.story ||
      contactPhoneVal !== existingItem.contactPhone ||
      nextWhatsappPhone !== existingItem.whatsappPhone ||
      nextBankOrPayDetails !== existingItem.bankOrPayDetails ||
      nextProofVerifiedNote !== existingItem.proofVerifiedNote ||
      JSON.stringify(nextImages) !== JSON.stringify(existingItem.images || []) ||
      JSON.stringify(nextProofs) !== JSON.stringify(existingItem.proofs || []);

    const wasPreviouslyReviewed =
      existingItem.reviewStatus === 'approved' ||
      existingItem.reviewStatus === 'verified_proof' ||
      existingItem.reviewStatus === 'rejected';

    const nextReviewStatus: SocietyReviewStatus =
      !isAdminCaller && detailsOrProofsChanged && wasPreviouslyReviewed
        ? 'pending_review'
        : existingItem.reviewStatus || 'pending_review';
    const nextUpdatedAfterReview =
      !isAdminCaller && detailsOrProofsChanged && wasPreviouslyReviewed
        ? true
        : Boolean(existingItem.updatedAfterReview);

    const mergedRaw: SocietyHelpRequest = {
      ...existingItem,
      beneficiaryName: nextBeneficiaryName,
      title: nextTitle,
      category: nextCategory,
      district: districtVal,
      location: nextLocation,
      urgency: updates.urgency || existingItem.urgency,
      status: updates.status || existingItem.status,
      reviewStatus: nextReviewStatus,
      updatedAfterReview: nextUpdatedAfterReview,
      neededAmountLkr: nextNeededAmountLkr,
      neededItemsSummary: nextNeededItemsSummary,
      story: nextStory,
      contactPhone: contactPhoneVal,
      whatsappPhone: nextWhatsappPhone,
      bankOrPayDetails: nextBankOrPayDetails,
      proofVerifiedNote: nextProofVerifiedNote,
      images: nextImages,
      proofs: nextProofs,
      updatedAt: now,
    };

    const clean = (await fitSocietyRequestWithinFirestoreBudget(
      mergedRaw,
      (imgData, name) => api.uploadImage(imgData, name)
    )) as SocietyHelpRequest;

    let firestoreSaved = false;
    let apiSaved = false;

    if (!isFirestoreQuotaActive()) {
      try {
        await setDoc(doc(db, 'society_requests', existingItem.id), clean);
        firestoreSaved = true;
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.UPDATE, `society_requests/${existingItem.id}`);
        }
      }
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isAdminCaller) {
        headers['x-admin-role'] = 'admin';
      }
      const res = await fetch(`${API_BASE}/society-requests/${existingItem.id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(clean),
      });
      if (res.ok) {
        apiSaved = true;
        const saved = await res.json();
        this.addGuestSocietyId(saved.id || clean.id);
        return saved;
      }
    } catch {
      // backend optional
    }

    if (!firestoreSaved && !apiSaved) {
      throw new Error('Could not update Society appeal right now. Please try again.');
    }

    this.addGuestSocietyId(clean.id);
    return clean;
  },

  async adminReviewSocietyRequest(
    existingItem: SocietyHelpRequest,
    reviewUpdates: {
      reviewStatus: SocietyReviewStatus;
      status?: SocietyHelpStatus;
      proofVerifiedNote?: string;
      adminReviewNote?: string;
    }
  ): Promise<SocietyHelpRequest> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only Administrators can review or moderate Society appeals.');
    }
    const now = new Date().toISOString();
    const updatedItem: SocietyHelpRequest = {
      ...existingItem,
      reviewStatus: reviewUpdates.reviewStatus,
      status: reviewUpdates.status || existingItem.status,
      proofVerifiedNote:
        reviewUpdates.proofVerifiedNote !== undefined
          ? String(reviewUpdates.proofVerifiedNote).trim().slice(0, 500) || undefined
          : existingItem.proofVerifiedNote,
      adminReviewNote:
        reviewUpdates.adminReviewNote !== undefined
          ? String(reviewUpdates.adminReviewNote).trim().slice(0, 1000) || undefined
          : existingItem.adminReviewNote,
      reviewedAt: now,
      updatedAfterReview: false,
      updatedAt: now,
    };

    const cleanFull = sanitizeForFirestore(updatedItem) as SocietyHelpRequest;

    if (!isFirestoreQuotaActive()) {
      try {
        await updateDoc(
          doc(db, 'society_requests', existingItem.id),
          sanitizeForFirestore({
            reviewStatus: updatedItem.reviewStatus,
            status: updatedItem.status,
            proofVerifiedNote: updatedItem.proofVerifiedNote ?? '',
            adminReviewNote: updatedItem.adminReviewNote ?? '',
            reviewedAt: now,
            updatedAfterReview: false,
            updatedAt: now,
          })
        );
      } catch (err) {
        if (!recordFirestoreError(err)) {
          try {
            await setDoc(doc(db, 'society_requests', existingItem.id), cleanFull, { merge: true });
          } catch (innerErr) {
            handleFirestoreError(innerErr, OperationType.UPDATE, `society_requests/${existingItem.id}`);
          }
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/admin/society-requests/${existingItem.id}/review`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-role': 'admin',
        },
        body: JSON.stringify(reviewUpdates),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // backend optional
    }

    return updatedItem;
  },

  async addSocietyHelpOffer(
    item: SocietyHelpRequest,
    offerInput: {
      helperName: string;
      helperPhone?: string;
      helperDistrict?: string;
      helpType: 'funds' | 'supplies' | 'service_volunteer';
      amountLkr?: number;
      itemsNote?: string;
      message?: string;
    }
  ): Promise<SocietyHelpRequest> {
    const newOffer: SocietyHelpOffer = {
      id: `help_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      helperName: String(offerInput.helperName || '').trim().slice(0, 100),
      helperPhone: offerInput.helperPhone
        ? (normalizeSriLankanPhone(offerInput.helperPhone) || String(offerInput.helperPhone).trim()).slice(0, 50)
        : undefined,
      helperDistrict: offerInput.helperDistrict
        ? String(offerInput.helperDistrict).trim().slice(0, 80)
        : undefined,
      helpType: offerInput.helpType || 'supplies',
      amountLkr: Math.max(0, Number(offerInput.amountLkr) || 0),
      itemsNote: offerInput.itemsNote ? String(offerInput.itemsNote).trim().slice(0, 240) : undefined,
      message: offerInput.message ? String(offerInput.message).trim().slice(0, 500) : undefined,
      createdAt: new Date().toISOString(),
    };

    const currentOffers = Array.isArray(item.offers) ? item.offers : [];
    const updatedOffers = [newOffer, ...currentOffers].slice(0, 200);
    const receivedAmountLkr = updatedOffers.reduce((acc, o) => acc + Math.max(0, Number(o.amountLkr) || 0), 0);
    const nextStatus: SocietyHelpStatus =
      item.status === 'fulfilled'
        ? 'fulfilled'
        : item.neededAmountLkr && receivedAmountLkr >= item.neededAmountLkr
        ? 'fulfilled'
        : updatedOffers.length > 0 && item.status === 'open'
        ? 'partially_helped'
        : item.status;

    const now = new Date().toISOString();
    const updatedItem: SocietyHelpRequest = {
      ...item,
      offers: updatedOffers,
      offersCount: updatedOffers.length,
      receivedAmountLkr,
      status: nextStatus,
      updatedAt: now,
    };

    const cleanFull = sanitizeForFirestore(updatedItem) as SocietyHelpRequest;

    if (!isFirestoreQuotaActive()) {
      try {
        await updateDoc(
          doc(db, 'society_requests', item.id),
          sanitizeForFirestore({
            offers: updatedOffers,
            offersCount: updatedOffers.length,
            receivedAmountLkr,
            status: nextStatus,
            updatedAt: now,
          })
        );
      } catch (err) {
        if (!recordFirestoreError(err)) {
          try {
            await setDoc(doc(db, 'society_requests', item.id), cleanFull, { merge: true });
          } catch (innerErr) {
            handleFirestoreError(innerErr, OperationType.UPDATE, `society_requests/${item.id}`);
          }
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/society-requests/${item.id}/offers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOffer),
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // backend optional
    }

    return updatedItem;
  },

  async deleteSocietyRequest(requestId: string): Promise<void> {
    if (!api.isAdmin()) {
      throw new Error('Restricted: Only HUTA Admin can permanently delete Society appeals.');
    }
    if (!isFirestoreQuotaActive()) {
      try {
        await deleteDoc(doc(db, 'society_requests', requestId));
      } catch (err) {
        if (!recordFirestoreError(err)) {
          handleFirestoreError(err, OperationType.DELETE, `society_requests/${requestId}`);
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE}/admin/society-requests/${requestId}`, {
        method: 'DELETE',
        headers: { 'x-admin-role': 'admin' },
      });
      if (!res.ok && res.status === 403) {
        throw new Error('Restricted: Only HUTA Admin can permanently delete Society appeals.');
      }
    } catch (err: any) {
      if (err?.message?.includes('Restricted:')) {
        throw err;
      }
      // backend optional
    }
  },

  async getSriLankaDailyRates(): Promise<SriLankaDailyRatesPayload> {
    const res = await fetch(`${API_BASE}/sl-rates`);
    if (!res.ok) {
      throw new Error('Could not load daily Sri Lanka rates');
    }
    return await res.json();
  },

  async getCommunityAlerts(type?: string, district?: string): Promise<CommunityAlert[]> {
    const params = new URLSearchParams();
    if (type && type !== 'all') params.set('type', type);
    if (district && district !== 'All Sri Lanka') params.set('district', district);
    const qs = params.toString();
    const res = await fetch(`${API_BASE}/community-alerts${qs ? `?${qs}` : ''}`);
    if (!res.ok) {
      throw new Error('Could not load community alerts');
    }
    return await res.json();
  },

  async createCommunityAlert(payload: {
    alertType: 'blood' | 'lost' | 'found';
    title: string;
    district: string;
    location: string;
    bloodGroup?: string;
    hospital?: string;
    unitsNeeded?: number;
    urgency: 'critical' | 'urgent' | 'normal';
    itemType?: string;
    rewardNote?: string;
    description: string;
    contactName: string;
    contactPhone: string;
    userId?: string;
  }): Promise<CommunityAlert> {
    const res = await fetch(`${API_BASE}/community-alerts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error || 'Could not publish alert');
    }
    return await res.json();
  },

  async respondToCommunityAlert(
    alertId: string,
    payload: { responderName: string; responderPhone: string; message: string }
  ): Promise<CommunityAlert> {
    const res = await fetch(`${API_BASE}/community-alerts/${encodeURIComponent(alertId)}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error || 'Could not submit response');
    }
    return await res.json();
  },

  async updateCommunityAlertStatus(
    alertId: string,
    status: 'active' | 'resolved'
  ): Promise<CommunityAlert> {
    const res = await fetch(`${API_BASE}/community-alerts/${encodeURIComponent(alertId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      throw new Error('Could not update alert status');
    }
    return await res.json();
  },

  async deleteCommunityAlert(alertId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/community-alerts/${encodeURIComponent(alertId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw new Error('Could not delete community alert');
    }
  },
};

export const apiService = api;



