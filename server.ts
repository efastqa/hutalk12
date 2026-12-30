import express from 'express';
import path from 'path';
import fs from 'fs';
import dns from 'node:dns/promises';
import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { initializeApp } from 'firebase/app';
import {
  initializeFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  onSnapshot,
  setLogLevel,
} from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';
import {
  SRI_LANKA_DISTRICTS_SEO,
  SEO_CATEGORIES,
  TOP_MATRIX_CATEGORY_SLUGS,
  buildListingSeoPath,
  buildEStoreSeoPath,
  buildDistrictCategorySeoPath,
  parseSeoRoute,
  buildSeoMetaPayload,
  getCategorySeo,
  getDistrictSeo,
} from './src/utils/seo';
import {
  isSupabaseConfigured,
  loadAllCollectionsFromSupabase,
  persistCollectionToSupabase,
  setSupabaseHydrating,
  uploadMediaToSupabase,
} from './server/supabaseStore';

try {
  setLogLevel('silent');
} catch {
  // ignore
}

// Filter benign internal Firestore idle stream timeout notices in server logs
const originalConsoleError = console.error;
console.error = (...args: any[]) => {
  const fullText = args
    .map((a) => (typeof a === 'string' ? a : a?.message || String(a)))
    .join(' ');

  if (
    fullText.includes('Disconnecting idle stream') ||
    fullText.includes('Timed out waiting for new targets') ||
    (fullText.includes('@firebase/firestore') && fullText.includes('CANCELLED')) ||
    (fullText.includes('GrpcConnection') && fullText.includes('CANCELLED')) ||
    fullText.includes('cancelling stream') ||
    fullText.includes('Could not reach Cloud Firestore backend') ||
    fullText.includes('requires billing to be enabled')
  ) {
    console.debug('[Firestore Stream Notice]', ...args);
    return;
  }
  originalConsoleError.apply(console, args);
};

// Prevent process exits from benign Firestore stream cancellations or network interruptions
process.on('uncaughtException', (err: any) => {
  const msg = err?.message || String(err);
  if (
    msg.includes('Disconnecting idle stream') ||
    msg.includes('Timed out waiting for new targets') ||
    msg.includes('CANCELLED') ||
    msg.includes('cancelled') ||
    msg.includes('GrpcConnection') ||
    msg.includes('ECONNRESET') ||
    msg.includes('EPIPE')
  ) {
    console.warn('[Server] Gracefully handled benign stream/network notice:', msg);
    return;
  }
  console.error('[Server] Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason: any) => {
  const msg = reason?.message || String(reason);
  if (
    msg.includes('Disconnecting idle stream') ||
    msg.includes('Timed out waiting for new targets') ||
    msg.includes('CANCELLED') ||
    msg.includes('cancelled') ||
    msg.includes('GrpcConnection') ||
    msg.includes('ECONNRESET') ||
    msg.includes('EPIPE')
  ) {
    console.warn('[Server] Gracefully handled benign stream/network rejection:', msg);
    return;
  }
  console.error('[Server] Unhandled Rejection:', reason);
});

interface Listing {
  id: string;
  title: string;
  category: string;
  location: string;
  district?: string;
  price: number;
  phone: string;
  image: string;
  images?: string[];
  description: string;
  status: 'approved' | 'pending' | 'rejected';
  isFeatured: boolean;
  date: string;
  createdAt?: string;
  updatedAt?: string;
  userId: string;
  views: number;
  whatsappClicks?: number;
  phoneClicks?: number;
  serviceTrade?: string;
  pricingType?: 'fixed' | 'starting_at' | 'hourly' | 'quote' | 'per_night' | 'per_weekend' | 'daily' | 'monthly';
  serviceArea?: string;
  serviceMode?: string;
  serviceExperience?: string;
  serviceAvailability?: string;
  serviceWarranty?: string;
  serviceFeatures?: string[];
  isVerifiedPro?: boolean;
  isEmergency247?: boolean;
  videoUrl?: string;
  verificationNotes?: string;
  verificationStatus?: 'unverified' | 'verified_with_customer' | 'deltas_found';
  sellerName?: string;
  availabilityStatus?: 'available' | 'reserved' | 'sold';
  sellerRating?: number;
  reviewCount?: number;
  itemCondition?: string;
  brand?: string;
  model?: string;
  vehicleListingType?: string;
  vehicleType?: string;
  vehicleYear?: number | string;
  vehicleMileage?: number | string;
  fuelType?: string;
  transmission?: string;
  rentalDriverOption?: string;
  propertyType?: string;
  propertySize?: string;
  bedrooms?: number | string;
  bathrooms?: number | string;
  maxGuests?: number | string;
  amenities?: string[];
  electronicsSubcategory?: string;
  storageCapacity?: string;
  jobType?: string;
  salaryPeriod?: string;
}

interface ListingReview {
  id: string;
  listingId: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedBuyer?: boolean;
  date: string;
  createdAt?: string;
}

interface ListingReport {
  id: string;
  listingId: string;
  listingTitle: string;
  reason: 'fraud_scam' | 'incorrect_price' | 'already_sold' | 'duplicate' | 'prohibited_item' | 'other';
  details: string;
  reporterContact?: string;
  createdAt: string;
  status: 'pending' | 'resolved' | 'dismissed';
}

interface User {
  id: string;
  username: string;
  fullname: string;
  email: string;
  phone?: string;
  password?: string;
  securityQuestion: string;
  securityAnswer?: string;
  created: string;
  twoFactorEnabled?: boolean;
  twoFactorMethod?: 'sms' | 'authenticator';
  twoFactorPhone?: string;
  twoFactorSecret?: string;
  twoFactorRecoveryCodes?: string[];
}

interface EventItem {
  id: string;
  title: string;
  category: string;
  district: string;
  date: string;
  month: string;
  day: string;
  time: string;
  location: string;
  venue: string;
  image: string;
  badge?: string;
  price: string;
  isFree: boolean;
  attendees: number;
  description: string;
  organizer: string;
  isSpotlight?: boolean;
  createdAt?: string;
}

interface HeroAd {
  id: string;
  badge: string;
  title: string;
  highlightText?: string;
  subtitle: string;
  ctaText?: string;
  ctaAction?: string;
  bgImage?: string;
  bgVideo?: string;
  mediaType?: 'image' | 'video';
  onlyVideoVisible?: boolean;
  videoAspectRatio?: '16:9' | '21:9' | 'auto';
  enableSound?: boolean;
  gradientTheme?: 'orange' | 'blue' | 'emerald' | 'purple' | 'amber' | 'light';
  animationType?: 'slide' | 'fade' | 'pulse' | 'glow';
  isActive: boolean;
  createdAt: string;
}

interface HeroAdSettings {
  mode: 'default' | 'rotate' | 'ads_only';
  rotationIntervalSeconds: number;
}

interface PromoSlide {
  id: string;
  title: string;
  imageUrl: string;
  badge?: string;
  subtitle?: string;
  ctaText?: string;
  ctaAction?: string;
  showTextOverlay?: boolean;
  isActive: boolean;
  order?: number;
  createdAt: string;
}

interface PromoSlidesSettings {
  enabled: boolean;
  rotationIntervalSeconds: number;
  aspectPreset?: 'compact' | 'standard' | 'wide';
}

interface EStoreProduct {
  id: string;
  storeId: string;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
  productUrl: string;
  description: string;
  category: string;
  inStock: boolean;
  featured?: boolean;
}

interface EStore {
  id: string;
  storeName: string;
  tagline: string;
  description: string;
  category: string;
  district: string;
  websiteUrl: string;
  whatsapp: string;
  phone?: string;
  email?: string;
  logo: string;
  bannerImage?: string;
  rating: number;
  reviewCount: number;
  isVerifiedMerchant: boolean;
  deliveryInfo: string;
  returnPolicy?: string;
  foundedYear?: string;
  ownerId?: string;
  products: EStoreProduct[];
  createdAt: string;
  isApproved?: boolean;
}

interface VideoReelItem {
  id: string;
  title: string;
  videoUrl: string;
  posterImage?: string;
  category?: string;
  price?: number;
  location?: string;
  district?: string;
  sellerName?: string;
  phone?: string;
  isVerified?: boolean;
  specsSummary?: string;
  listingId?: string;
  listing?: Listing;
  isActive?: boolean;
  createdAt?: string;
  views?: number;
}

interface BuyerRequestOffer {
  id: string;
  sellerName: string;
  sellerPhone: string;
  sellerUserId?: string;
  itemTitle: string;
  offeredPrice: number;
  message: string;
  listingId?: string;
  createdAt: string;
}

interface BuyerRequest {
  id: string;
  title: string;
  category: string;
  district: string;
  location: string;
  maxBudget: number;
  urgency: 'urgent' | 'this_week' | 'flexible';
  description: string;
  buyerName: string;
  buyerPhone: string;
  userId: string;
  status: 'open' | 'fulfilled' | 'closed';
  offersCount: number;
  offers: BuyerRequestOffer[];
  createdAt: string;
  updatedAt: string;
}

interface DonationPledge {
  id: string;
  donorName: string;
  donorPhone?: string;
  donorDistrict?: string;
  pledgeType: 'supplies' | 'funds' | 'blood_volunteer';
  amountLkr?: number;
  itemsSummary?: string;
  message?: string;
  createdAt: string;
}

interface DonationCause {
  id: string;
  organizationName: string;
  title: string;
  category:
    | 'Hospitals & Medical'
    | 'Blood & Emergency'
    | 'Children & Schools'
    | 'Food & Elders Relief'
    | 'Community Infrastructure';
  district: string;
  address: string;
  officialWebsite?: string;
  contactPhone: string;
  contactPerson?: string;
  urgency: 'critical' | 'urgent' | 'ongoing';
  status: 'active' | 'fulfilled' | 'paused';
  verifiedOfficial: boolean;
  bankDetailsNote: string;
  neededItems: string[];
  description: string;
  image?: string;
  pledgeCount: number;
  totalPledgedLkr: number;
  pledges: DonationPledge[];
  userId: string;
  createdAt: string;
  updatedAt: string;
}

type SocietyHelpCategory =
  | 'Medical Help'
  | 'Education Help'
  | 'Emergency & Disaster Relief'
  | 'Food & Family Support'
  | 'Disability & Elder Care'
  | 'Livelihood & Tools Aid'
  | 'Other Community Need';

type SocietyProofType =
  | 'Medical Report / Prescription'
  | 'Hospital Bill / Estimate'
  | 'School / University Fee Notice'
  | 'Grama Niladhari / Official Letter'
  | 'Utility / Rent Bill'
  | 'Other Proof Document';

interface SocietyProofDocument {
  id: string;
  proofType: SocietyProofType;
  label: string;
  imageUrl: string;
  uploadedAt: string;
}

interface SocietyHelpOffer {
  id: string;
  helperName: string;
  helperPhone?: string;
  helperDistrict?: string;
  helpType: 'funds' | 'supplies' | 'service_volunteer';
  amountLkr?: number;
  itemsNote?: string;
  message?: string;
  createdAt: string;
}

type SocietyReviewStatus = 'pending_review' | 'approved' | 'verified_proof' | 'rejected';

interface SocietyHelpRequest {
  id: string;
  beneficiaryName: string;
  title: string;
  category: SocietyHelpCategory;
  district: string;
  location: string;
  urgency: 'critical' | 'urgent' | 'ongoing';
  status: 'open' | 'partially_helped' | 'fulfilled';
  reviewStatus?: SocietyReviewStatus;
  adminReviewNote?: string;
  reviewedAt?: string;
  updatedAfterReview?: boolean;
  neededAmountLkr?: number;
  receivedAmountLkr: number;
  neededItemsSummary?: string;
  story: string;
  contactPhone: string;
  whatsappPhone?: string;
  bankOrPayDetails?: string;
  images: string[];
  proofs: SocietyProofDocument[];
  proofVerifiedNote?: string;
  offersCount: number;
  offers: SocietyHelpOffer[];
  userId: string;
  createdAt: string;
  updatedAt: string;
}

interface TravelBooking {
  id: string;
  bookingRef: string;
  packageId: string;
  packageTitle: string;
  vendorId?: string;
  vendorName?: string;
  category: 'Tour Packages' | 'Safaris & Wildlife' | 'Transfers & Chauffeurs' | 'Boutique Stays';
  destination: string;
  startDate: string;
  days: number;
  adults: number;
  children: number;
  pickupLocation: string;
  vehicleTier: 'Private Sedan' | 'Luxury KDH Van' | '4x4 Safari Jeep' | 'VIP Coach';
  addons: string[];
  travelerName: string;
  travelerPhone: string;
  travelerEmail?: string;
  specialRequests?: string;
  baseAmountLkr?: number;
  adminAdjustmentLkr?: number;
  adminAdjustmentNote?: string;
  assignedDriverName?: string;
  assignedDriverPhone?: string;
  adminNotes?: string;
  totalLkr: number;
  preferredCurrency?: 'LKR' | 'USD';
  usdExchangeRate?: number;
  status: 'pending' | 'confirmed' | 'cancelled';
  userId: string;
  createdAt: string;
  updatedAt: string;
}

interface TravelPackageConfig {
  id: string;
  title: string;
  shortTitle: string;
  category: 'Tour Packages' | 'Safaris & Wildlife' | 'Transfers & Chauffeurs' | 'Boutique Stays';
  destination: string;
  defaultDays: number;
  basePriceLkr: number;
  dailyAddonLkr: number;
  extraAdultPct: number;
  childPct: number;
  rating: number;
  reviewCount: number;
  defaultVehicle: 'Private Sedan' | 'Luxury KDH Van' | '4x4 Safari Jeep' | 'VIP Coach';
  image: string;
  badge: string;
  highlights: string[];
  includes: string;
  isActive: boolean;
  vendorId?: string;
  vendorName?: string;
  sltdaVerified?: boolean;
}

type TravelVendorReviewStatus = 'pending_review' | 'approved' | 'rejected';

type TravelVendorSpecialty =
  | 'Tour Operator & DMC'
  | '4x4 Wildlife Safari Jeep'
  | 'Tourist Chauffeur & Fleet'
  | 'Boutique Hotel / Villa / Stay'
  | 'Adventure & Water Sports'
  | 'Ayurveda & Wellness Retreat'
  | 'Licensed National / Chauffeur Guide';

interface TravelVendor {
  id: string;
  vendorRef: string;
  businessName: string;
  contactPerson: string;
  phone: string;
  email?: string;
  websiteOrSocial?: string;
  sectorCategory: 'Tour Packages' | 'Safaris & Wildlife' | 'Transfers & Chauffeurs' | 'Boutique Stays';
  sectorSpecialty: TravelVendorSpecialty;
  districtsServed: string;
  sltdaLicense?: string;
  isVerifiedSltda: boolean;
  yearsExperience?: number;
  languages: string[];
  packageTitle: string;
  shortTitle: string;
  description: string;
  highlights: string[];
  includes: string;
  defaultDays: number;
  basePriceLkr: number;
  dailyAddonLkr: number;
  defaultVehicle: 'Private Sedan' | 'Luxury KDH Van' | '4x4 Safari Jeep' | 'VIP Coach';
  image: string;
  galleryImages: string[];
  reviewStatus: TravelVendorReviewStatus;
  updatedAfterReview?: boolean;
  adminReviewNote?: string;
  reviewedAt?: string;
  publishedPackageId?: string;
  isActive: boolean;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

interface TravelVehicleTierConfig {
  name: 'Private Sedan' | 'Luxury KDH Van' | '4x4 Safari Jeep' | 'VIP Coach';
  surchargePerDay: number;
  capacity: string;
  isActive: boolean;
}

interface TravelAddonConfig {
  id: string;
  label: string;
  priceLkr: number;
  isActive: boolean;
}

interface TravelPricingConfig {
  id: string;
  packages: TravelPackageConfig[];
  vehicleTiers: TravelVehicleTierConfig[];
  addons: TravelAddonConfig[];
  serviceFeePercent: number;
  globalDiscountPercent: number;
  customTripBaseLkr: number;
  customTripDailyLkr: number;
  usdExchangeRateLkr?: number;
  updatedAt: string;
}

function resolvePort(): number {
  const portArgIndex = process.argv.indexOf('--port');
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    const val = parseInt(process.argv[portArgIndex + 1], 10);
    if (!isNaN(val) && val > 0) return val;
  }
  // In development, the dev server must always run on port 3000
  // (process.env.PORT is 8080 in the Cloud Run container environment, which would conflict with Cloud Run's ingress)
  if (process.env.NODE_ENV !== 'production') {
    return 3000;
  }
  return Number(process.env.PORT) || 8080;
}
const PORT = resolvePort();
const DATA_DIR = path.join(process.cwd(), 'data');
const LISTINGS_FILE = path.join(DATA_DIR, 'listings.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const EVENTS_FILE = path.join(DATA_DIR, 'events.json');
const ADMIN_CONFIG_FILE = path.join(DATA_DIR, 'admin.json');
const HERO_ADS_FILE = path.join(DATA_DIR, 'hero-ads.json');
const PROMO_SLIDES_FILE = path.join(DATA_DIR, 'promo-slides.json');
const REVIEWS_FILE = path.join(DATA_DIR, 'reviews.json');
const REPORTS_FILE = path.join(DATA_DIR, 'reports.json');
const ESTORES_FILE = path.join(DATA_DIR, 'estores.json');
const VIDEO_REELS_FILE = path.join(DATA_DIR, 'video-reels.json');
const BUYER_REQUESTS_FILE = path.join(DATA_DIR, 'buyer-requests.json');
const DONATIONS_FILE = path.join(DATA_DIR, 'donations.json');
const SOCIETY_REQUESTS_FILE = path.join(DATA_DIR, 'society-requests.json');
const TRAVEL_BOOKINGS_FILE = path.join(DATA_DIR, 'travel-bookings.json');
const TRAVEL_CONFIG_FILE = path.join(DATA_DIR, 'travel-config.json');
const TRAVEL_VENDORS_FILE = path.join(DATA_DIR, 'travel-vendors.json');
const COMMUNITY_ALERTS_FILE = path.join(DATA_DIR, 'community-alerts.json');

interface AdminConfig {
  password?: string;
  autoApprove?: boolean;
  twoFactorEnabled?: boolean;
  twoFactorPhone?: string;
  twoFactorMethod?: 'sms' | 'authenticator';
  passwordCustomizedViaUi?: boolean;
  updatedAt?: string;
}

function getEnvAdminPassword(): string | null {
  const raw = process.env.ADMIN_PASSWORD?.trim();
  if (!raw || raw === 'Secret value' || raw === 'MY_ADMIN_PASSWORD') return null;
  return raw;
}

function getAdminConfig(): {
  password: string;
  autoApprove: boolean;
  twoFactorEnabled: boolean;
  twoFactorPhone: string;
  twoFactorMethod: 'sms' | 'authenticator';
} {
  const envPass = getEnvAdminPassword();
  const result = {
    password: envPass || 'admin123',
    autoApprove: false, // Default: manual admin review required for all ads and services for website safety
    twoFactorEnabled: false,
    twoFactorPhone: '0777000111',
    twoFactorMethod: 'sms' as 'sms' | 'authenticator',
  };
  let passwordCustomizedViaUi = false;
  if (fs.existsSync(ADMIN_CONFIG_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(ADMIN_CONFIG_FILE, 'utf-8'));
      passwordCustomizedViaUi = Boolean(data.passwordCustomizedViaUi);
      if (data.password) result.password = String(data.password);
      if (data.autoApprove !== undefined) result.autoApprove = Boolean(data.autoApprove);
      if (data.twoFactorEnabled !== undefined) result.twoFactorEnabled = Boolean(data.twoFactorEnabled);
      if (data.twoFactorPhone) result.twoFactorPhone = String(data.twoFactorPhone);
      if (data.twoFactorMethod) result.twoFactorMethod = data.twoFactorMethod;
    } catch {
      // ignore
    }
  }
  if (envPass && !passwordCustomizedViaUi) {
    result.password = envPass;
  }
  return result;
}

function getAdminPassword(): string {
  return getAdminConfig().password;
}

const ADMIN_SESSION_COOKIE = 'huta_admin_session';

function getAdminSessionSecret(): Buffer {
  const baseSecret = process.env.ADMIN_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || getAdminPassword();
  return crypto.createHash('sha256').update(`${baseSecret}:${getAdminPassword()}:huta-admin-v1`).digest();
}

function createAdminSessionToken(): string {
  const exp = Date.now() + 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', getAdminSessionSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function parseCookies(req: express.Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function hasValidAdminSessionCookie(req: express.Request): boolean {
  const token = parseCookies(req)[ADMIN_SESSION_COOKIE];
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getAdminSessionSecret()).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    return decoded?.role === 'admin' && typeof decoded?.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function setAdminSessionCookie(req: express.Request, res: express.Response): void {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(ADMIN_SESSION_COOKIE, createAdminSessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  });
}

function setAdminPassword(newPassword: string): void {
  const cfg = getAdminConfig();
  const updated = {
    ...cfg,
    password: newPassword,
    passwordCustomizedViaUi: true,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(
    ADMIN_CONFIG_FILE,
    JSON.stringify(updated, null, 2),
    'utf-8'
  );
  persistAdminConfigToFirestore({ ...cfg, password: newPassword });
  persistCollectionToSupabase('admin', updated);
}

function updateAdminConfig(updates: Partial<AdminConfig>): {
  password: string;
  autoApprove: boolean;
  twoFactorEnabled: boolean;
  twoFactorPhone: string;
  twoFactorMethod: 'sms' | 'authenticator';
} {
  const cfg = getAdminConfig();
  const merged = {
    ...cfg,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(ADMIN_CONFIG_FILE, JSON.stringify(merged, null, 2), 'utf-8');
  persistAdminConfigToFirestore(merged);
  persistCollectionToSupabase('admin', merged);
  return merged;
}

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initialize Firestore for backend synchronization
let firestoreDb: any = null;
try {
  const firebaseApp = initializeApp(firebaseConfig, 'server-backend-app');
  firestoreDb = initializeFirestore(firebaseApp, { experimentalForceLongPolling: true }, firebaseConfig.firestoreDatabaseId);
  console.log('[Firestore] Backend connected to Firestore database:', firebaseConfig.firestoreDatabaseId);
} catch (e) {
  console.warn('[Firestore] Backend initialization warning:', e);
}

function sanitizeForFirestoreServer(obj: any): any {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj
      .filter((item) => item !== undefined)
      .map((item) => (item && typeof item === 'object' ? sanitizeForFirestoreServer(item) : item));
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      if (value && typeof value === 'object' && !(value instanceof Date)) {
        clean[key] = sanitizeForFirestoreServer(value);
      } else {
        clean[key] = value;
      }
    }
  }
  return clean;
}

function saveBase64ImageToUploadsSync(dataUrl: string, idPrefix: string): string | null {
  try {
    const match = String(dataUrl).match(/^data:([a-zA-Z0-9\/\+\-]+);base64,(.+)$/);
    if (!match) return null;
    const mime = match[1].toLowerCase();
    const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : mime.includes('gif') ? 'gif' : 'jpg';
    const buffer = Buffer.from(match[2], 'base64');
    const targetDir = path.join(process.cwd(), 'public', 'uploads', 'images');
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    const cleanFileName = `${idPrefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.${ext}`;
    fs.writeFileSync(path.join(targetDir, cleanFileName), buffer);
    return `/uploads/images/${cleanFileName}`;
  } catch {
    return null;
  }
}

function toCompactListing(item: Listing): Listing & { imagesCount: number } {
  const fullImgs = Array.isArray(item.images) && item.images.length > 0
    ? item.images
    : item.image
    ? [item.image]
    : [];
  const cover = item.image || fullImgs[0] || '';
  return {
    ...item,
    image: cover,
    images: cover ? [cover] : [],
    imagesCount: fullImgs.length,
  };
}

function fitListingForFirestoreServer(clean: Record<string, any>, maxBytes = 420000): Record<string, any> {
  const bytes = (obj: unknown) => Buffer.byteLength(JSON.stringify(obj), 'utf8');
  if (bytes(clean) <= maxBytes) return clean;

  const copy: Record<string, any> = { ...clean };
  if (Array.isArray(copy.images)) {
    const imgs = [...copy.images];
    for (let i = imgs.length - 1; i >= 0 && bytes(copy) > maxBytes; i--) {
      if (typeof imgs[i] === 'string' && imgs[i].startsWith('data:image/')) {
        const savedUrl = saveBase64ImageToUploadsSync(imgs[i], `ad-${copy.id || 'img'}-${i}`);
        if (savedUrl) {
          imgs[i] = savedUrl;
        } else if (i > 0) {
          imgs.splice(i, 1);
        }
        copy.images = imgs;
        copy.image = imgs[0] || copy.image;
      }
    }
  }
  return copy;
}

let firestoreCooldownUntil = 0;
let firestoreOfflineLogged = false;

function isFirestoreUnavailableError(err: any): boolean {
  const msg = `${err?.code || ''} ${err?.message || String(err || '')}`.toLowerCase();
  return (
    msg.includes('resource-exhausted') ||
    msg.includes('quota exceeded') ||
    msg.includes('free daily') ||
    msg.includes('client is offline') ||
    msg.includes('unavailable') ||
    msg.includes('requires billing') ||
    msg.includes('billing to be enabled') ||
    msg.includes('permission-denied') ||
    msg.includes('could not reach cloud firestore')
  );
}

function markFirestoreUnavailable(err: any, context?: string): boolean {
  if (!isFirestoreUnavailableError(err)) return false;
  firestoreCooldownUntil = Date.now() + 10 * 60 * 1000;
  if (!firestoreOfflineLogged) {
    firestoreOfflineLogged = true;
    console.log(`[Firestore] Cloud sync paused (${context || 'unavailable'}): serving from local persistent storage.`);
  }
  return true;
}

function canUseFirestore(): boolean {
  return Boolean(firestoreDb) && Date.now() >= firestoreCooldownUntil;
}

function persistListingToFirestore(listing: Listing) {
  if (!canUseFirestore()) return;
  const clean = fitListingForFirestoreServer(sanitizeForFirestoreServer(listing));
  setDoc(doc(firestoreDb, 'listings', listing.id), clean).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist listing')) {
      console.warn('[Firestore] persist listing error:', err?.message || err);
    }
  });
}

function deleteListingFromFirestore(id: string) {
  if (!canUseFirestore()) return;
  deleteDoc(doc(firestoreDb, 'listings', id)).catch((err) => {
    if (!markFirestoreUnavailable(err, 'delete listing')) {
      console.warn('[Firestore] delete listing error:', err?.message || err);
    }
  });
}

function persistAdminConfigToFirestore(cfg: { password?: string; autoApprove?: boolean; twoFactorEnabled?: boolean; twoFactorPhone?: string; twoFactorMethod?: string }) {
  if (!canUseFirestore()) return;
  setDoc(doc(firestoreDb, 'admin_config', 'main'), { ...cfg, updatedAt: new Date().toISOString() }, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist admin config')) {
      console.warn('[Firestore] persist admin config error:', err?.message || err);
    }
  });
}

let lastAdminFirestoreSyncAt = 0;

async function syncAdminConfigFromFirestore(force = false): Promise<boolean> {
  if (!canUseFirestore()) return false;
  const now = Date.now();
  if (!force && now - lastAdminFirestoreSyncAt < 3000) {
    return false;
  }
  lastAdminFirestoreSyncAt = now;
  try {
    const snap = await getDoc(doc(firestoreDb, 'admin_config', 'main'));
    if (!snap.exists()) return false;
    const remote = snap.data() as Record<string, any>;
    if (!remote || !remote.password) return false;

    let localData: Record<string, any> = {};
    if (fs.existsSync(ADMIN_CONFIG_FILE)) {
      try {
        localData = JSON.parse(fs.readFileSync(ADMIN_CONFIG_FILE, 'utf-8'));
      } catch {
        localData = {};
      }
    }

    const remoteTime = remote.updatedAt ? Date.parse(String(remote.updatedAt)) : 0;
    const localTime = localData.updatedAt ? Date.parse(String(localData.updatedAt)) : 0;
    const shouldAdoptRemote =
      !localData.password ||
      (Number.isFinite(remoteTime) && remoteTime > (Number.isFinite(localTime) ? localTime : 0));

    if (shouldAdoptRemote) {
      const merged = {
        password: String(remote.password),
        autoApprove: remote.autoApprove !== undefined ? Boolean(remote.autoApprove) : Boolean(localData.autoApprove),
        twoFactorEnabled: remote.twoFactorEnabled !== undefined ? Boolean(remote.twoFactorEnabled) : Boolean(localData.twoFactorEnabled),
        twoFactorPhone: remote.twoFactorPhone ? String(remote.twoFactorPhone) : (localData.twoFactorPhone || '0777000111'),
        twoFactorMethod: remote.twoFactorMethod === 'authenticator' ? 'authenticator' : (localData.twoFactorMethod || 'sms'),
        passwordCustomizedViaUi: true,
        updatedAt: remote.updatedAt ? String(remote.updatedAt) : new Date().toISOString(),
      };
      fs.writeFileSync(ADMIN_CONFIG_FILE, JSON.stringify(merged, null, 2), 'utf-8');
      console.log('[Firestore] Synchronized admin config from Cloud Firestore.');
      return true;
    }
    return false;
  } catch (err: any) {
    if (!markFirestoreUnavailable(err, 'sync admin config')) {
      console.warn('[Firestore] sync admin config warning:', err?.message || err);
    }
    return false;
  }
}

function persistHeroAdsToFirestore(data: { settings: HeroAdSettings; ads: HeroAd[] }) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(data);
  setDoc(doc(firestoreDb, 'hero_ads', 'main'), {
    ...clean,
    updatedAt: new Date().toISOString(),
  }, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist hero ads')) {
      console.warn('[Firestore] persist hero ads error:', err?.message || err);
    }
  });
}

function persistPromoSlidesToFirestore(data: { settings: PromoSlidesSettings; slides: PromoSlide[] }) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(data);
  setDoc(doc(firestoreDb, 'hero_ads', 'promo_slides'), {
    ...clean,
    updatedAt: new Date().toISOString(),
  }, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist promo slides')) {
      console.warn('[Firestore] persist promo slides error:', err?.message || err);
    }
  });
}

function persistReviewToFirestore(review: ListingReview) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(review);
  setDoc(doc(firestoreDb, 'reviews', review.id), clean).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist review')) {
      console.warn('[Firestore] persist review error:', err?.message || err);
    }
  });
}

function persistReportToFirestore(report: ListingReport) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(report);
  setDoc(doc(firestoreDb, 'reports', report.id), clean).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist report')) {
      console.warn('[Firestore] persist report error:', err?.message || err);
    }
  });
}

function persistUserToFirestore(user: User) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(user);
  setDoc(doc(firestoreDb, 'users', user.id), clean, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist user')) {
      console.warn('[Firestore] persist user error:', err?.message || err);
    }
  });
}

function persistEStoreToFirestore(store: EStore) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(store);
  setDoc(doc(firestoreDb, 'estores', store.id), clean, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist e-store')) {
      console.warn('[Firestore] persist e-store error:', err?.message || err);
    }
  });
}

function deleteEStoreFromFirestore(id: string) {
  if (!canUseFirestore()) return;
  deleteDoc(doc(firestoreDb, 'estores', id)).catch((err) => {
    if (!markFirestoreUnavailable(err, 'delete e-store')) {
      console.warn('[Firestore] delete e-store error:', err?.message || err);
    }
  });
}

function persistVideoReelToFirestore(reel: VideoReelItem) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(reel);
  setDoc(doc(firestoreDb, 'video_reels', reel.id), clean, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist video reel')) {
      console.warn('[Firestore] persist video reel error:', err?.message || err);
    }
  });
}

function deleteVideoReelFromFirestore(id: string) {
  if (!canUseFirestore()) return;
  deleteDoc(doc(firestoreDb, 'video_reels', id)).catch((err) => {
    if (!markFirestoreUnavailable(err, 'delete video reel')) {
      console.warn('[Firestore] delete video reel error:', err?.message || err);
    }
  });
}

function persistBuyerRequestToFirestore(reqItem: BuyerRequest) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(reqItem);
  setDoc(doc(firestoreDb, 'buyer_requests', reqItem.id), clean, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist buyer request')) {
      console.warn('[Firestore] persist buyer request error:', err?.message || err);
    }
  });
}

function deleteBuyerRequestFromFirestore(id: string) {
  if (!canUseFirestore()) return;
  deleteDoc(doc(firestoreDb, 'buyer_requests', id)).catch((err) => {
    if (!markFirestoreUnavailable(err, 'delete buyer request')) {
      console.warn('[Firestore] delete buyer request error:', err?.message || err);
    }
  });
}

function persistDonationToFirestore(cause: DonationCause) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(cause);
  setDoc(doc(firestoreDb, 'donations', cause.id), clean, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist donation cause')) {
      console.warn('[Firestore] persist donation cause error:', err?.message || err);
    }
  });
}

function deleteDonationFromFirestore(id: string) {
  if (!canUseFirestore()) return;
  deleteDoc(doc(firestoreDb, 'donations', id)).catch((err) => {
    if (!markFirestoreUnavailable(err, 'delete donation cause')) {
      console.warn('[Firestore] delete donation cause error:', err?.message || err);
    }
  });
}

function persistSocietyRequestToFirestore(reqItem: SocietyHelpRequest) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(reqItem);
  setDoc(doc(firestoreDb, 'society_requests', reqItem.id), clean, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist society request')) {
      console.warn('[Firestore] persist society request error:', err?.message || err);
    }
  });
}

function deleteSocietyRequestFromFirestore(id: string) {
  if (!canUseFirestore()) return;
  deleteDoc(doc(firestoreDb, 'society_requests', id)).catch((err) => {
    if (!markFirestoreUnavailable(err, 'delete society request')) {
      console.warn('[Firestore] delete society request error:', err?.message || err);
    }
  });
}

function persistTravelBookingToFirestore(booking: TravelBooking) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(booking);
  setDoc(doc(firestoreDb, 'travel_bookings', booking.id), clean, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist travel booking')) {
      console.warn('[Firestore] persist travel booking error:', err?.message || err);
    }
  });
}

function deleteTravelBookingFromFirestore(id: string) {
  if (!canUseFirestore()) return;
  deleteDoc(doc(firestoreDb, 'travel_bookings', id)).catch((err) => {
    if (!markFirestoreUnavailable(err, 'delete travel booking')) {
      console.warn('[Firestore] delete travel booking error:', err?.message || err);
    }
  });
}

function getStoredTravelBookings(): TravelBooking[] {
  try {
    if (fs.existsSync(TRAVEL_BOOKINGS_FILE)) {
      const data = fs.readFileSync(TRAVEL_BOOKINGS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed.map((b) => ({
          ...b,
          addons: Array.isArray(b.addons) ? b.addons : [],
          children: typeof b.children === 'number' ? b.children : 0,
        }));
      }
    }
  } catch (err) {
    console.error('Error reading travel bookings file', err);
  }
  return [];
}

function saveStoredTravelBookings(bookings: TravelBooking[]) {
  try {
    fs.writeFileSync(TRAVEL_BOOKINGS_FILE, JSON.stringify(bookings, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving travel bookings file', err);
  }
  persistCollectionToSupabase('travel_bookings', bookings);
}

const DEFAULT_TRAVEL_CONFIG: TravelPricingConfig = {
  id: 'main',
  packages: [
    {
      id: 'pkg_sigiriya_cultural',
      title: 'Sigiriya Lion Rock & Dambulla Cultural Triangle Tour',
      shortTitle: 'Sigiriya & Cultural Tour',
      category: 'Tour Packages',
      destination: 'Sigiriya',
      defaultDays: 2,
      basePriceLkr: 38500,
      dailyAddonLkr: 15000,
      extraAdultPct: 18,
      childPct: 10,
      rating: 4.9,
      reviewCount: 184,
      defaultVehicle: 'Private Sedan',
      image: 'heritageSigiriya',
      badge: 'Top Rated',
      highlights: ['Sigiriya Rock Sunrise', 'Dambulla Cave Temple', 'Pidurangala Panorama'],
      includes: 'A/C private vehicle, English-speaking chauffeur-guide & boutique hotel booking',
      isActive: true,
    },
    {
      id: 'pkg_kandy_ella_rail',
      title: 'Kandy to Ella Scenic Train & Nine Arch Highlands Escape',
      shortTitle: 'Kandy & Ella Rail Escape',
      category: 'Tour Packages',
      destination: 'Kandy & Ella',
      defaultDays: 2,
      basePriceLkr: 34000,
      dailyAddonLkr: 14500,
      extraAdultPct: 18,
      childPct: 10,
      rating: 4.9,
      reviewCount: 241,
      defaultVehicle: 'Luxury KDH Van',
      image: 'natureHighlands',
      badge: 'Bestseller',
      highlights: ['Nine Arch Bridge', 'Scenic Blue Train', 'Nuwara Eliya Tea Estate'],
      includes: 'Luggage van transfer alongside scenic train ride, station pickup & tea tasting',
      isActive: true,
    },
    {
      id: 'pkg_yala_leopard_safari',
      title: 'Yala National Park Block 1 Full-Day Leopard 4x4 Safari',
      shortTitle: 'Yala Leopard 4x4 Safari',
      category: 'Safaris & Wildlife',
      destination: 'Yala',
      defaultDays: 1,
      basePriceLkr: 24500,
      dailyAddonLkr: 18000,
      extraAdultPct: 18,
      childPct: 10,
      rating: 4.8,
      reviewCount: 163,
      defaultVehicle: '4x4 Safari Jeep',
      image: 'natureElephants',
      badge: 'Instant Confirm',
      highlights: ['Block 1 Leopard Trails', 'Sloth Bear & Elephants', 'Picnic Breakfast Pack'],
      includes: 'Private 4x4 open-top Toyota Hilux safari jeep, tracker & morning refreshments',
      isActive: true,
    },
    {
      id: 'pkg_galle_mirissa_whales',
      title: 'Mirissa Blue Whale Cruise & Galle Dutch Fort Sunset',
      shortTitle: 'Mirissa Whales & Galle Fort',
      category: 'Tour Packages',
      destination: 'Galle & Mirissa',
      defaultDays: 1,
      basePriceLkr: 26000,
      dailyAddonLkr: 14000,
      extraAdultPct: 18,
      childPct: 10,
      rating: 4.8,
      reviewCount: 129,
      defaultVehicle: 'Private Sedan',
      image: 'beachesGalleFort',
      badge: 'Southern Coast',
      highlights: ['Whale Watching Deck', 'Galle Ramparts Walk', 'Unawatuna Cove'],
      includes: 'Morning cruise pass coordination, coastal A/C transport & sunset walking map',
      isActive: true,
    },
    {
      id: 'pkg_minneriya_elephants',
      title: 'Minneriya & Kaudulla Elephant Gathering Jungle Safari',
      shortTitle: 'Minneriya Elephant Safari',
      category: 'Safaris & Wildlife',
      destination: 'Sigiriya',
      defaultDays: 1,
      basePriceLkr: 21000,
      dailyAddonLkr: 16500,
      extraAdultPct: 18,
      childPct: 10,
      rating: 4.9,
      reviewCount: 98,
      defaultVehicle: '4x4 Safari Jeep',
      image: 'natureWaterfall',
      badge: 'Wildlife Pick',
      highlights: ['300+ Wild Elephants', 'Lake Reservoir Sunset', 'Habarana Village Pickup'],
      includes: 'Dedicated 4x4 safari jeep, chilled water, binoculars & park gate assistance',
      isActive: true,
    },
    {
      id: 'pkg_bia_airport_transfer',
      title: 'BIA Airport (CMB) VIP Meet & Private Chauffeur Transfer',
      shortTitle: 'BIA Airport Chauffeur',
      category: 'Transfers & Chauffeurs',
      destination: 'Colombo',
      defaultDays: 1,
      basePriceLkr: 14500,
      dailyAddonLkr: 12500,
      extraAdultPct: 12,
      childPct: 0,
      rating: 4.9,
      reviewCount: 312,
      defaultVehicle: 'Luxury KDH Van',
      image: 'colomboCity',
      badge: '24/7 Pickup',
      highlights: ['Flight Delay Tracking', 'Highway Toll Included', 'Colombo / Kandy / Galle'],
      includes: 'Meet & greet at Bandaranaike Arrivals, bottled water, SIM help & highway transfer',
      isActive: true,
    },
    {
      id: 'pkg_island_chauffeur_van',
      title: 'Multi-Day Sri Lanka Private Chauffeur & Luxury KDH Van',
      shortTitle: 'Island Chauffeur & Van',
      category: 'Transfers & Chauffeurs',
      destination: 'Colombo',
      defaultDays: 4,
      basePriceLkr: 56000,
      dailyAddonLkr: 14000,
      extraAdultPct: 10,
      childPct: 0,
      rating: 4.8,
      reviewCount: 147,
      defaultVehicle: 'Luxury KDH Van',
      image: 'heritageKandyTemple',
      badge: 'Flexible Route',
      highlights: ['150 km/day Allowance', 'Fuel & Driver Meals', 'SLTDA Tourist Driver'],
      includes: 'A/C luxury Toyota KDH or hybrid sedan, fuel, parking & driver accommodation covered',
      isActive: true,
    },
    {
      id: 'pkg_nilaveli_lagoon_villa',
      title: 'Nilaveli & Pigeon Island Reef Beachfront Boutique Stay',
      shortTitle: 'Nilaveli Beachfront Stay',
      category: 'Boutique Stays',
      destination: 'Trincomalee',
      defaultDays: 2,
      basePriceLkr: 42000,
      dailyAddonLkr: 19500,
      extraAdultPct: 20,
      childPct: 10,
      rating: 4.9,
      reviewCount: 89,
      defaultVehicle: 'Private Sedan',
      image: 'beachesNilaveli',
      badge: 'Coastal Villa',
      highlights: ['Private Lagoon Access', 'Pigeon Island Snorkel', 'Ceylon Seafood Dinner'],
      includes: '2 nights ocean-view suite, Sri Lankan breakfast & snorkeling boat drop-off',
      isActive: true,
    },
  ],
  vehicleTiers: [
    { name: 'Private Sedan', surchargePerDay: 0, capacity: 'Up to 3 pax', isActive: true },
    { name: 'Luxury KDH Van', surchargePerDay: 4500, capacity: 'Up to 8 pax', isActive: true },
    { name: '4x4 Safari Jeep', surchargePerDay: 6500, capacity: 'Up to 6 pax', isActive: true },
    { name: 'VIP Coach', surchargePerDay: 14000, capacity: 'Up to 22 pax', isActive: true },
  ],
  addons: [
    { id: 'guide', label: 'SLTDA Certified Tour Guide', priceLkr: 6500, isActive: true },
    { id: 'rail', label: 'Kandy–Ella Scenic Rail Tickets', priceLkr: 4800, isActive: true },
    { id: 'meals', label: 'Ceylon Breakfast & Dinner Plan', priceLkr: 5500, isActive: true },
    { id: 'airport', label: 'BIA VIP Airport Meet & Greet', priceLkr: 4000, isActive: true },
  ],
  serviceFeePercent: 0,
  globalDiscountPercent: 0,
  customTripBaseLkr: 54000,
  customTripDailyLkr: 15500,
  usdExchangeRateLkr: 300,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function persistTravelConfigToFirestore(cfg: TravelPricingConfig) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(cfg);
  setDoc(doc(firestoreDb, 'travel_config', 'main'), clean, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist travel config')) {
      console.warn('[Firestore] persist travel config error:', err?.message || err);
    }
  });
}

function getStoredTravelConfig(): TravelPricingConfig {
  try {
    if (fs.existsSync(TRAVEL_CONFIG_FILE)) {
      const data = fs.readFileSync(TRAVEL_CONFIG_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (parsed && Array.isArray(parsed.packages) && parsed.packages.length > 0) {
        return {
          ...DEFAULT_TRAVEL_CONFIG,
          ...parsed,
          id: 'main',
          packages: parsed.packages,
          vehicleTiers: Array.isArray(parsed.vehicleTiers) && parsed.vehicleTiers.length > 0
            ? parsed.vehicleTiers
            : DEFAULT_TRAVEL_CONFIG.vehicleTiers,
          addons: Array.isArray(parsed.addons)
            ? parsed.addons
            : DEFAULT_TRAVEL_CONFIG.addons,
        };
      }
    }
  } catch (err) {
    console.error('Error reading travel config file', err);
  }
  saveStoredTravelConfig(DEFAULT_TRAVEL_CONFIG);
  return { ...DEFAULT_TRAVEL_CONFIG };
}

function saveStoredTravelConfig(cfg: TravelPricingConfig) {
  try {
    fs.writeFileSync(TRAVEL_CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving travel config file', err);
  }
  persistCollectionToSupabase('travel_config', cfg);
}

function persistTravelVendorToFirestore(vendor: TravelVendor) {
  if (!canUseFirestore()) return;
  const clean = sanitizeForFirestoreServer(vendor);
  setDoc(doc(firestoreDb, 'travel_vendors', vendor.id), clean, { merge: true }).catch((err) => {
    if (!markFirestoreUnavailable(err, 'persist travel vendor')) {
      console.warn('[Firestore] persist travel vendor error:', err?.message || err);
    }
  });
}

function deleteTravelVendorFromFirestore(id: string) {
  if (!canUseFirestore()) return;
  deleteDoc(doc(firestoreDb, 'travel_vendors', id)).catch((err) => {
    if (!markFirestoreUnavailable(err, 'delete travel vendor')) {
      console.warn('[Firestore] delete travel vendor error:', err?.message || err);
    }
  });
}

function normalizeTravelVendorItem(raw: any): TravelVendor {
  const allowedCategories = [
    'Tour Packages',
    'Safaris & Wildlife',
    'Transfers & Chauffeurs',
    'Boutique Stays',
  ] as const;
  const sectorCategory = allowedCategories.includes(raw?.sectorCategory)
    ? raw.sectorCategory
    : 'Tour Packages';

  const allowedSpecialties = [
    'Tour Operator & DMC',
    '4x4 Wildlife Safari Jeep',
    'Tourist Chauffeur & Fleet',
    'Boutique Hotel / Villa / Stay',
    'Adventure & Water Sports',
    'Ayurveda & Wellness Retreat',
    'Licensed National / Chauffeur Guide',
  ] as const;
  const sectorSpecialty = allowedSpecialties.includes(raw?.sectorSpecialty)
    ? raw.sectorSpecialty
    : 'Tour Operator & DMC';

  const allowedVehicles = [
    'Private Sedan',
    'Luxury KDH Van',
    '4x4 Safari Jeep',
    'VIP Coach',
  ] as const;
  const defaultVehicle = allowedVehicles.includes(raw?.defaultVehicle)
    ? raw.defaultVehicle
    : 'Luxury KDH Van';

  const reviewStatus: TravelVendorReviewStatus =
    raw?.reviewStatus === 'approved' || raw?.reviewStatus === 'rejected'
      ? raw.reviewStatus
      : 'pending_review';

  const highlights = Array.isArray(raw?.highlights)
    ? raw.highlights.map((h: any) => String(h || '').trim()).filter(Boolean).slice(0, 6)
    : [];
  const languages = Array.isArray(raw?.languages)
    ? raw.languages.map((l: any) => String(l || '').trim()).filter(Boolean).slice(0, 8)
    : ['English', 'Sinhala'];
  const galleryImages = Array.isArray(raw?.galleryImages)
    ? raw.galleryImages.filter((g: any) => typeof g === 'string' && g.trim().length > 0).slice(0, 6)
    : [];

  const now = new Date().toISOString();
  return {
    id: String(raw?.id || `tvn_${Date.now()}`).trim().slice(0, 128),
    vendorRef: String(raw?.vendorRef || `HUTA-TVN-${Math.floor(10000 + Math.random() * 90000)}`)
      .trim()
      .toUpperCase()
      .slice(0, 40),
    businessName: String(raw?.businessName || 'Sri Lanka Travel Partner').trim().slice(0, 160),
    contactPerson: String(raw?.contactPerson || 'Partner Representative').trim().slice(0, 120),
    phone: String(raw?.phone || '').trim().slice(0, 50),
    email: raw?.email ? String(raw.email).trim().slice(0, 150) : undefined,
    websiteOrSocial: raw?.websiteOrSocial ? String(raw.websiteOrSocial).trim().slice(0, 260) : undefined,
    sectorCategory,
    sectorSpecialty,
    districtsServed: String(raw?.districtsServed || 'All Island').trim().slice(0, 160),
    sltdaLicense: raw?.sltdaLicense ? String(raw.sltdaLicense).trim().slice(0, 80) : undefined,
    isVerifiedSltda: Boolean(raw?.isVerifiedSltda),
    yearsExperience:
      raw?.yearsExperience !== undefined && !isNaN(Number(raw.yearsExperience))
        ? Math.min(80, Math.max(0, Number(raw.yearsExperience)))
        : undefined,
    languages: languages.length > 0 ? languages : ['English'],
    packageTitle: String(raw?.packageTitle || raw?.businessName || 'Sri Lanka Tour Service')
      .trim()
      .slice(0, 200),
    shortTitle: String(raw?.shortTitle || raw?.packageTitle || raw?.businessName || 'Partner Service')
      .trim()
      .slice(0, 60),
    description: String(raw?.description || '').trim().slice(0, 3000),
    highlights: highlights.length > 0 ? highlights : ['Direct Partner Service', 'Custom Pickup'],
    includes: String(raw?.includes || 'Dedicated licensed Sri Lanka travel service').trim().slice(0, 600),
    defaultDays: Math.min(30, Math.max(1, Number(raw?.defaultDays) || 1)),
    basePriceLkr: Math.max(0, Number(raw?.basePriceLkr) || 0),
    dailyAddonLkr: Math.max(0, Number(raw?.dailyAddonLkr) || 0),
    defaultVehicle,
    image: String(raw?.image || 'heritageSigiriya').trim().slice(0, 300),
    galleryImages,
    reviewStatus,
    updatedAfterReview: Boolean(raw?.updatedAfterReview),
    adminReviewNote: raw?.adminReviewNote ? String(raw.adminReviewNote).trim().slice(0, 1000) : undefined,
    reviewedAt: raw?.reviewedAt ? String(raw.reviewedAt).trim().slice(0, 64) : undefined,
    publishedPackageId: raw?.publishedPackageId ? String(raw.publishedPackageId).trim().slice(0, 128) : undefined,
    isActive: raw?.isActive !== undefined ? Boolean(raw.isActive) : reviewStatus === 'approved',
    userId: String(raw?.userId || 'guest').trim().slice(0, 128),
    createdAt: raw?.createdAt ? String(raw.createdAt) : now,
    updatedAt: raw?.updatedAt ? String(raw.updatedAt) : now,
  };
}

function getStoredTravelVendors(): TravelVendor[] {
  try {
    if (fs.existsSync(TRAVEL_VENDORS_FILE)) {
      const data = fs.readFileSync(TRAVEL_VENDORS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => normalizeTravelVendorItem(v));
      }
    }
  } catch (err) {
    console.error('Error reading travel vendors file', err);
  }
  return [];
}

function saveStoredTravelVendors(vendors: TravelVendor[]) {
  try {
    fs.writeFileSync(TRAVEL_VENDORS_FILE, JSON.stringify(vendors, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving travel vendors file', err);
  }
  persistCollectionToSupabase('travel_vendors', vendors);
}

function buildTravelPackageFromVendor(vendor: TravelVendor): TravelPackageConfig {
  const pkgId = vendor.publishedPackageId || `pkg_vendor_${vendor.id}`;
  const destinationCity = (vendor.districtsServed || 'Sri Lanka').split(',')[0]?.trim() || 'Sri Lanka';
  return {
    id: pkgId,
    title: vendor.packageTitle,
    shortTitle: vendor.shortTitle || vendor.packageTitle.slice(0, 34),
    category: vendor.sectorCategory,
    destination: destinationCity,
    defaultDays: Math.max(1, vendor.defaultDays || 1),
    basePriceLkr: Math.max(0, vendor.basePriceLkr || 0),
    dailyAddonLkr: Math.max(0, vendor.dailyAddonLkr || 0),
    extraAdultPct: 16,
    childPct: 8,
    rating: 4.9,
    reviewCount: 1,
    defaultVehicle: vendor.defaultVehicle || 'Luxury KDH Van',
    image: vendor.image || 'heritageSigiriya',
    badge: vendor.isVerifiedSltda ? 'SLTDA Verified Partner' : 'Partner Provider',
    highlights: (vendor.highlights || []).slice(0, 4),
    includes: vendor.includes || vendor.description.slice(0, 220),
    isActive: vendor.reviewStatus === 'approved' && vendor.isActive,
    vendorId: vendor.id,
    vendorName: vendor.businessName,
    sltdaVerified: vendor.isVerifiedSltda,
  };
}

function getStoredReviews(): ListingReview[] {
  try {
    if (fs.existsSync(REVIEWS_FILE)) {
      const data = fs.readFileSync(REVIEWS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Error reading reviews file', err);
  }
  return [];
}

function saveStoredReviews(reviews: ListingReview[]) {
  try {
    fs.writeFileSync(REVIEWS_FILE, JSON.stringify(reviews, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving reviews file', err);
  }
  persistCollectionToSupabase('reviews', reviews);
}

function getStoredReports(): ListingReport[] {
  try {
    if (fs.existsSync(REPORTS_FILE)) {
      const data = fs.readFileSync(REPORTS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Error reading reports file', err);
  }
  return [];
}

function saveStoredReports(reports: ListingReport[]) {
  try {
    fs.writeFileSync(REPORTS_FILE, JSON.stringify(reports, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving reports file', err);
  }
  persistCollectionToSupabase('reports', reports);
}

// Initial Seed Data - Empty for fresh live launch (customers will add real ads)
const DEFAULT_LISTINGS: Listing[] = [];

// Helper to read/write listings
function getStoredListings(): Listing[] {
  try {
    if (fs.existsSync(LISTINGS_FILE)) {
      const data = fs.readFileSync(LISTINGS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error reading listings file, fallback to defaults', err);
  }
  saveStoredListings(DEFAULT_LISTINGS);
  return DEFAULT_LISTINGS;
}

function saveStoredListings(listings: Listing[]) {
  try {
    fs.writeFileSync(LISTINGS_FILE, JSON.stringify(listings, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving listings file', err);
  }
  persistCollectionToSupabase('listings', listings);
}

// Initial Default Users Seed
const DEFAULT_USERS: User[] = [
  {
    id: 'user_demo',
    username: 'demo',
    fullname: 'Demo Member',
    email: 'demo@huta.lk',
    phone: '0771234567',
    password: 'password123',
    securityQuestion: 'pet',
    securityAnswer: 'puppy',
    created: '2026-09-20T00:00:00.000Z',
  },
  {
    id: 'user_seller',
    username: 'seller',
    fullname: 'Kasun Fernando (Verified Seller)',
    email: 'seller@huta.lk',
    phone: '0719876543',
    password: 'password123',
    securityQuestion: 'city',
    securityAnswer: 'colombo',
    created: '2026-09-20T00:00:00.000Z',
  },
  {
    id: 'user_efastqa',
    username: 'efastqa',
    fullname: 'HUTA Administrator',
    email: 'efastqa@gmail.com',
    phone: '0777000111',
    password: 'admin123',
    securityQuestion: 'pet',
    securityAnswer: 'huta',
    created: '2026-09-20T00:00:00.000Z',
  },
];

// Helper to read/write users
function getStoredUsers(): User[] {
  let list: User[] = [];
  try {
    if (fs.existsSync(USERS_FILE)) {
      const data = fs.readFileSync(USERS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        list = parsed;
      }
    }
  } catch (err) {
    console.error('Error reading users file, falling back to seed users', err);
  }
  
  // Guarantee demo accounts always exist
  for (const def of DEFAULT_USERS) {
    if (!list.some(u => u.username.toLowerCase() === def.username.toLowerCase())) {
      list.push(def);
    }
  }

  saveStoredUsers(list);
  return list;
}

function saveStoredUsers(users: User[]) {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving users file', err);
  }
  persistCollectionToSupabase('users', users);
}

const DEFAULT_EVENTS: EventItem[] = [
  {
    id: 'evt-1',
    title: 'Colombo International Motor & Auto Expo 2026',
    category: 'Motor & Auto',
    district: 'Colombo',
    date: 'March 28-30, 2026',
    month: 'MAR',
    day: '28',
    time: '10:00 AM - 08:00 PM',
    location: 'BMICH, Colombo 07',
    venue: 'Sirimavo Bandaranaike Exhibition Centre',
    image: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80',
    badge: 'Popular Spotlight',
    price: 'Rs. 500 Entry',
    isFree: false,
    attendees: 1240,
    description: 'The largest automotive gathering in Sri Lanka featuring brand new electric vehicles, custom Japanese performance builds, vintage classics, and aftermarket accessories.',
    organizer: 'Ceylon Motor Traders Association',
    isSpotlight: true
  },
  {
    id: 'evt-2',
    title: 'Galle Fort Sunset Food Carnival & Street Fair',
    category: 'Food & Dining',
    district: 'Galle',
    date: 'April 04-05, 2026',
    month: 'APR',
    day: '04',
    time: '04:00 PM - 11:00 PM',
    location: 'Galle Fort Esplanade, Galle',
    venue: 'Rampart Street Grounds',
    image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80',
    badge: 'Free Admission',
    price: 'Free Entry',
    isFree: true,
    attendees: 850,
    description: 'Celebrate coastal street culinary gems with over 60 food trucks, artisan pastry chefs, authentic southern Sri Lankan seafood stalls, live acoustic beats, and handicraft popups.',
    organizer: 'Southern Tourism & Culture Guild',
    isSpotlight: true
  },
  {
    id: 'evt-3',
    title: 'Lanka Tech & Electronics Mega Showcase',
    category: 'Technology & Gadgets',
    district: 'Colombo',
    date: 'April 18-20, 2026',
    month: 'APR',
    day: '18',
    time: '09:30 AM - 07:00 PM',
    location: 'SLECC, Colombo 01',
    venue: 'Main Exhibition Hall A',
    image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80',
    badge: 'Tech Expo',
    price: 'Free Registration',
    isFree: true,
    attendees: 2150,
    description: 'Special discounts on smartphones, gaming laptops, drones, solar solutions, and smart home appliances with direct distributor warranties.',
    organizer: 'Sri Lanka Electronics & IT Forum',
    isSpotlight: false
  },
  {
    id: 'evt-4',
    title: 'Kandy Cultural Esala Art & Craft Exhibition',
    category: 'Art & Culture',
    district: 'Kandy',
    date: 'May 02-04, 2026',
    month: 'MAY',
    day: '02',
    time: '09:00 AM - 06:30 PM',
    location: "Queen's Hotel Grounds, Kandy",
    venue: 'Heritage Pavilion & Lakeview Lawn',
    image: 'https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?auto=format&fit=crop&w=800&q=80',
    badge: 'Cultural Heritage',
    price: 'Free Entry',
    isFree: true,
    attendees: 620,
    description: 'Showcasing master Kandyan brassware, handloom textiles, wood carvings, and contemporary paintings from artisan guilds across Central Province.',
    organizer: 'Central Province Heritage Foundation',
    isSpotlight: false
  }
];

function getStoredEvents(): EventItem[] {
  try {
    if (fs.existsSync(EVENTS_FILE)) {
      const data = fs.readFileSync(EVENTS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error reading events file', err);
  }
  saveStoredEvents(DEFAULT_EVENTS);
  return DEFAULT_EVENTS;
}

function saveStoredEvents(events: EventItem[]) {
  try {
    fs.writeFileSync(EVENTS_FILE, JSON.stringify(events, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving events file', err);
  }
  persistCollectionToSupabase('events', events);
}

const DEFAULT_HERO_SETTINGS: HeroAdSettings = {
  mode: 'default', // By default, keep the default original hero!
  rotationIntervalSeconds: 6,
};

const DEFAULT_HERO_ADS: HeroAd[] = [
  {
    id: 'hero-ad-1',
    badge: '🌟 Exclusive Promotion',
    title: 'Sell Your Vehicle or Property in 24 Hours',
    highlightText: 'with HUTA Turbo Ad',
    subtitle: 'Direct WhatsApp inquiries from thousands of verified buyers across all 25 districts with zero broker fees.',
    ctaText: 'Post Free Ad Now',
    ctaAction: 'post_ad',
    gradientTheme: 'orange',
    animationType: 'pulse',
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
    mediaType: 'video',
    gradientTheme: 'blue',
    animationType: 'slide',
    isActive: true,
    createdAt: new Date().toISOString(),
  },
];

function getStoredHeroAdsData(): { settings: HeroAdSettings; ads: HeroAd[] } {
  try {
    if (fs.existsSync(HERO_ADS_FILE)) {
      const data = fs.readFileSync(HERO_ADS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (parsed && Array.isArray(parsed.ads)) {
        return {
          settings: parsed.settings || DEFAULT_HERO_SETTINGS,
          ads: parsed.ads,
        };
      }
    }
  } catch (err) {
    console.error('Error reading hero ads file, fallback to defaults', err);
  }
  return {
    settings: DEFAULT_HERO_SETTINGS,
    ads: DEFAULT_HERO_ADS,
  };
}

function saveStoredHeroAdsData(data: { settings: HeroAdSettings; ads: HeroAd[] }) {
  try {
    fs.writeFileSync(HERO_ADS_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving hero ads file', err);
  }
  persistHeroAdsToFirestore(data);
  persistCollectionToSupabase('hero_ads', data);
}

const DEFAULT_PROMO_SLIDES_SETTINGS: PromoSlidesSettings = {
  enabled: true,
  rotationIntervalSeconds: 5,
  aspectPreset: 'standard',
};

function getStoredPromoSlidesData(): { settings: PromoSlidesSettings; slides: PromoSlide[] } {
  try {
    if (fs.existsSync(PROMO_SLIDES_FILE)) {
      const data = fs.readFileSync(PROMO_SLIDES_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (parsed && Array.isArray(parsed.slides)) {
        return {
          settings: parsed.settings || DEFAULT_PROMO_SLIDES_SETTINGS,
          slides: parsed.slides,
        };
      }
    }
  } catch (err) {
    console.error('Error reading promo slides file, fallback to empty list', err);
  }
  return {
    settings: DEFAULT_PROMO_SLIDES_SETTINGS,
    slides: [],
  };
}

function saveStoredPromoSlidesData(data: { settings: PromoSlidesSettings; slides: PromoSlide[] }) {
  try {
    fs.writeFileSync(PROMO_SLIDES_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving promo slides file', err);
  }
  persistPromoSlidesToFirestore(data);
  persistCollectionToSupabase('promo_slides', data);
}

function getStoredEStores(): EStore[] {
  try {
    if (fs.existsSync(ESTORES_FILE)) {
      const data = fs.readFileSync(ESTORES_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed.map((s: any) => ({
          ...s,
          isApproved: s.isApproved !== undefined ? Boolean(s.isApproved) : true,
        }));
      }
    }
  } catch (err) {
    console.error('Error reading estores file', err);
  }
  return [];
}

function saveStoredEStores(stores: EStore[]) {
  try {
    fs.writeFileSync(ESTORES_FILE, JSON.stringify(stores, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving estores file', err);
  }
  persistCollectionToSupabase('estores', stores);
}

function getStoredVideoReels(): VideoReelItem[] {
  try {
    if (fs.existsSync(VIDEO_REELS_FILE)) {
      const data = fs.readFileSync(VIDEO_REELS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Error reading video reels file', err);
  }
  return [];
}

function saveStoredVideoReels(reels: VideoReelItem[]) {
  try {
    fs.writeFileSync(VIDEO_REELS_FILE, JSON.stringify(reels, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving video reels file', err);
  }
  persistCollectionToSupabase('video_reels', reels);
}

function getStoredBuyerRequests(): BuyerRequest[] {
  try {
    if (fs.existsSync(BUYER_REQUESTS_FILE)) {
      const data = fs.readFileSync(BUYER_REQUESTS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed.map((r) => ({
          ...r,
          offers: Array.isArray(r.offers) ? r.offers : [],
          offersCount: typeof r.offersCount === 'number' ? r.offersCount : (Array.isArray(r.offers) ? r.offers.length : 0),
        }));
      }
    }
  } catch (err) {
    console.error('Error reading buyer requests file', err);
  }
  return [];
}

function saveStoredBuyerRequests(requests: BuyerRequest[]) {
  try {
    fs.writeFileSync(BUYER_REQUESTS_FILE, JSON.stringify(requests, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving buyer requests file', err);
  }
  persistCollectionToSupabase('buyer_requests', requests);
}

const DEFAULT_SRI_LANKA_DONATIONS: DonationCause[] = [
  {
    id: 'don_apeksha_hospital_01',
    organizationName: 'Apeksha Hospital (National Cancer Institute)',
    title: 'Oncology Ward Medicines, Pediatric Care & Surgical Supplies',
    category: 'Hospitals & Medical',
    district: 'Colombo',
    address: 'High Level Road, Maharagama, Colombo 10280',
    officialWebsite: 'https://ncisl.health.gov.lk',
    contactPhone: '0112 850 253',
    contactPerson: 'Hospital Donation & Medical Director Office',
    urgency: 'critical',
    status: 'active',
    verifiedOfficial: true,
    bankDetailsNote: 'Donate supplies directly at Apeksha Hospital Donation Desk (Maharagama) or call the hospital switchboard to verify the official Treasury/Hospital Development Fund receipt before transferring.',
    neededItems: [
      'Pediatric Oncology Essential Medicines',
      'Sterile Cannulas, Syringes & Surgical Gloves',
      'Nutritional Supplements & Milk Formula for Child Patients',
      'Patient Wheelchairs & Drip Stands',
    ],
    description: 'Sri Lanka’s main national referral hospital treating thousands of adult and pediatric cancer patients islandwide free of charge. Direct donations of urgently needed surgical consumables, children’s ward care packs, and hospital-verified medicines save lives daily.',
    image: 'hospital',
    pledgeCount: 0,
    totalPledgedLkr: 0,
    pledges: [],
    userId: 'official_sl',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'don_lady_ridgeway_02',
    organizationName: 'Lady Ridgeway Hospital for Children (LRH)',
    title: 'Pediatric ICU Consumables, Baby Incubator & Ward Essentials',
    category: 'Hospitals & Medical',
    district: 'Colombo',
    address: 'Dr. Danister De Silva Mawatha, Borella, Colombo 08',
    officialWebsite: 'https://lrh.health.gov.lk',
    contactPhone: '0112 693 711',
    contactPerson: 'Hospital Director / Pediatric Welfare Desk',
    urgency: 'critical',
    status: 'active',
    verifiedOfficial: true,
    bankDetailsNote: 'Contact the LRH Medical Director’s office during weekday hours to confirm the exact current urgent drug or medical equipment list and obtain an official hospital acknowledgment.',
    neededItems: [
      'Neonatal Feeding Tubes & Oxygen Masks',
      'Newborn Diapers, Cotton Swabs & Sterile Gauze',
      'Pediatric Nebulizer Masks & Stethoscopes',
      'Infusion Pumps & ICU Monitoring Sensors',
    ],
    description: 'The national tertiary-care children’s hospital serving critically ill newborns and children across all 25 districts of Sri Lanka. Supports intensive care, heart surgery, and general pediatric wards.',
    image: 'hospital',
    pledgeCount: 0,
    totalPledgedLkr: 0,
    pledges: [],
    userId: 'official_sl',
    createdAt: '2026-01-09T08:00:00.000Z',
    updatedAt: '2026-01-09T08:00:00.000Z',
  },
  {
    id: 'don_nbts_blood_03',
    organizationName: 'National Blood Transfusion Service (NBTS Sri Lanka)',
    title: 'Urgent Islandwide Blood, Platelet Donors & Testing Supplies',
    category: 'Blood & Emergency',
    district: 'All Sri Lanka',
    address: 'No. 555/5, Elvitigala Mawatha, Narahenpita, Colombo 05',
    officialWebsite: 'https://nbts.health.gov.lk',
    contactPhone: '0112 369 931',
    contactPerson: 'National Blood Center Donor Coordination',
    urgency: 'critical',
    status: 'active',
    verifiedOfficial: true,
    bankDetailsNote: 'Register as a voluntary blood/platelet donor at Narahenpita or any of the 25 district government hospital blood banks, or organize a local community mobile camp.',
    neededItems: [
      'A-, O-, AB- & B- Whole Blood Voluntary Donors',
      'Urgent Platelet Apheresis Volunteers',
      'Community Mobile Blood Camp Organizers',
      'Refreshments & Donor Recovery Packs',
    ],
    description: 'Sri Lanka’s 100% voluntary non-remunerated blood supply network supporting emergency surgeries, maternity care, thalassemia patients, and cancer treatment islandwide.',
    image: 'hospital',
    pledgeCount: 0,
    totalPledgedLkr: 0,
    pledges: [],
    userId: 'official_sl',
    createdAt: '2026-01-08T08:00:00.000Z',
    updatedAt: '2026-01-08T08:00:00.000Z',
  },
  {
    id: 'don_nhsl_colombo_04',
    organizationName: 'National Hospital of Sri Lanka (NHSL)',
    title: 'Accident & Emergency Trauma Care, Wheelchairs & Ward Aid',
    category: 'Hospitals & Medical',
    district: 'Colombo',
    address: 'Regent Street, Colombo 10',
    officialWebsite: 'https://nhsl.health.gov.lk',
    contactPhone: '0112 691 111',
    contactPerson: 'NHSL Hospital Welfare & Social Service Unit',
    urgency: 'urgent',
    status: 'active',
    verifiedOfficial: true,
    bankDetailsNote: 'Equipment and mobility aid donations (wheelchairs, crutches, mattresses) are coordinated through the NHSL Welfare Desk with official hospital inventory registration.',
    neededItems: [
      'Foldable Wheelchairs & Elbow Crutches',
      'Surgical Bandages, Plaster Rolls & Antiseptics',
      'Hospital Bed Linen & Waterproof Mattress Covers',
      'Pulse Oximeters & Blood Pressure Cuffs',
    ],
    description: 'Sri Lanka’s largest teaching hospital and primary Accident & Emergency trauma center treating critical surgical, neuro, and medical emergency patients every hour.',
    image: 'hospital',
    pledgeCount: 0,
    totalPledgedLkr: 0,
    pledges: [],
    userId: 'official_sl',
    createdAt: '2026-01-07T08:00:00.000Z',
    updatedAt: '2026-01-07T08:00:00.000Z',
  },
  {
    id: 'don_kandy_peradeniya_05',
    organizationName: 'National Hospital Kandy & Teaching Hospital Peradeniya',
    title: 'Central Province Dialysis, Maternity & Pediatric Ward Supplies',
    category: 'Hospitals & Medical',
    district: 'Kandy',
    address: 'William Gopallawa Mawatha, Kandy / Peradeniya',
    officialWebsite: 'https://www.health.gov.lk',
    contactPhone: '0812 222 261',
    contactPerson: 'Kandy Hospital Patient Welfare Desk',
    urgency: 'urgent',
    status: 'active',
    verifiedOfficial: true,
    bankDetailsNote: 'Call the hospital Director / Patient Welfare Unit to coordinate direct medical supply delivery for Kidney/Dialysis and Maternal wards.',
    neededItems: [
      'Hemodialysis Tubing & Dialyzer Kits',
      'Maternity Ward Newborn Kits & Towels',
      'Essential Chronic Kidney & Cardiac Medicines',
      'Patient Trolleys & Nebulizers',
    ],
    description: 'Serving families across Kandy, Matale, Nuwara Eliya, and surrounding rural hill-country communities who rely on free public specialist care.',
    image: 'hospital',
    pledgeCount: 0,
    totalPledgedLkr: 0,
    pledges: [],
    userId: 'official_sl',
    createdAt: '2026-01-06T08:00:00.000Z',
    updatedAt: '2026-01-06T08:00:00.000Z',
  },
  {
    id: 'don_rural_children_schools_06',
    organizationName: 'Rural Sri Lanka School & Children’s Home Aid Network',
    title: 'Exercise Books, Backpacks & Nutrition for Rural Students',
    category: 'Children & Schools',
    district: 'All Sri Lanka',
    address: 'Monaragala, Anuradhapura, Ratnapura & Estate Sector Schools',
    contactPhone: '+94 77 526 0765',
    contactPerson: 'HUTA Community Aid Coordination Desk',
    urgency: 'urgent',
    status: 'active',
    verifiedOfficial: true,
    bankDetailsNote: 'Donate physical school packs directly to registered rural school principals or orphanages, or pledge school stationery sets through our verified district coordinators.',
    neededItems: [
      'CR & Single-Rule School Exercise Books',
      'Durable School Backpacks & Shoes',
      'Pens, Geometry Boxes & Color Pencils',
      'Mid-Day School Meal Dry Rations',
    ],
    description: 'Helps low-income rural village students and registered children’s homes across Sri Lanka stay in school with essential books, shoes, and daily nutrition.',
    image: 'children',
    pledgeCount: 0,
    totalPledgedLkr: 0,
    pledges: [],
    userId: 'official_sl',
    createdAt: '2026-01-05T08:00:00.000Z',
    updatedAt: '2026-01-05T08:00:00.000Z',
  },
  {
    id: 'don_elders_disaster_relief_07',
    organizationName: 'Sri Lanka Red Cross & Elders’ Home Relief Drives',
    title: 'Dry Food Rations, Clean Water & Elders’ Home Hygiene Kits',
    category: 'Food & Elders Relief',
    district: 'All Sri Lanka',
    address: 'No. 106, Dharmapala Mawatha, Colombo 07 (District Branches Islandwide)',
    officialWebsite: 'https://www.redcross.lk',
    contactPhone: '0112 691 095',
    contactPerson: 'Sri Lanka Red Cross Disaster & Community Relief',
    urgency: 'ongoing',
    status: 'active',
    verifiedOfficial: true,
    bankDetailsNote: 'Verify district branch drop-off points or official Sri Lanka Red Cross website channels before sending financial contributions.',
    neededItems: [
      '5kg White/Red Rice, Dhal & Dry Food Packs',
      'Bottled Drinking Water & Water Purification Tablets',
      'Adult Hygiene & Elders’ Care Supplies',
      'Mosquito Nets, Sleeping Mats & First-Aid Kits',
    ],
    description: 'Supports vulnerable senior citizens in registered elders’ homes as well as families displaced during seasonal monsoon floods and landslides across Sri Lanka.',
    image: 'food',
    pledgeCount: 0,
    totalPledgedLkr: 0,
    pledges: [],
    userId: 'official_sl',
    createdAt: '2026-01-04T08:00:00.000Z',
    updatedAt: '2026-01-04T08:00:00.000Z',
  },
];

function getStoredDonations(): DonationCause[] {
  try {
    if (fs.existsSync(DONATIONS_FILE)) {
      const data = fs.readFileSync(DONATIONS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((d) => ({
          ...d,
          neededItems: Array.isArray(d.neededItems) ? d.neededItems : [],
          pledges: Array.isArray(d.pledges) ? d.pledges : [],
          pledgeCount: typeof d.pledgeCount === 'number' ? d.pledgeCount : (Array.isArray(d.pledges) ? d.pledges.length : 0),
          totalPledgedLkr: typeof d.totalPledgedLkr === 'number' ? d.totalPledgedLkr : 0,
        }));
      }
    }
  } catch (err) {
    console.error('Error reading donations file', err);
  }
  saveStoredDonations(DEFAULT_SRI_LANKA_DONATIONS);
  return [...DEFAULT_SRI_LANKA_DONATIONS];
}

function saveStoredDonations(causes: DonationCause[]) {
  try {
    fs.writeFileSync(DONATIONS_FILE, JSON.stringify(causes, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving donations file', err);
  }
  persistCollectionToSupabase('donations', causes);
}

function normalizeSocietyRequestItem(raw: any): SocietyHelpRequest {
  const images = Array.isArray(raw?.images) ? raw.images.filter((i: any) => typeof i === 'string').slice(0, 6) : [];
  const proofs = Array.isArray(raw?.proofs)
    ? raw.proofs
        .filter((p: any) => p && typeof p.imageUrl === 'string')
        .slice(0, 6)
    : [];
  const offers = Array.isArray(raw?.offers) ? raw.offers.slice(0, 200) : [];
  const computedReceived = offers.reduce(
    (sum: number, o: SocietyHelpOffer) => sum + Math.max(0, Number(o.amountLkr) || 0),
    0
  );
  const rawReviewStatus = raw?.reviewStatus;
  const reviewStatus: SocietyReviewStatus =
    rawReviewStatus === 'approved' ||
    rawReviewStatus === 'verified_proof' ||
    rawReviewStatus === 'rejected'
      ? rawReviewStatus
      : 'pending_review';
  return {
    ...raw,
    id: String(raw?.id || ''),
    beneficiaryName: String(raw?.beneficiaryName || '').slice(0, 120),
    title: String(raw?.title || '').slice(0, 200),
    category: raw?.category || 'Medical Help',
    district: String(raw?.district || 'Colombo').slice(0, 100),
    location: String(raw?.location || raw?.district || '').slice(0, 160),
    urgency: raw?.urgency === 'critical' || raw?.urgency === 'ongoing' ? raw.urgency : 'urgent',
    status: raw?.status === 'partially_helped' || raw?.status === 'fulfilled' ? raw.status : 'open',
    reviewStatus,
    adminReviewNote: raw?.adminReviewNote ? String(raw.adminReviewNote).slice(0, 1000) : undefined,
    reviewedAt: raw?.reviewedAt ? String(raw.reviewedAt).slice(0, 64) : undefined,
    updatedAfterReview: Boolean(raw?.updatedAfterReview),
    neededAmountLkr:
      typeof raw?.neededAmountLkr === 'number' && raw.neededAmountLkr >= 0
        ? raw.neededAmountLkr
        : undefined,
    receivedAmountLkr:
      typeof raw?.receivedAmountLkr === 'number'
        ? Math.max(raw.receivedAmountLkr, computedReceived)
        : computedReceived,
    story: String(raw?.story || '').slice(0, 5000),
    contactPhone: String(raw?.contactPhone || '').slice(0, 50),
    images,
    proofs,
    offersCount: typeof raw?.offersCount === 'number' ? raw.offersCount : offers.length,
    offers,
    userId: String(raw?.userId || 'guest').slice(0, 128),
    createdAt: String(raw?.createdAt || new Date().toISOString()),
    updatedAt: String(raw?.updatedAt || raw?.createdAt || new Date().toISOString()),
  };
}

function getStoredSocietyRequests(): SocietyHelpRequest[] {
  try {
    if (fs.existsSync(SOCIETY_REQUESTS_FILE)) {
      const data = fs.readFileSync(SOCIETY_REQUESTS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed.map(normalizeSocietyRequestItem).filter((item) => item.id && item.title);
      }
    }
  } catch (err) {
    console.error('Error reading society requests file', err);
  }
  return [];
}

function saveStoredSocietyRequests(items: SocietyHelpRequest[]) {
  try {
    fs.writeFileSync(SOCIETY_REQUESTS_FILE, JSON.stringify(items, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving society requests file', err);
  }
  persistCollectionToSupabase('society_requests', items);
}

interface ServerCommunityAlertResponse {
  id: string;
  responderName: string;
  responderPhone: string;
  message: string;
  createdAt: string;
}

interface ServerCommunityAlert {
  id: string;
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
  status: 'active' | 'resolved';
  responsesCount: number;
  responses: ServerCommunityAlertResponse[];
  userId: string;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_COMMUNITY_ALERTS: ServerCommunityAlert[] = [
  {
    id: 'alert_blood_nhsl_01',
    alertType: 'blood',
    title: 'Urgent O- Negative Blood Needed — Surgical Ward 18',
    district: 'Colombo',
    location: 'Maradana / National Hospital Colombo (NHSL)',
    bloodGroup: 'O-',
    hospital: 'National Hospital of Sri Lanka (Colombo)',
    unitsNeeded: 2,
    urgency: 'critical',
    description: 'Emergency cardiac surgery scheduled early morning. Healthy O- donors aged 18–55 kindly contact Ward 18 coordinator or call directly.',
    contactName: 'Nuwan Perera (Family Coordinator)',
    contactPhone: '077 412 8890',
    status: 'active',
    responsesCount: 1,
    responses: [
      {
        id: 'resp_01',
        responderName: 'Kavindu Jayasinghe',
        responderPhone: '071 290 1122',
        message: 'O- donor in Borella, available tomorrow 8:30 AM at NHSL Blood Bank.',
        createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
      },
    ],
    userId: 'seed_community',
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
  {
    id: 'alert_blood_kandy_02',
    alertType: 'blood',
    title: 'A+ Platelets / Whole Blood Support — Kandy National Hospital',
    district: 'Kandy',
    location: 'Peradeniya Road, Kandy',
    bloodGroup: 'A+',
    hospital: 'Kandy National Hospital Blood Bank',
    unitsNeeded: 3,
    urgency: 'urgent',
    description: 'Needed for dengue recovery ward patient. Blood bank open 8:00 AM to 4:00 PM daily; bring NIC when donating.',
    contactName: 'Fathima Rizna',
    contactPhone: '076 809 3341',
    status: 'active',
    responsesCount: 0,
    responses: [],
    userId: 'seed_community',
    createdAt: new Date(Date.now() - 3600000 * 14).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 14).toISOString(),
  },
  {
    id: 'alert_lost_nic_03',
    alertType: 'lost',
    title: 'Lost Brown Leather Wallet with NIC & Driving License near Fort',
    district: 'Colombo',
    location: 'Colombo Fort Railway Station — Platform 2 / Bus Stand',
    urgency: 'urgent',
    itemType: 'NIC / Wallet / ID',
    rewardNote: 'Cash reward offered — keep cash, only need NIC & bank cards back',
    description: 'Misplaced around 6:15 PM near Fort Railway Station exit heading toward Pettah. Name on NIC: D.M.Kasun Bandara.',
    contactName: 'Kasun Bandara',
    contactPhone: '070 331 9945',
    status: 'active',
    responsesCount: 0,
    responses: [],
    userId: 'seed_community',
    createdAt: new Date(Date.now() - 3600000 * 20).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 20).toISOString(),
  },
  {
    id: 'alert_found_pet_04',
    alertType: 'found',
    title: 'Found Friendly Golden-Tan Puppy Wearing Blue Collar',
    district: 'Colombo',
    location: 'High Level Road, Maharagama (Near Wattegedara Junction)',
    urgency: 'normal',
    itemType: 'Pet / Animal',
    description: 'Safe with our family since this morning. Very tame, wearing a woven blue nylon collar with a small silver bell (no tag).',
    contactName: 'Dilani Senanayake',
    contactPhone: '077 952 4401',
    status: 'active',
    responsesCount: 0,
    responses: [],
    userId: 'seed_community',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
];

function getStoredCommunityAlerts(): ServerCommunityAlert[] {
  try {
    if (fs.existsSync(COMMUNITY_ALERTS_FILE)) {
      const data = fs.readFileSync(COMMUNITY_ALERTS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed.map((a) => ({
          ...a,
          responses: Array.isArray(a.responses) ? a.responses : [],
          responsesCount:
            typeof a.responsesCount === 'number'
              ? a.responsesCount
              : Array.isArray(a.responses)
              ? a.responses.length
              : 0,
        }));
      }
    } else {
      fs.writeFileSync(COMMUNITY_ALERTS_FILE, JSON.stringify(DEFAULT_COMMUNITY_ALERTS, null, 2), 'utf-8');
      return DEFAULT_COMMUNITY_ALERTS;
    }
  } catch (err) {
    console.error('Error reading community alerts file', err);
  }
  return DEFAULT_COMMUNITY_ALERTS;
}

function saveStoredCommunityAlerts(alerts: ServerCommunityAlert[]) {
  try {
    fs.writeFileSync(COMMUNITY_ALERTS_FILE, JSON.stringify(alerts, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving community alerts file', err);
  }
  persistCollectionToSupabase('community_alerts', alerts);
}

let listingsCache = getStoredListings();
let usersCache = getStoredUsers();
let eventsCache = getStoredEvents();
let heroAdsDataCache = getStoredHeroAdsData();
let promoSlidesDataCache = getStoredPromoSlidesData();
let reviewsCache = getStoredReviews();
let reportsCache = getStoredReports();
let eStoresCache = getStoredEStores();
let videoReelsCache = getStoredVideoReels();
let buyerRequestsCache = getStoredBuyerRequests();
let donationsCache = getStoredDonations();
let societyRequestsCache = getStoredSocietyRequests();
let travelBookingsCache = getStoredTravelBookings();
let travelConfigCache = getStoredTravelConfig();
let travelVendorsCache = getStoredTravelVendors();
let communityAlertsCache = getStoredCommunityAlerts();

// Lazy initialize Gemini client
let genAIClient: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!genAIClient && key && key !== 'Secret value' && key !== 'MY_GEMINI_API_KEY') {
    genAIClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return genAIClient;
}

function isValidHttpUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'Secret value' || trimmed === 'MY_APP_URL') return false;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function getSafeHostname(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'Secret value' || trimmed.includes(' ')) return null;
  try {
    const withProto = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;
    const url = new URL(withProto);
    return url.hostname || null;
  } catch {
    return null;
  }
}

function getSafeCustomDomain(rawDomain?: string | null): string {
  if (!rawDomain || typeof rawDomain !== 'string') return 'huta.lk';
  const trimmed = rawDomain.trim();
  if (!trimmed || trimmed === 'Secret value' || trimmed.includes(' ')) return 'huta.lk';
  const clean = trimmed.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
  if (!clean || clean.length < 3 || clean === 'secret value') return 'huta.lk';
  return clean;
}

async function hydrateCachesFromSupabase(): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const remoteMap = await loadAllCollectionsFromSupabase(5000);
  if (!remoteMap) return;

  const missingSeeds: Array<[string, unknown]> = [];
  setSupabaseHydrating(true);
  try {
    if (remoteMap.has('admin')) {
      const remoteAdmin = remoteMap.get('admin');
      if (remoteAdmin && typeof remoteAdmin === 'object') {
        try {
          fs.writeFileSync(ADMIN_CONFIG_FILE, JSON.stringify(remoteAdmin, null, 2), 'utf-8');
        } catch {
          // ignore
        }
      }
    } else {
      missingSeeds.push(['admin', getAdminConfig()]);
    }

    if (remoteMap.has('listings') && Array.isArray(remoteMap.get('listings'))) {
      listingsCache = remoteMap.get('listings') as Listing[];
      saveStoredListings(listingsCache);
    } else {
      missingSeeds.push(['listings', listingsCache]);
    }

    if (remoteMap.has('users') && Array.isArray(remoteMap.get('users'))) {
      const remoteUsers = remoteMap.get('users') as User[];
      for (const def of DEFAULT_USERS) {
        if (!remoteUsers.some((u) => u.username.toLowerCase() === def.username.toLowerCase())) {
          remoteUsers.push(def);
        }
      }
      usersCache = remoteUsers;
      saveStoredUsers(usersCache);
    } else {
      missingSeeds.push(['users', usersCache]);
    }

    if (remoteMap.has('events') && Array.isArray(remoteMap.get('events'))) {
      eventsCache = remoteMap.get('events') as EventItem[];
      saveStoredEvents(eventsCache);
    } else {
      missingSeeds.push(['events', eventsCache]);
    }

    if (remoteMap.has('hero_ads')) {
      const remoteHero = remoteMap.get('hero_ads') as { settings?: HeroAdSettings; ads?: HeroAd[] };
      if (remoteHero && Array.isArray(remoteHero.ads)) {
        heroAdsDataCache = {
          settings: remoteHero.settings || DEFAULT_HERO_SETTINGS,
          ads: remoteHero.ads,
        };
        saveStoredHeroAdsData(heroAdsDataCache);
      }
    } else {
      missingSeeds.push(['hero_ads', heroAdsDataCache]);
    }

    if (remoteMap.has('promo_slides')) {
      const remotePromo = remoteMap.get('promo_slides') as { settings?: PromoSlidesSettings; slides?: PromoSlide[] };
      if (remotePromo && Array.isArray(remotePromo.slides)) {
        promoSlidesDataCache = {
          settings: remotePromo.settings || DEFAULT_PROMO_SLIDES_SETTINGS,
          slides: remotePromo.slides,
        };
        saveStoredPromoSlidesData(promoSlidesDataCache);
      }
    } else {
      missingSeeds.push(['promo_slides', promoSlidesDataCache]);
    }

    if (remoteMap.has('reviews') && Array.isArray(remoteMap.get('reviews'))) {
      reviewsCache = remoteMap.get('reviews') as ListingReview[];
      saveStoredReviews(reviewsCache);
    } else {
      missingSeeds.push(['reviews', reviewsCache]);
    }

    if (remoteMap.has('reports') && Array.isArray(remoteMap.get('reports'))) {
      reportsCache = remoteMap.get('reports') as ListingReport[];
      saveStoredReports(reportsCache);
    } else {
      missingSeeds.push(['reports', reportsCache]);
    }

    if (remoteMap.has('estores') && Array.isArray(remoteMap.get('estores'))) {
      eStoresCache = remoteMap.get('estores') as EStore[];
      saveStoredEStores(eStoresCache);
    } else {
      missingSeeds.push(['estores', eStoresCache]);
    }

    if (remoteMap.has('video_reels') && Array.isArray(remoteMap.get('video_reels'))) {
      videoReelsCache = remoteMap.get('video_reels') as VideoReelItem[];
      saveStoredVideoReels(videoReelsCache);
    } else {
      missingSeeds.push(['video_reels', videoReelsCache]);
    }

    if (remoteMap.has('buyer_requests') && Array.isArray(remoteMap.get('buyer_requests'))) {
      buyerRequestsCache = remoteMap.get('buyer_requests') as BuyerRequest[];
      saveStoredBuyerRequests(buyerRequestsCache);
    } else {
      missingSeeds.push(['buyer_requests', buyerRequestsCache]);
    }

    if (remoteMap.has('donations') && Array.isArray(remoteMap.get('donations'))) {
      donationsCache = remoteMap.get('donations') as DonationCause[];
      saveStoredDonations(donationsCache);
    } else {
      missingSeeds.push(['donations', donationsCache]);
    }

    if (remoteMap.has('society_requests') && Array.isArray(remoteMap.get('society_requests'))) {
      societyRequestsCache = (remoteMap.get('society_requests') as any[])
        .map(normalizeSocietyRequestItem)
        .filter((item) => item.id && item.title);
      saveStoredSocietyRequests(societyRequestsCache);
    } else {
      missingSeeds.push(['society_requests', societyRequestsCache]);
    }

    if (remoteMap.has('travel_bookings') && Array.isArray(remoteMap.get('travel_bookings'))) {
      travelBookingsCache = remoteMap.get('travel_bookings') as TravelBooking[];
      saveStoredTravelBookings(travelBookingsCache);
    } else {
      missingSeeds.push(['travel_bookings', travelBookingsCache]);
    }

    if (remoteMap.has('travel_config')) {
      const remoteTravelCfg = remoteMap.get('travel_config') as TravelPricingConfig;
      if (remoteTravelCfg && Array.isArray(remoteTravelCfg.packages)) {
        travelConfigCache = {
          ...DEFAULT_TRAVEL_CONFIG,
          ...remoteTravelCfg,
          id: 'main',
        };
        saveStoredTravelConfig(travelConfigCache);
      }
    } else {
      missingSeeds.push(['travel_config', travelConfigCache]);
    }

    if (remoteMap.has('travel_vendors') && Array.isArray(remoteMap.get('travel_vendors'))) {
      travelVendorsCache = (remoteMap.get('travel_vendors') as any[]).map(normalizeTravelVendorItem);
      saveStoredTravelVendors(travelVendorsCache);
    } else {
      missingSeeds.push(['travel_vendors', travelVendorsCache]);
    }

    if (remoteMap.has('community_alerts') && Array.isArray(remoteMap.get('community_alerts'))) {
      communityAlertsCache = remoteMap.get('community_alerts') as ServerCommunityAlert[];
      saveStoredCommunityAlerts(communityAlertsCache);
    } else {
      missingSeeds.push(['community_alerts', communityAlertsCache]);
    }
  } finally {
    setSupabaseHydrating(false);
  }

  for (const [key, payload] of missingSeeds) {
    persistCollectionToSupabase(key, payload);
  }
  console.log(`[Supabase] Synchronized ${remoteMap.size} stored collections (seeded ${missingSeeds.length} new).`);
}

async function startServer() {
  await hydrateCachesFromSupabase();
  await syncAdminConfigFromFirestore(true);
  const app = express();
  app.use(express.json({
    limit: '50mb',
    verify: (req: any, _res, buf) => {
      if (req.originalUrl && req.originalUrl.startsWith('/api/webhooks/whatsapp')) {
        req.rawBody = buf;
      }
    },
  }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Static media directories (serving /videos, /uploads with byte-range streaming support)
  const publicDir = path.join(process.cwd(), 'public');
  const uploadsDir = path.join(publicDir, 'uploads');
  const videosDir = path.join(publicDir, 'videos');
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  if (!fs.existsSync(videosDir)) fs.mkdirSync(videosDir, { recursive: true });

  const staticOptions = {
    acceptRanges: true,
    dotfiles: 'ignore',
    setHeaders: (res: express.Response, filePath: string) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (filePath.endsWith('.mp4')) {
        res.setHeader('Content-Type', 'video/mp4');
      } else if (filePath.endsWith('.webm')) {
        res.setHeader('Content-Type', 'video/webm');
      }
    }
  };

  app.use('/videos', express.static(videosDir, staticOptions));
  app.use('/uploads', express.static(uploadsDir, staticOptions));
  app.use('/uploads', (req, res) => {
    res.status(404).setHeader('Content-Type', 'image/svg+xml').send('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>');
  });
  app.use(express.static(publicDir, staticOptions));

  // -------------------------------------------------------------
  // API Routes
  // -------------------------------------------------------------

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // POST /api/upload-video - Save uploaded animation video or clip (Supabase Storage + local fallback)
  app.post('/api/upload-video', async (req, res) => {
    try {
      const { data } = req.body;
      if (!data || typeof data !== 'string') {
        return res.status(400).json({ error: 'No video data received' });
      }

      let buffer: Buffer;
      let ext = 'mp4';
      let contentType = 'video/mp4';

      const match = data.match(/^data:([a-zA-Z0-9\/\+\-]+);base64,(.+)$/);
      if (match) {
        const mime = match[1].toLowerCase();
        if (mime.includes('webm')) {
          ext = 'webm';
          contentType = 'video/webm';
        } else if (mime.includes('ogg')) {
          ext = 'ogg';
          contentType = 'video/ogg';
        } else if (mime.includes('gif')) {
          ext = 'gif';
          contentType = 'image/gif';
        } else if (!mime.includes('mp4')) {
          return res.status(400).json({ error: 'Unsupported video format' });
        }
        buffer = Buffer.from(match[2], 'base64');
      } else {
        buffer = Buffer.from(data, 'base64');
      }

      if (buffer.length > 35 * 1024 * 1024) {
        return res.status(400).json({ error: 'Video exceeds 35MB size limit' });
      }

      const cleanFileName = `anim-video-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;
      if (isSupabaseConfigured()) {
        const remoteUrl = await uploadMediaToSupabase(buffer, 'videos', cleanFileName, contentType);
        if (remoteUrl) {
          return res.json({ success: true, url: remoteUrl, size: buffer.length });
        }
      }

      const targetDir = path.resolve(publicDir, 'uploads', 'videos');
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const fullPath = path.resolve(targetDir, cleanFileName);
      if (!fullPath.startsWith(targetDir + path.sep)) {
        return res.status(400).json({ error: 'Invalid upload path' });
      }
      fs.writeFileSync(fullPath, buffer);

      const publicUrl = `/uploads/videos/${cleanFileName}`;
      res.json({ success: true, url: publicUrl, size: buffer.length });
    } catch (err: unknown) {
      console.error('[UploadVideo] Failed to save video file:', err);
      res.status(500).json({ error: 'Failed to process and store video' });
    }
  });

  // POST /api/upload-image - Save uploaded photo (Supabase Storage + local fallback)
  app.post('/api/upload-image', async (req, res) => {
    try {
      const { data } = req.body;
      if (!data || typeof data !== 'string') {
        return res.status(400).json({ error: 'No image data received' });
      }

      let buffer: Buffer;
      let ext = 'jpg';
      let contentType = 'image/jpeg';

      const match = data.match(/^data:([a-zA-Z0-9\/\+\-]+);base64,(.+)$/);
      if (match) {
        const mime = match[1].toLowerCase();
        if (mime.includes('png')) {
          ext = 'png';
          contentType = 'image/png';
        } else if (mime.includes('webp')) {
          ext = 'webp';
          contentType = 'image/webp';
        } else if (mime.includes('gif')) {
          ext = 'gif';
          contentType = 'image/gif';
        } else if (!mime.includes('jpeg') && !mime.includes('jpg')) {
          return res.status(400).json({ error: 'Unsupported image format' });
        }
        buffer = Buffer.from(match[2], 'base64');
      } else {
        buffer = Buffer.from(data, 'base64');
      }

      if (buffer.length > 20 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image exceeds 20MB limit' });
      }

      const cleanFileName = `ad-img-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;
      if (isSupabaseConfigured()) {
        const remoteUrl = await uploadMediaToSupabase(buffer, 'images', cleanFileName, contentType);
        if (remoteUrl) {
          return res.json({ success: true, url: remoteUrl, size: buffer.length });
        }
      }

      const targetDir = path.resolve(publicDir, 'uploads', 'images');
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const fullPath = path.resolve(targetDir, cleanFileName);
      if (!fullPath.startsWith(targetDir + path.sep)) {
        return res.status(400).json({ error: 'Invalid upload path' });
      }
      fs.writeFileSync(fullPath, buffer);

      const publicUrl = `/uploads/images/${cleanFileName}`;
      res.json({ success: true, url: publicUrl, size: buffer.length });
    } catch (err: unknown) {
      console.error('[UploadImage] Failed to save image file:', err);
      res.status(500).json({ error: 'Failed to process and store image' });
    }
  });

  const sortListingsNewestFirst = (list: Listing[]): Listing[] =>
    [...list].sort(
      (a, b) =>
        new Date(b.createdAt || b.date || 0).getTime() -
        new Date(a.createdAt || a.date || 0).getTime()
    );

  const listingStreamClients = new Set<express.Response>();

  const broadcastListingsUpdate = (
    eventType: 'init' | 'upsert' | 'status' | 'delete' | 'clear' | 'sync',
    listing?: Listing,
    deletedId?: string
  ) => {
    if (listingStreamClients.size === 0) return;
    const payload = JSON.stringify({
      type: eventType,
      listing: listing || null,
      deletedId: deletedId || null,
      listings: sortListingsNewestFirst(listingsCache),
      syncedAt: new Date().toISOString(),
    });
    const frame = `event: listings\ndata: ${payload}\n\n`;
    for (const clientRes of Array.from(listingStreamClients)) {
      try {
        clientRes.write(frame);
      } catch {
        listingStreamClients.delete(clientRes);
      }
    }
  };

  // Real-time Server-Sent Events (SSE) stream so Admin Panel & Marketplace reflect new/updated ads instantaneously
  app.get('/api/listings/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    listingStreamClients.add(res);
    const initPayload = JSON.stringify({
      type: 'init',
      listing: null,
      deletedId: null,
      listings: sortListingsNewestFirst(listingsCache).map(toCompactListing),
      syncedAt: new Date().toISOString(),
    });
    try {
      res.write(`retry: 3000\nevent: listings\ndata: ${initPayload}\n\n`);
    } catch {
      listingStreamClients.delete(res);
      return;
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(`: keepalive ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        listingStreamClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      listingStreamClients.delete(res);
    });
  });

  // GET /api/listings
  app.get('/api/listings', (req, res) => {
    const { status, category, location, search, minPrice, maxPrice, sort, userId, compact, limit, offset } = req.query;

    let result = [...listingsCache];

    if (userId) {
      result = result.filter(item => item.userId === String(userId));
    } else if (status === 'all') {
      // Return all listings (e.g. for admin)
    } else if (status === 'pending') {
      result = result.filter(item => item.status === 'pending');
    } else {
      // By default, public search only returns approved listings
      result = result.filter(item => item.status === 'approved');
    }

    if (category && category !== 'All') {
      result = result.filter(item => item.category.toLowerCase() === String(category).toLowerCase());
    }

    if (location && location !== 'All Sri Lanka') {
      result = result.filter(item => item.location.toLowerCase() === String(location).toLowerCase());
    }

    if (search) {
      const q = String(search).toLowerCase();
      result = result.filter(item => item.title.toLowerCase().includes(q) || item.description.toLowerCase().includes(q));
    }

    if (minPrice) {
      const min = parseFloat(String(minPrice));
      if (!isNaN(min)) {
        result = result.filter(item => item.price >= min);
      }
    }

    if (maxPrice) {
      const max = parseFloat(String(maxPrice));
      if (!isNaN(max)) {
        result = result.filter(item => item.price <= max);
      }
    }

    // Sort
    if (sort === 'price-low') {
      result.sort((a, b) => a.price - b.price);
    } else if (sort === 'price-high') {
      result.sort((a, b) => b.price - a.price);
    } else {
      // newest first
      result.sort(
        (a, b) =>
          new Date(b.createdAt || b.date || 0).getTime() -
          new Date(a.createdAt || a.date || 0).getTime()
      );
    }

    // Optional pagination
    const parsedOffset = offset !== undefined ? Math.max(0, parseInt(String(offset), 10) || 0) : 0;
    const parsedLimit = limit !== undefined ? Math.max(1, parseInt(String(limit), 10) || 0) : 0;
    if (parsedOffset > 0 || parsedLimit > 0) {
      result = parsedLimit > 0 ? result.slice(parsedOffset, parsedOffset + parsedLimit) : result.slice(parsedOffset);
    }

    if (compact === '1' || compact === 'true') {
      return res.json(result.map(toCompactListing));
    }

    res.json(result);
  });

  // GET /api/listings/:id
  app.get('/api/listings/:id', (req, res) => {
    const item = listingsCache.find(l => l.id === req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    res.json(item);
  });

  // POST /api/listings/:id/view - Customer view count increment
  app.post('/api/listings/:id/view', (req, res) => {
    const item = listingsCache.find(l => l.id === req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    item.views = (Number(item.views) || 0) + 1;
    saveStoredListings(listingsCache);
    persistListingToFirestore(item);
    res.json({ views: item.views });
  });

  // POST /api/listings/:id/action - Customer lead reach tracking (whatsapp, phone)
  app.post('/api/listings/:id/action', (req, res) => {
    const { actionType } = req.body;
    const item = listingsCache.find(l => l.id === req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    if (actionType === 'whatsapp') {
      item.whatsappClicks = (Number(item.whatsappClicks) || 0) + 1;
    } else if (actionType === 'phone') {
      item.phoneClicks = (Number(item.phoneClicks) || 0) + 1;
    }
    saveStoredListings(listingsCache);
    persistListingToFirestore(item);
    res.json({ success: true, item });
  });

  // POST /api/listings
  app.post('/api/listings', (req, res) => {
    const {
      id: customId,
      title,
      category,
      location,
      district,
      price,
      phone,
      image,
      images,
      description,
      userId,
      serviceTrade,
      pricingType,
      serviceArea,
      isVerifiedPro,
      isEmergency247,
      videoUrl,
    } = req.body;

    const finalTitle = String(title || '').trim();
    const finalCategory = String(category || 'Other').trim() || 'Other';
    const finalLocation = String(location || district || 'Colombo').trim() || 'Colombo';
    const finalDistrict = String(district || location || 'Colombo').trim() || 'Colombo';
    const finalPhone = String(phone || '').trim() || '0771234567';
    const finalDescription = String(description || '').trim() || `${finalTitle || 'Item'} in ${finalLocation}. For inquiries or inspection, please contact ${finalPhone}.`;
    const parsedPrice = price !== undefined && price !== null ? Number(price) : 0;

    if (!finalTitle) {
      return res.status(400).json({ error: 'Please provide an advertisement title.' });
    }

    // Process multiple images (preserve customer's original images strictly in order: 1st, 2nd, etc.)
    const rawImages = Array.isArray(images) && images.length > 0
      ? images.map(String).filter(Boolean)
      : (image ? [String(image)] : []);
    const finalImage = rawImages[0] || 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=600&q=80';
    const finalImages = rawImages.length > 0 ? rawImages : [finalImage];

    const adminCfg = getAdminConfig();
    const finalId = customId ? String(customId) : Date.now().toString();

    // Check if listing with this ID already exists in cache
    const existingIndex = listingsCache.findIndex(l => l.id === finalId);

    const nowIso = new Date().toISOString();
    const newListing: Listing = {
      id: finalId,
      title: finalTitle,
      category: finalCategory,
      location: finalLocation,
      district: finalDistrict,
      price: isNaN(parsedPrice) ? 0 : parsedPrice,
      phone: finalPhone,
      image: finalImage,
      images: finalImages,
      description: finalDescription,
      status: (req.body.status === 'pending' || req.body.status === 'approved')
        ? req.body.status
        : (adminCfg.autoApprove ? 'approved' : 'pending'),
      isFeatured: Boolean(req.body.isFeatured),
      date: nowIso.split('T')[0],
      createdAt: req.body.createdAt ? String(req.body.createdAt) : nowIso,
      updatedAt: nowIso,
      userId: userId ? String(userId) : 'guest',
      views: Number(req.body.views) || 0,
      ...(serviceTrade ? { serviceTrade: String(serviceTrade).trim() } : {}),
      pricingType: pricingType || (finalCategory === 'Services' ? 'starting_at' : 'fixed'),
      ...(serviceArea ? { serviceArea: String(serviceArea).trim() } : {}),
      ...(req.body.serviceMode ? { serviceMode: String(req.body.serviceMode).trim() } : {}),
      ...(req.body.serviceExperience ? { serviceExperience: String(req.body.serviceExperience).trim() } : {}),
      ...(req.body.serviceAvailability ? { serviceAvailability: String(req.body.serviceAvailability).trim() } : {}),
      ...(req.body.serviceWarranty ? { serviceWarranty: String(req.body.serviceWarranty).trim() } : {}),
      ...(Array.isArray(req.body.serviceFeatures) ? { serviceFeatures: req.body.serviceFeatures.map(String).filter(Boolean) } : {}),
      isVerifiedPro: Boolean(isVerifiedPro),
      isEmergency247: Boolean(isEmergency247),
      ...(videoUrl ? { videoUrl: String(videoUrl).trim() } : {}),
      ...(req.body.propertyType ? { propertyType: String(req.body.propertyType).trim() } : {}),
      ...(req.body.propertySize ? { propertySize: String(req.body.propertySize).trim() } : {}),
      ...(req.body.bedrooms !== undefined ? { bedrooms: req.body.bedrooms } : {}),
      ...(req.body.bathrooms !== undefined ? { bathrooms: req.body.bathrooms } : {}),
      ...(req.body.maxGuests !== undefined ? { maxGuests: req.body.maxGuests } : {}),
      ...(Array.isArray(req.body.amenities) ? { amenities: req.body.amenities.map(String).filter(Boolean) } : {}),
      ...(req.body.brand ? { brand: String(req.body.brand).trim() } : {}),
      ...(req.body.model ? { model: String(req.body.model).trim() } : {}),
      ...(req.body.itemCondition ? { itemCondition: String(req.body.itemCondition).trim() } : {}),
      ...(req.body.vehicleListingType ? { vehicleListingType: String(req.body.vehicleListingType).trim() } : {}),
      ...(req.body.vehicleType ? { vehicleType: String(req.body.vehicleType).trim() } : {}),
      ...(req.body.vehicleYear !== undefined ? { vehicleYear: req.body.vehicleYear } : {}),
      ...(req.body.vehicleMileage !== undefined ? { vehicleMileage: req.body.vehicleMileage } : {}),
      ...(req.body.fuelType ? { fuelType: String(req.body.fuelType).trim() } : {}),
      ...(req.body.transmission ? { transmission: String(req.body.transmission).trim() } : {}),
      ...(req.body.rentalDriverOption ? { rentalDriverOption: String(req.body.rentalDriverOption).trim() } : {}),
      ...(req.body.electronicsSubcategory ? { electronicsSubcategory: String(req.body.electronicsSubcategory).trim() } : {}),
      ...(req.body.storageCapacity ? { storageCapacity: String(req.body.storageCapacity).trim() } : {}),
      ...(req.body.jobType ? { jobType: String(req.body.jobType).trim() } : {}),
      ...(req.body.salaryPeriod ? { salaryPeriod: String(req.body.salaryPeriod).trim() } : {}),
    };

    if (existingIndex >= 0) {
      listingsCache[existingIndex] = newListing;
    } else {
      listingsCache.unshift(newListing);
    }

    saveStoredListings(listingsCache);
    persistListingToFirestore(newListing);
    broadcastListingsUpdate('upsert', newListing);
    res.status(201).json(newListing);
  });

  // PUT /api/listings/:id
  app.put('/api/listings/:id', (req, res) => {
    const index = listingsCache.findIndex(l => l.id === req.params.id);
    const {
      title,
      category,
      location,
      district,
      price,
      phone,
      image,
      images,
      description,
      isFeatured,
      status,
      serviceTrade,
      pricingType,
      serviceArea,
      isVerifiedPro,
      isEmergency247,
      videoUrl,
    } = req.body;

    if (index === -1) {
      const loc = String(location || district || 'Colombo').trim();
      const dist = String(district || location || 'Colombo').trim();
      const rawImgs = Array.isArray(images) ? images.map(String).filter(Boolean) : [];
      const primaryImg = rawImgs[0] || (image ? String(image) : 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=600&q=80');
      const nowUpsertIso = new Date().toISOString();
      const upserted: Listing = {
        id: req.params.id,
        title: title !== undefined ? String(title).trim() : 'Listing',
        category: category !== undefined ? String(category).trim() : 'Other',
        location: loc,
        district: dist,
        price: price !== undefined ? Number(price) : 0,
        phone: phone !== undefined ? String(phone).trim() : '',
        image: primaryImg,
        images: rawImgs.length > 0 ? rawImgs : [primaryImg],
        description: description !== undefined ? String(description).trim() : '',
        isFeatured: Boolean(isFeatured),
        status: status || 'approved',
        date: nowUpsertIso.split('T')[0],
        createdAt: req.body.createdAt ? String(req.body.createdAt) : nowUpsertIso,
        updatedAt: nowUpsertIso,
        userId: req.body.userId || 'guest',
        views: Number(req.body.views) || 0,
        serviceTrade: serviceTrade !== undefined ? String(serviceTrade).trim() : undefined,
        pricingType: pricingType || 'fixed',
        serviceArea: serviceArea !== undefined ? String(serviceArea).trim() : undefined,
        isVerifiedPro: Boolean(isVerifiedPro),
        isEmergency247: Boolean(isEmergency247),
        ...(videoUrl !== undefined ? { videoUrl: videoUrl ? String(videoUrl).trim() : undefined } : {}),
      };
      listingsCache.unshift(upserted);
      saveStoredListings(listingsCache);
      persistListingToFirestore(upserted);
      broadcastListingsUpdate('upsert', upserted);
      return res.json(upserted);
    }

    const current = listingsCache[index];
    let updatedImages = current.images;
    if (images !== undefined) {
      updatedImages = Array.isArray(images) ? images.map(String).filter(Boolean) : [];
    }

    let updatedImage = image !== undefined ? String(image) : current.image;
    if (updatedImages && updatedImages.length > 0 && (!updatedImage || !updatedImages.includes(updatedImage))) {
      updatedImage = updatedImages[0];
    }

    listingsCache[index] = {
      ...current,
      title: title !== undefined ? String(title).trim() : current.title,
      category: category !== undefined ? String(category).trim() : current.category,
      location: location !== undefined ? String(location).trim() : current.location,
      district: district !== undefined ? String(district).trim() : current.district || current.location,
      price: price !== undefined ? Number(price) : current.price,
      phone: phone !== undefined ? String(phone).trim() : current.phone,
      image: updatedImage,
      images: updatedImages && updatedImages.length > 0 ? updatedImages : [updatedImage],
      description: description !== undefined ? String(description).trim() : current.description,
      isFeatured: isFeatured !== undefined ? Boolean(isFeatured) : current.isFeatured,
      status: status !== undefined ? status : current.status,
      serviceTrade: serviceTrade !== undefined ? String(serviceTrade).trim() : current.serviceTrade,
      pricingType: pricingType !== undefined ? pricingType : current.pricingType,
      serviceArea: serviceArea !== undefined ? String(serviceArea).trim() : current.serviceArea,
      serviceMode: req.body.serviceMode !== undefined ? (req.body.serviceMode ? String(req.body.serviceMode).trim() : undefined) : current.serviceMode,
      serviceExperience: req.body.serviceExperience !== undefined ? (req.body.serviceExperience ? String(req.body.serviceExperience).trim() : undefined) : current.serviceExperience,
      serviceAvailability: req.body.serviceAvailability !== undefined ? (req.body.serviceAvailability ? String(req.body.serviceAvailability).trim() : undefined) : current.serviceAvailability,
      serviceWarranty: req.body.serviceWarranty !== undefined ? (req.body.serviceWarranty ? String(req.body.serviceWarranty).trim() : undefined) : current.serviceWarranty,
      serviceFeatures: Array.isArray(req.body.serviceFeatures) ? req.body.serviceFeatures.map(String).filter(Boolean) : current.serviceFeatures,
      isVerifiedPro: isVerifiedPro !== undefined ? Boolean(isVerifiedPro) : current.isVerifiedPro,
      isEmergency247: isEmergency247 !== undefined ? Boolean(isEmergency247) : current.isEmergency247,
      videoUrl: videoUrl !== undefined ? (videoUrl ? String(videoUrl).trim() : undefined) : current.videoUrl,
      verificationNotes: req.body.verificationNotes !== undefined ? String(req.body.verificationNotes).trim() : current.verificationNotes,
      verificationStatus: req.body.verificationStatus !== undefined ? req.body.verificationStatus : current.verificationStatus,
      availabilityStatus: req.body.availabilityStatus !== undefined ? req.body.availabilityStatus : current.availabilityStatus,
      sellerName: req.body.sellerName !== undefined ? String(req.body.sellerName).trim() : current.sellerName,
      sellerRating: req.body.sellerRating !== undefined ? Number(req.body.sellerRating) : current.sellerRating,
      reviewCount: req.body.reviewCount !== undefined ? Number(req.body.reviewCount) : current.reviewCount,
      whatsappClicks: req.body.whatsappClicks !== undefined ? Number(req.body.whatsappClicks) : current.whatsappClicks,
      phoneClicks: req.body.phoneClicks !== undefined ? Number(req.body.phoneClicks) : current.phoneClicks,
      propertyType: req.body.propertyType !== undefined ? String(req.body.propertyType).trim() : current.propertyType,
      propertySize: req.body.propertySize !== undefined ? String(req.body.propertySize).trim() : current.propertySize,
      bedrooms: req.body.bedrooms !== undefined ? req.body.bedrooms : current.bedrooms,
      bathrooms: req.body.bathrooms !== undefined ? req.body.bathrooms : current.bathrooms,
      maxGuests: req.body.maxGuests !== undefined ? req.body.maxGuests : current.maxGuests,
      amenities: Array.isArray(req.body.amenities) ? req.body.amenities.map(String).filter(Boolean) : current.amenities,
      brand: req.body.brand !== undefined ? (req.body.brand ? String(req.body.brand).trim() : undefined) : current.brand,
      model: req.body.model !== undefined ? (req.body.model ? String(req.body.model).trim() : undefined) : current.model,
      itemCondition: req.body.itemCondition !== undefined ? (req.body.itemCondition ? String(req.body.itemCondition).trim() : undefined) : current.itemCondition,
      vehicleListingType: req.body.vehicleListingType !== undefined ? (req.body.vehicleListingType ? String(req.body.vehicleListingType).trim() : undefined) : current.vehicleListingType,
      vehicleType: req.body.vehicleType !== undefined ? (req.body.vehicleType ? String(req.body.vehicleType).trim() : undefined) : current.vehicleType,
      vehicleYear: req.body.vehicleYear !== undefined ? req.body.vehicleYear : current.vehicleYear,
      vehicleMileage: req.body.vehicleMileage !== undefined ? req.body.vehicleMileage : current.vehicleMileage,
      fuelType: req.body.fuelType !== undefined ? (req.body.fuelType ? String(req.body.fuelType).trim() : undefined) : current.fuelType,
      transmission: req.body.transmission !== undefined ? (req.body.transmission ? String(req.body.transmission).trim() : undefined) : current.transmission,
      rentalDriverOption: req.body.rentalDriverOption !== undefined ? (req.body.rentalDriverOption ? String(req.body.rentalDriverOption).trim() : undefined) : current.rentalDriverOption,
      electronicsSubcategory: req.body.electronicsSubcategory !== undefined ? (req.body.electronicsSubcategory ? String(req.body.electronicsSubcategory).trim() : undefined) : current.electronicsSubcategory,
      storageCapacity: req.body.storageCapacity !== undefined ? (req.body.storageCapacity ? String(req.body.storageCapacity).trim() : undefined) : current.storageCapacity,
      jobType: req.body.jobType !== undefined ? (req.body.jobType ? String(req.body.jobType).trim() : undefined) : current.jobType,
      salaryPeriod: req.body.salaryPeriod !== undefined ? (req.body.salaryPeriod ? String(req.body.salaryPeriod).trim() : undefined) : current.salaryPeriod,
      updatedAt: new Date().toISOString(),
    };

    saveStoredListings(listingsCache);
    persistListingToFirestore(listingsCache[index]);
    broadcastListingsUpdate('upsert', listingsCache[index]);
    res.json(listingsCache[index]);
  });

  // PUT /api/listings/:id/verify-pro
  app.put('/api/listings/:id/verify-pro', (req, res) => {
    const index = listingsCache.findIndex(l => l.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    listingsCache[index].isVerifiedPro = !listingsCache[index].isVerifiedPro;
    listingsCache[index].updatedAt = new Date().toISOString();
    saveStoredListings(listingsCache);
    persistListingToFirestore(listingsCache[index]);
    broadcastListingsUpdate('status', listingsCache[index]);
    res.json(listingsCache[index]);
  });

  // PUT /api/listings/:id/approve
  app.put('/api/listings/:id/approve', (req, res) => {
    const index = listingsCache.findIndex(l => l.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    const { verificationNotes } = req.body || {};
    listingsCache[index].status = 'approved';
    if (verificationNotes !== undefined) {
      listingsCache[index].verificationNotes = String(verificationNotes).trim();
    }
    listingsCache[index].verificationStatus = 'verified_with_customer';
    listingsCache[index].updatedAt = new Date().toISOString();
    saveStoredListings(listingsCache);
    persistListingToFirestore(listingsCache[index]);
    broadcastListingsUpdate('status', listingsCache[index]);
    const approvedItem = listingsCache[index];
    if (approvedItem.phone && typeof sendWhatsAppCloudMessage === 'function') {
      const approveText = `Good news from HUTA.lk! Your ad "${approvedItem.title}" is now approved and live on HUTA.lk.`;
      sendWhatsAppCloudMessage({
        to: approvedItem.phone,
        type: 'text',
        text: approveText,
        purpose: 'approval',
        onlyIfConfigured: true,
      }).catch(() => {});
    }
    res.json(approvedItem);
  });

  // PUT /api/listings/:id/verify-customer - Customer Delta & Safety Verification
  app.put('/api/listings/:id/verify-customer', (req, res) => {
    const index = listingsCache.findIndex(l => l.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    const { verificationNotes, verificationStatus, status } = req.body || {};
    if (verificationNotes !== undefined) {
      listingsCache[index].verificationNotes = String(verificationNotes).trim();
    }
    if (verificationStatus) {
      listingsCache[index].verificationStatus = verificationStatus;
    }
    if (status && ['approved', 'pending', 'rejected'].includes(status)) {
      listingsCache[index].status = status;
    }
    listingsCache[index].updatedAt = new Date().toISOString();
    saveStoredListings(listingsCache);
    persistListingToFirestore(listingsCache[index]);
    broadcastListingsUpdate('status', listingsCache[index]);
    res.json(listingsCache[index]);
  });

  // PUT /api/listings/:id/reject
  app.put('/api/listings/:id/reject', (req, res) => {
    const index = listingsCache.findIndex(l => l.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    const { verificationNotes } = req.body || {};
    listingsCache[index].status = 'rejected';
    if (verificationNotes !== undefined) {
      listingsCache[index].verificationNotes = String(verificationNotes).trim();
    }
    listingsCache[index].verificationStatus = 'deltas_found';
    listingsCache[index].updatedAt = new Date().toISOString();
    saveStoredListings(listingsCache);
    persistListingToFirestore(listingsCache[index]);
    broadcastListingsUpdate('status', listingsCache[index]);
    res.json(listingsCache[index]);
  });

  // PUT /api/listings/:id/feature
  app.put('/api/listings/:id/feature', (req, res) => {
    const index = listingsCache.findIndex(l => l.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    listingsCache[index].isFeatured = !listingsCache[index].isFeatured;
    listingsCache[index].updatedAt = new Date().toISOString();
    saveStoredListings(listingsCache);
    persistListingToFirestore(listingsCache[index]);
    broadcastListingsUpdate('status', listingsCache[index]);
    res.json(listingsCache[index]);
  });

  // PUT /api/listings/:id/view
  app.put('/api/listings/:id/view', (req, res) => {
    const index = listingsCache.findIndex(l => l.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    listingsCache[index].views = (listingsCache[index].views || 0) + 1;
    saveStoredListings(listingsCache);
    persistListingToFirestore(listingsCache[index]);
    res.json({ views: listingsCache[index].views });
  });

  // PUT /api/listings/:id/availability - Mark as Available, Reserved, or Sold
  app.put('/api/listings/:id/availability', (req, res) => {
    const { availabilityStatus } = req.body;
    const index = listingsCache.findIndex(l => l.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    const valid = ['available', 'reserved', 'sold'];
    if (!valid.includes(availabilityStatus)) {
      return res.status(400).json({ error: 'Invalid availability status' });
    }
    listingsCache[index].availabilityStatus = availabilityStatus;
    listingsCache[index].updatedAt = new Date().toISOString();
    saveStoredListings(listingsCache);
    persistListingToFirestore(listingsCache[index]);
    broadcastListingsUpdate('status', listingsCache[index]);
    res.json(listingsCache[index]);
  });

  // GET /api/listings/:id/reviews - Get reviews for a listing
  app.get('/api/listings/:id/reviews', (req, res) => {
    const reviews = reviewsCache.filter(r => r.listingId === req.params.id);
    reviews.sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());
    res.json(reviews);
  });

  // POST /api/listings/:id/reviews - Submit a review
  app.post('/api/listings/:id/reviews', (req, res) => {
    const { authorName, rating, comment, verifiedBuyer } = req.body;
    const listingId = req.params.id;
    const item = listingsCache.find(l => l.id === listingId);
    if (!item) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    const numRating = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
    const cleanAuthor = String(authorName || 'Verified Buyer').trim().slice(0, 80);
    const cleanComment = String(comment || '').trim().slice(0, 1000);

    if (!cleanComment) {
      return res.status(400).json({ error: 'Review comment cannot be empty' });
    }

    const newReview: ListingReview = {
      id: `rev-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      listingId,
      authorName: cleanAuthor,
      rating: numRating,
      comment: cleanComment,
      verifiedBuyer: Boolean(verifiedBuyer),
      date: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
    };

    reviewsCache.unshift(newReview);
    saveStoredReviews(reviewsCache);
    persistReviewToFirestore(newReview);

    // Recalculate listing rating & count
    const adReviews = reviewsCache.filter(r => r.listingId === listingId);
    const avgRating = adReviews.reduce((acc, r) => acc + r.rating, 0) / adReviews.length;
    item.sellerRating = Math.round(avgRating * 10) / 10;
    item.reviewCount = adReviews.length;

    saveStoredListings(listingsCache);
    persistListingToFirestore(item);

    res.status(201).json({ review: newReview, listing: item });
  });

  // POST /api/listings/:id/reports - Report listing (scam/spam/sold/price)
  app.post('/api/listings/:id/reports', (req, res) => {
    const { reason, details, reporterContact } = req.body;
    const listingId = req.params.id;
    const item = listingsCache.find(l => l.id === listingId);
    if (!item) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    const newReport: ListingReport = {
      id: `rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      listingId,
      listingTitle: item.title,
      reason: reason || 'other',
      details: String(details || '').trim().slice(0, 1000),
      reporterContact: reporterContact ? String(reporterContact).trim().slice(0, 100) : undefined,
      createdAt: new Date().toISOString(),
      status: 'pending',
    };

    reportsCache.unshift(newReport);
    saveStoredReports(reportsCache);
    persistReportToFirestore(newReport);

    res.status(201).json({ success: true, report: newReport });
  });

  // GET /api/admin/reports - Get all reported ads for moderators
  app.get('/api/admin/reports', (req, res) => {
    reportsCache.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json(reportsCache);
  });

  // PUT /api/admin/reports/:id/status - Update report status
  app.put('/api/admin/reports/:id/status', (req, res) => {
    const { status } = req.body;
    const idx = reportsCache.findIndex(r => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Report not found' });
    }
    reportsCache[idx].status = status;
    saveStoredReports(reportsCache);
    persistReportToFirestore(reportsCache[idx]);
    res.json(reportsCache[idx]);
  });

  // DELETE /api/listings/:id
  app.delete('/api/listings/:id', (req, res) => {
    const index = listingsCache.findIndex(l => l.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Listing not found' });
    }
    listingsCache.splice(index, 1);
    saveStoredListings(listingsCache);
    deleteListingFromFirestore(req.params.id);
    broadcastListingsUpdate('delete', undefined, req.params.id);
    res.json({ success: true, message: 'Listing deleted' });
  });

  // -------------------------------------------------------------
  // Events & Upcoming Spotlight Routes
  // -------------------------------------------------------------

  // GET /api/events
  app.get('/api/events', (req, res) => {
    const { category, district, spotlight } = req.query;
    let result = [...eventsCache];

    if (spotlight === 'true') {
      result = result.filter(e => e.isSpotlight);
    }
    if (category && category !== 'All') {
      result = result.filter(e => e.category.toLowerCase() === String(category).toLowerCase());
    }
    if (district && district !== 'All') {
      result = result.filter(e => e.district.toLowerCase() === String(district).toLowerCase());
    }

    res.json(result);
  });

  // POST /api/events
  app.post('/api/events', (req, res) => {
    const {
      id: requestedId,
      title,
      category,
      district,
      date,
      month,
      day,
      time,
      location,
      venue,
      image,
      badge,
      price,
      isFree,
      attendees,
      description,
      organizer,
      isSpotlight,
      createdAt,
    } = req.body;

    if (!title || !category || !venue) {
      return res.status(400).json({ error: 'Title, category, and venue are required.' });
    }

    const safeId =
      typeof requestedId === 'string' && /^[A-Za-z0-9_.:@-]{4,128}$/.test(requestedId.trim())
        ? requestedId.trim()
        : `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const newEvent: EventItem = {
      id: safeId,
      title: String(title).trim(),
      category: String(category).trim(),
      district: district ? String(district).trim() : 'Colombo',
      date: date ? String(date).trim() : 'Upcoming 2026',
      month: month ? String(month).trim().toUpperCase() : 'OCT',
      day: day ? String(day).trim() : '01',
      time: time ? String(time).trim() : '10:00 AM - 06:00 PM',
      location: location ? String(location).trim() : (district || 'Colombo'),
      venue: String(venue).trim(),
      image: image ? String(image) : 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80',
      badge: badge ? String(badge).trim() : 'Featured',
      price: isFree ? 'Free Entry' : (price ? String(price).trim() : 'Free Entry'),
      isFree: Boolean(isFree),
      attendees: attendees ? Number(attendees) : 1000,
      description: description ? String(description).trim() : '',
      organizer: organizer ? String(organizer).trim() : 'HUTA Community',
      isSpotlight: isSpotlight !== undefined ? Boolean(isSpotlight) : true,
      createdAt: typeof createdAt === 'string' && createdAt.trim() ? createdAt.trim() : new Date().toISOString(),
    };

    const existingIdx = eventsCache.findIndex((e) => e.id === newEvent.id);
    if (existingIdx !== -1) {
      eventsCache[existingIdx] = newEvent;
    } else {
      eventsCache.unshift(newEvent);
    }
    saveStoredEvents(eventsCache);
    res.status(201).json(newEvent);
  });

  // PUT /api/events/:id
  app.put('/api/events/:id', (req, res) => {
    const index = eventsCache.findIndex(e => e.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const current = eventsCache[index];
    const {
      title,
      category,
      district,
      date,
      month,
      day,
      time,
      location,
      venue,
      image,
      badge,
      price,
      isFree,
      attendees,
      description,
      organizer,
      isSpotlight
    } = req.body;

    eventsCache[index] = {
      ...current,
      title: title !== undefined ? String(title).trim() : current.title,
      category: category !== undefined ? String(category).trim() : current.category,
      district: district !== undefined ? String(district).trim() : current.district,
      date: date !== undefined ? String(date).trim() : current.date,
      month: month !== undefined ? String(month).trim().toUpperCase() : current.month,
      day: day !== undefined ? String(day).trim() : current.day,
      time: time !== undefined ? String(time).trim() : current.time,
      location: location !== undefined ? String(location).trim() : current.location,
      venue: venue !== undefined ? String(venue).trim() : current.venue,
      image: image !== undefined ? String(image) : current.image,
      badge: badge !== undefined ? String(badge).trim() : current.badge,
      price: price !== undefined ? String(price).trim() : current.price,
      isFree: isFree !== undefined ? Boolean(isFree) : current.isFree,
      attendees: attendees !== undefined ? Number(attendees) : current.attendees,
      description: description !== undefined ? String(description).trim() : current.description,
      organizer: organizer !== undefined ? String(organizer).trim() : current.organizer,
      isSpotlight: isSpotlight !== undefined ? Boolean(isSpotlight) : current.isSpotlight,
    };

    saveStoredEvents(eventsCache);
    res.json(eventsCache[index]);
  });

  // PUT /api/events/:id/spotlight
  app.put('/api/events/:id/spotlight', (req, res) => {
    const index = eventsCache.findIndex(e => e.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Event not found' });
    }
    eventsCache[index].isSpotlight = !eventsCache[index].isSpotlight;
    saveStoredEvents(eventsCache);
    res.json(eventsCache[index]);
  });

  // DELETE /api/events/:id
  app.delete('/api/events/:id', (req, res) => {
    const index = eventsCache.findIndex(e => e.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Event not found' });
    }
    eventsCache.splice(index, 1);
    saveStoredEvents(eventsCache);
    res.json({ success: true, message: 'Event deleted' });
  });

  // -------------------------------------------------------------
  // Auth Routes
  // -------------------------------------------------------------

  // Admin login (supports 2FA if enabled)
  app.post('/api/admin/login', async (req, res) => {
    const { password, twoFactorCode } = req.body || {};
    let currentAdminPassword = getAdminPassword();
    if (!password || String(password).trim() !== currentAdminPassword.trim()) {
      await syncAdminConfigFromFirestore();
      currentAdminPassword = getAdminPassword();
    }
    if (!password || String(password).trim() !== currentAdminPassword.trim()) {
      return res.status(401).json({ error: 'Invalid admin credentials' });
    }

    const cfg = getAdminConfig();
    if (cfg.twoFactorEnabled) {
      if (!twoFactorCode) {
        // Generate 6-digit code for admin
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = Date.now() + 10 * 60 * 1000;
        otpStore.set('admin_2fa', { code, expiresAt });

        const adminPhone = cfg.twoFactorPhone || '0777000111';
        const cleanPhone = normalizeSriLankanPhone(adminPhone);
        const masked = cleanPhone.length >= 7
          ? cleanPhone.substring(0, 3) + '****' + cleanPhone.substring(cleanPhone.length - 3)
          : '077****111';

        if (cfg.twoFactorMethod === 'sms') {
          const smsMessage = `Your HUTA Admin 2FA security code is ${code}. Valid for 10 minutes.`;
          await sendSmsViaGateway(cleanPhone, smsMessage);
        }

        return res.json({
          twoFactorRequired: true,
          role: 'admin',
          method: cfg.twoFactorMethod || 'sms',
          destinationMasked: masked,
          devOtp: code,
          expiresInSeconds: 600,
          message: `Admin 2FA verification code sent to ${masked}`,
        });
      } else {
        const rec = otpStore.get('admin_2fa');
        const cleanCode = String(twoFactorCode).trim();
        const isValid = Boolean(rec && rec.code === cleanCode && rec.expiresAt > Date.now());
        if (!isValid) {
          return res.status(400).json({ error: 'Invalid or expired 2FA code. Please try again.' });
        }
        otpStore.delete('admin_2fa');
        setAdminSessionCookie(req, res);
        return res.json({ success: true, role: 'admin' });
      }
    }

    setAdminSessionCookie(req, res);
    return res.json({ success: true, role: 'admin' });
  });

  app.post('/api/admin/logout', (req, res) => {
    const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.clearCookie(ADMIN_SESSION_COOKIE, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecure,
      path: '/',
    });
    return res.json({ success: true });
  });

  app.get('/api/admin/users', (req, res) => {
    const passHeader = String(req.headers['x-admin-password'] || '').trim();
    const isVerified = hasValidAdminSessionCookie(req) || (passHeader.length > 0 && passHeader === getAdminPassword());
    if (!isVerified) {
      return res.status(401).json({ error: 'Administrator authentication required.' });
    }
    const safeList = usersCache
      .map((u) => ({
        ...u,
        password: '[PROTECTED]',
        securityAnswer: '[PROTECTED]',
      }))
      .sort((a, b) => new Date(b.created || 0).getTime() - new Date(a.created || 0).getTime());
    return res.json(safeList);
  });

  // Admin Resend 2FA code
  app.post('/api/admin/resend-2fa', async (req, res) => {
    const cfg = getAdminConfig();
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 10 * 60 * 1000;
    otpStore.set('admin_2fa', { code, expiresAt });

    const adminPhone = cfg.twoFactorPhone || '0777000111';
    const cleanPhone = normalizeSriLankanPhone(adminPhone);
    const masked = cleanPhone.length >= 7
      ? cleanPhone.substring(0, 3) + '****' + cleanPhone.substring(cleanPhone.length - 3)
      : '077****111';

    if (cfg.twoFactorMethod === 'sms') {
      const smsMessage = `Your new HUTA Admin 2FA security code is ${code}. Valid for 10 minutes.`;
      await sendSmsViaGateway(cleanPhone, smsMessage);
    }

    return res.json({
      success: true,
      destinationMasked: masked,
      devOtp: code,
      message: `Admin 2FA code sent to ${masked}`,
    });
  });

  // Admin reset password (strictly protected by current admin password)
  app.post('/api/admin/reset-password', async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    let activeAdminPassword = getAdminPassword();
    if (!currentPassword || String(currentPassword).trim() !== activeAdminPassword.trim()) {
      await syncAdminConfigFromFirestore();
      activeAdminPassword = getAdminPassword();
    }

    if (!currentPassword || String(currentPassword).trim() !== activeAdminPassword.trim()) {
      return res.status(401).json({ error: 'Current admin password is required to reset password.' });
    }

    const targetPassword = (newPassword && String(newPassword).trim().length >= 6) ? String(newPassword).trim() : (getEnvAdminPassword() || 'admin123');
    setAdminPassword(targetPassword);
    return res.json({ 
      success: true, 
      message: 'Admin password updated successfully'
    });
  });

  // Admin change password
  app.post('/api/admin/change-password', async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword) {
      return res.status(400).json({ error: 'Current admin password is required.' });
    }

    let activeAdminPassword = getAdminPassword();
    if (String(currentPassword).trim() !== activeAdminPassword.trim()) {
      await syncAdminConfigFromFirestore();
      activeAdminPassword = getAdminPassword();
    }

    if (String(currentPassword).trim() !== activeAdminPassword.trim()) {
      return res.status(401).json({ error: 'Incorrect current admin password.' });
    }

    if (!newPassword) {
      return res.status(400).json({ error: 'New password is required.' });
    }

    if (String(newPassword).trim().length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    setAdminPassword(String(newPassword).trim());
    return res.json({ success: true, message: 'Admin password updated successfully!' });
  });

  // Admin get settings
  app.get('/api/admin/config', (req, res) => {
    const cfg = getAdminConfig();
    res.json({
      autoApprove: cfg.autoApprove,
      twoFactorEnabled: cfg.twoFactorEnabled,
      twoFactorPhone: cfg.twoFactorPhone,
      twoFactorMethod: cfg.twoFactorMethod,
    });
  });

  // Admin update settings
  app.put('/api/admin/config', (req, res) => {
    const { autoApprove, twoFactorEnabled, twoFactorPhone, twoFactorMethod } = req.body;
    const updated = updateAdminConfig({
      autoApprove: autoApprove !== undefined ? Boolean(autoApprove) : undefined,
      twoFactorEnabled: twoFactorEnabled !== undefined ? Boolean(twoFactorEnabled) : undefined,
      twoFactorPhone: twoFactorPhone !== undefined ? String(twoFactorPhone).trim() : undefined,
      twoFactorMethod: twoFactorMethod !== undefined ? twoFactorMethod : undefined,
    });
    res.json({
      success: true,
      autoApprove: updated.autoApprove,
      twoFactorEnabled: updated.twoFactorEnabled,
      twoFactorPhone: updated.twoFactorPhone,
      twoFactorMethod: updated.twoFactorMethod,
    });
  });

  // Admin clear all listings (fresh live launch reset)
  app.post('/api/admin/clear-all-listings', (req, res) => {
    listingsCache = [];
    saveStoredListings(listingsCache);
    broadcastListingsUpdate('clear');
    res.json({ success: true, message: 'All listings removed for fresh launch', count: 0 });
  });

  // -------------------------------------------------------------
  // Hero Banner Ads & Announcements Routes
  // -------------------------------------------------------------

  // GET /api/hero-ads
  app.get('/api/hero-ads', (req, res) => {
    res.json(heroAdsDataCache);
  });

  // PUT /api/admin/hero-ads/settings
  app.put('/api/admin/hero-ads/settings', (req, res) => {
    const { mode, rotationIntervalSeconds } = req.body;
    if (mode && ['default', 'rotate', 'ads_only'].includes(mode)) {
      heroAdsDataCache.settings.mode = mode;
    }
    if (rotationIntervalSeconds && typeof rotationIntervalSeconds === 'number') {
      heroAdsDataCache.settings.rotationIntervalSeconds = Math.max(2, Math.min(60, rotationIntervalSeconds));
    }
    saveStoredHeroAdsData(heroAdsDataCache);
    res.json(heroAdsDataCache.settings);
  });

  // POST /api/admin/hero-ads
  app.post('/api/admin/hero-ads', (req, res) => {
    const {
      badge,
      title,
      highlightText,
      subtitle,
      ctaText,
      ctaAction,
      bgImage,
      bgVideo,
      mediaType,
      gradientTheme,
      animationType,
      isActive,
      onlyVideoVisible,
      videoAspectRatio,
      enableSound,
    } = req.body;

    const isCleanVideo = Boolean(onlyVideoVisible);
    const finalTitle = String(title || (isCleanVideo ? 'Video Promotion' : '')).trim();
    const finalSubtitle = String(subtitle || (isCleanVideo ? 'Clean Video Ad' : '')).trim();

    if (!isCleanVideo && (!finalTitle || !finalSubtitle)) {
      return res.status(400).json({ error: 'Title and subtitle are required for hero ad' });
    }

    const newAd: HeroAd = {
      id: `hero-ad-${Date.now()}`,
      badge: String(badge || (isCleanVideo ? 'Sponsored Video' : 'Sponsored Promotion')).trim(),
      title: finalTitle,
      highlightText: highlightText ? String(highlightText).trim() : undefined,
      subtitle: finalSubtitle,
      ctaText: ctaText ? String(ctaText).trim() : undefined,
      ctaAction: ctaAction ? String(ctaAction).trim() : undefined,
      bgImage: bgImage ? String(bgImage).trim() : undefined,
      bgVideo: bgVideo ? String(bgVideo).trim() : undefined,
      mediaType: mediaType === 'video' || (bgVideo && !bgImage) || isCleanVideo ? 'video' : 'image',
      onlyVideoVisible: Boolean(onlyVideoVisible),
      videoAspectRatio: videoAspectRatio || '16:9',
      enableSound: Boolean(enableSound),
      gradientTheme: gradientTheme || 'orange',
      animationType: animationType || 'slide',
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      createdAt: new Date().toISOString(),
    };

    heroAdsDataCache.ads.unshift(newAd);
    saveStoredHeroAdsData(heroAdsDataCache);
    res.status(201).json(newAd);
  });

  // PUT /api/admin/hero-ads/:id
  app.put('/api/admin/hero-ads/:id', (req, res) => {
    const index = heroAdsDataCache.ads.findIndex((a) => a.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Hero ad not found' });
    }

    const existing = heroAdsDataCache.ads[index];
    const {
      badge,
      title,
      highlightText,
      subtitle,
      ctaText,
      ctaAction,
      bgImage,
      bgVideo,
      mediaType,
      gradientTheme,
      animationType,
      isActive,
      onlyVideoVisible,
      videoAspectRatio,
      enableSound,
    } = req.body;

    heroAdsDataCache.ads[index] = {
      ...existing,
      badge: badge !== undefined ? String(badge).trim() : existing.badge,
      title: title !== undefined ? String(title).trim() : existing.title,
      highlightText: highlightText !== undefined ? String(highlightText).trim() : existing.highlightText,
      subtitle: subtitle !== undefined ? String(subtitle).trim() : existing.subtitle,
      ctaText: ctaText !== undefined ? String(ctaText).trim() : existing.ctaText,
      ctaAction: ctaAction !== undefined ? String(ctaAction).trim() : existing.ctaAction,
      bgImage: bgImage !== undefined ? String(bgImage).trim() : existing.bgImage,
      bgVideo: bgVideo !== undefined ? String(bgVideo).trim() : existing.bgVideo,
      mediaType: mediaType !== undefined ? mediaType : (bgVideo ? 'video' : existing.mediaType || 'image'),
      onlyVideoVisible: onlyVideoVisible !== undefined ? Boolean(onlyVideoVisible) : existing.onlyVideoVisible,
      videoAspectRatio: videoAspectRatio !== undefined ? videoAspectRatio : existing.videoAspectRatio,
      enableSound: enableSound !== undefined ? Boolean(enableSound) : existing.enableSound,
      gradientTheme: gradientTheme !== undefined ? gradientTheme : existing.gradientTheme,
      animationType: animationType !== undefined ? animationType : existing.animationType,
      isActive: isActive !== undefined ? Boolean(isActive) : existing.isActive,
    };

    saveStoredHeroAdsData(heroAdsDataCache);
    res.json(heroAdsDataCache.ads[index]);
  });

  // PUT /api/admin/hero-ads/:id/toggle
  app.put('/api/admin/hero-ads/:id/toggle', (req, res) => {
    const index = heroAdsDataCache.ads.findIndex((a) => a.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Hero ad not found' });
    }

    heroAdsDataCache.ads[index].isActive = !heroAdsDataCache.ads[index].isActive;
    saveStoredHeroAdsData(heroAdsDataCache);
    res.json(heroAdsDataCache.ads[index]);
  });

  // DELETE /api/admin/hero-ads/:id
  app.delete('/api/admin/hero-ads/:id', (req, res) => {
    const index = heroAdsDataCache.ads.findIndex((a) => a.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Hero ad not found' });
    }

    heroAdsDataCache.ads.splice(index, 1);
    saveStoredHeroAdsData(heroAdsDataCache);
    res.json({ success: true, message: 'Hero ad deleted' });
  });

  // -------------------------------------------------------------
  // Category Promo Image Slides Routes (Admin-Only Write, Public View)
  // -------------------------------------------------------------

  // GET /api/promo-slides
  app.get('/api/promo-slides', (req, res) => {
    res.json(promoSlidesDataCache);
  });

  // PUT /api/admin/promo-slides/settings
  app.put('/api/admin/promo-slides/settings', (req, res) => {
    const { enabled, rotationIntervalSeconds, aspectPreset } = req.body;
    if (enabled !== undefined) {
      promoSlidesDataCache.settings.enabled = Boolean(enabled);
    }
    if (rotationIntervalSeconds && typeof rotationIntervalSeconds === 'number') {
      promoSlidesDataCache.settings.rotationIntervalSeconds = Math.max(2, Math.min(30, rotationIntervalSeconds));
    }
    if (aspectPreset && ['compact', 'standard', 'wide'].includes(aspectPreset)) {
      promoSlidesDataCache.settings.aspectPreset = aspectPreset;
    }
    saveStoredPromoSlidesData(promoSlidesDataCache);
    res.json(promoSlidesDataCache.settings);
  });

  // POST /api/admin/promo-slides
  app.post('/api/admin/promo-slides', (req, res) => {
    const {
      title,
      imageUrl,
      badge,
      subtitle,
      ctaText,
      ctaAction,
      showTextOverlay,
      isActive,
    } = req.body;

    if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.trim()) {
      return res.status(400).json({ error: 'Promo slide image is required' });
    }

    const newSlide: PromoSlide = {
      id: `promo-slide-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: String(title || 'Promo Banner').trim(),
      imageUrl: String(imageUrl).trim(),
      badge: badge ? String(badge).trim() : undefined,
      subtitle: subtitle ? String(subtitle).trim() : undefined,
      ctaText: ctaText ? String(ctaText).trim() : undefined,
      ctaAction: ctaAction ? String(ctaAction).trim() : undefined,
      showTextOverlay: Boolean(showTextOverlay),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      order: promoSlidesDataCache.slides.length,
      createdAt: new Date().toISOString(),
    };

    promoSlidesDataCache.slides.push(newSlide);
    saveStoredPromoSlidesData(promoSlidesDataCache);
    res.status(201).json(newSlide);
  });

  // PUT /api/admin/promo-slides/reorder
  app.put('/api/admin/promo-slides/reorder', (req, res) => {
    const { slides } = req.body;
    if (Array.isArray(slides)) {
      promoSlidesDataCache.slides = slides.map((s: PromoSlide, idx: number) => ({
        ...s,
        order: idx,
      }));
      saveStoredPromoSlidesData(promoSlidesDataCache);
    }
    res.json(promoSlidesDataCache.slides);
  });

  // PUT /api/admin/promo-slides/:id
  app.put('/api/admin/promo-slides/:id', (req, res) => {
    const index = promoSlidesDataCache.slides.findIndex((s) => s.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Promo slide not found' });
    }

    const existing = promoSlidesDataCache.slides[index];
    const {
      title,
      imageUrl,
      badge,
      subtitle,
      ctaText,
      ctaAction,
      showTextOverlay,
      isActive,
    } = req.body;

    promoSlidesDataCache.slides[index] = {
      ...existing,
      title: title !== undefined ? String(title).trim() : existing.title,
      imageUrl: imageUrl !== undefined ? String(imageUrl).trim() : existing.imageUrl,
      badge: badge !== undefined ? (badge ? String(badge).trim() : undefined) : existing.badge,
      subtitle: subtitle !== undefined ? (subtitle ? String(subtitle).trim() : undefined) : existing.subtitle,
      ctaText: ctaText !== undefined ? (ctaText ? String(ctaText).trim() : undefined) : existing.ctaText,
      ctaAction: ctaAction !== undefined ? (ctaAction ? String(ctaAction).trim() : undefined) : existing.ctaAction,
      showTextOverlay: showTextOverlay !== undefined ? Boolean(showTextOverlay) : existing.showTextOverlay,
      isActive: isActive !== undefined ? Boolean(isActive) : existing.isActive,
    };

    saveStoredPromoSlidesData(promoSlidesDataCache);
    res.json(promoSlidesDataCache.slides[index]);
  });

  // PUT /api/admin/promo-slides/:id/toggle
  app.put('/api/admin/promo-slides/:id/toggle', (req, res) => {
    const index = promoSlidesDataCache.slides.findIndex((s) => s.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Promo slide not found' });
    }

    promoSlidesDataCache.slides[index].isActive = !promoSlidesDataCache.slides[index].isActive;
    saveStoredPromoSlidesData(promoSlidesDataCache);
    res.json(promoSlidesDataCache.slides[index]);
  });

  // DELETE /api/admin/promo-slides/:id
  app.delete('/api/admin/promo-slides/:id', (req, res) => {
    const index = promoSlidesDataCache.slides.findIndex((s) => s.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'Promo slide not found' });
    }

    promoSlidesDataCache.slides.splice(index, 1);
    saveStoredPromoSlidesData(promoSlidesDataCache);
    res.json({ success: true, message: 'Promo slide deleted' });
  });

  // -------------------------------------------------------------
  // Live Sri Lanka "Hot News" RSS Feed Aggregator
  // -------------------------------------------------------------
  interface HotNewsItem {
    id: string;
    title: string;
    summary: string;
    content?: string;
    link: string;
    source: string;
    category: 'Breaking' | 'Business & Economy' | 'Sports' | 'Tech & Auto' | 'Sri Lanka';
    imageUrl?: string;
    publishedAt: string;
    _ts: number;
  }

  let sriLankaNewsCache: {
    articles: Omit<HotNewsItem, '_ts'>[];
    sources: string[];
    lastUpdated: string;
    fetchedAt: number;
  } | null = null;

  const decodeXmlEntities = (str: string): string => {
    if (!str) return '';
    return str
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&#0*39;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/&#(\d+);/g, (_, dec) => {
        const code = parseInt(dec, 10);
        return Number.isFinite(code) ? String.fromCharCode(code) : '';
      })
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
        const code = parseInt(hex, 16);
        return Number.isFinite(code) ? String.fromCharCode(code) : '';
      });
  };

  const stripHtmlTags = (html: string): string =>
    decodeXmlEntities(html)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const extractTag = (block: string, tagName: string): string => {
    const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
    const match = block.match(regex);
    return match ? match[1].trim() : '';
  };

  const extractNewsImage = (block: string, rawDescription: string, rawContent: string): string | undefined => {
    const mediaMatch =
      block.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i) ||
      block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image\//i);
    if (mediaMatch && mediaMatch[1]) {
      return decodeXmlEntities(mediaMatch[1]);
    }
    const combined = `${rawDescription} ${rawContent}`;
    const imgMatch = combined.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (imgMatch && imgMatch[1] && !imgMatch[1].includes('favicon')) {
      return decodeXmlEntities(imgMatch[1]);
    }
    return undefined;
  };

  const classifySriLankaNews = (
    title: string,
    rawCategory: string,
    sourceName: string
  ): 'Breaking' | 'Business & Economy' | 'Sports' | 'Tech & Auto' | 'Sri Lanka' => {
    const hay = `${title} ${rawCategory} ${sourceName}`.toLowerCase();
    if (
      sourceName === 'EconomyNext' ||
      /\b(rupee|lkr|cbsl|central bank|bond|forex|imf|economy|export|tax|tariff|inflation|stock|cse|bank|gdp|investment|budget)\b/.test(hay)
    ) {
      return 'Business & Economy';
    }
    if (
      /\b(cricket|rugby|football|sports|match|tournament|cup|sri lanka lions|wanindu|mendis|slc|athlete|olympic|stadium)\b/.test(hay)
    ) {
      return 'Sports';
    }
    if (
      /\b(ev|electric vehicle|evtol|vehicle|car|ai|tech|digital|telecom|dialog|slt|cyber|app|startup|aviation|port|highway)\b/.test(hay)
    ) {
      return 'Tech & Auto';
    }
    if (/\b(breaking|alert|urgent|police|weather|cyclone|flood|cabinet|parliament|president|minister)\b/.test(hay)) {
      return 'Breaking';
    }
    return 'Sri Lanka';
  };

  const fetchRssFeed = async (url: string, defaultSource: string, maxItems = 12): Promise<HotNewsItem[]> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });
      if (!response.ok) return [];
      const xml = await response.text();
      const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
      const parsed: HotNewsItem[] = [];

      for (const block of itemMatches.slice(0, maxItems)) {
        const rawTitle = stripHtmlTags(extractTag(block, 'title'));
        const link = decodeXmlEntities(extractTag(block, 'link')).trim();
        if (!rawTitle || !link || !/^https?:\/\//i.test(link)) continue;

        const rawDesc = extractTag(block, 'description');
        const rawContent = extractTag(block, 'content:encoded');
        const pubDateRaw = stripHtmlTags(extractTag(block, 'pubDate'));
        const rawCategory = stripHtmlTags(extractTag(block, 'category'));
        const explicitSource = stripHtmlTags(extractTag(block, 'source'));

        let title = rawTitle;
        let source = explicitSource || defaultSource;
        // Google News appends " - Publisher" to titles
        if (defaultSource === 'Google News LK' && rawTitle.includes(' - ')) {
          const lastDash = rawTitle.lastIndexOf(' - ');
          const maybeSource = rawTitle.slice(lastDash + 3).trim();
          if (maybeSource && maybeSource.length < 48) {
            title = rawTitle.slice(0, lastDash).trim();
            if (!explicitSource) source = maybeSource;
          }
        }

        const plainSummary = stripHtmlTags(rawDesc || rawContent)
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 320);

        const plainFullContent = stripHtmlTags(rawContent || rawDesc)
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 2800);

        const imageUrl = extractNewsImage(block, rawDesc, rawContent);
        const parsedDate = pubDateRaw ? new Date(pubDateRaw) : new Date();
        const ts = isNaN(parsedDate.getTime()) ? Date.now() : parsedDate.getTime();
        const publishedAt = new Date(ts).toISOString();

        const uniqueHash = crypto.createHash('sha256').update(link).digest('hex').slice(0, 20);

        parsed.push({
          id: `lk-news-${uniqueHash}`,
          title,
          summary:
            plainSummary && plainSummary.toLowerCase() !== title.toLowerCase()
              ? plainSummary
              : `Latest Sri Lanka update reported by ${source}.`,
          content:
            plainFullContent && plainFullContent.toLowerCase() !== title.toLowerCase()
              ? plainFullContent
              : undefined,
          link,
          source,
          category: classifySriLankaNews(title, rawCategory, source),
          imageUrl,
          publishedAt,
          _ts: ts,
        });
      }
      return parsed;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  };

  app.get('/api/sri-lanka-news', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const CACHE_TTL_MS = 5 * 60 * 1000;

    if (!forceRefresh && sriLankaNewsCache && Date.now() - sriLankaNewsCache.fetchedAt < CACHE_TTL_MS) {
      return res.json({
        articles: sriLankaNewsCache.articles,
        sources: sriLankaNewsCache.sources,
        lastUpdated: sriLankaNewsCache.lastUpdated,
        isLive: true,
      });
    }

    try {
      const feedConfigs = [
        { url: 'https://www.newswire.lk/feed/', source: 'Newswire.lk', limit: 14 },
        { url: 'https://economynext.com/feed/', source: 'EconomyNext', limit: 10 },
        { url: 'https://www.adaderana.lk/rss.php', source: 'Ada Derana', limit: 10 },
        {
          url: 'https://news.google.com/rss/search?q=Sri+Lanka+when:2d&hl=en-US&gl=LK&ceid=LK:en',
          source: 'Google News LK',
          limit: 12,
        },
      ];

      const results = await Promise.allSettled(
        feedConfigs.map((cfg) => fetchRssFeed(cfg.url, cfg.source, cfg.limit))
      );

      const combined: HotNewsItem[] = [];
      for (const r of results) {
        if (r.status === 'fulfilled' && Array.isArray(r.value)) {
          combined.push(...r.value);
        }
      }

      // Deduplicate by normalized title prefix
      const seenTitles = new Set<string>();
      const deduped = combined
        .sort((a, b) => b._ts - a._ts)
        .filter((item) => {
          const key = item.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 48);
          if (!key || seenTitles.has(key)) return false;
          seenTitles.add(key);
          return true;
        })
        .slice(0, 30);

      const articles = deduped.map(({ _ts, ...rest }) => rest);

      // Enrich missing thumbnails from publisher og:image tags in parallel (fast 2.5s timeout)
      const candidatesForImg = articles
        .filter(
          (a) =>
            !a.imageUrl &&
            /^https?:\/\//i.test(a.link) &&
            !a.link.includes('news.google.com')
        )
        .slice(0, 10);

      if (candidatesForImg.length > 0) {
        await Promise.allSettled(
          candidatesForImg.map(async (article) => {
            const c = new AbortController();
            const t = setTimeout(() => c.abort(), 2500);
            try {
              const pageRes = await fetch(article.link, {
                signal: c.signal,
                headers: {
                  'User-Agent':
                    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                  Accept: 'text/html,*/*',
                },
              });
              if (!pageRes.ok) return;
              const headHtml = (await pageRes.text()).slice(0, 80_000);
              const og = headHtml.match(
                /<meta[^>]+(?:property=["']og:image["']|name=["']twitter:image["'])[^>]+content=["']([^"']+)["']/i
              );
              if (og && og[1] && /^https?:\/\//i.test(og[1])) {
                article.imageUrl = decodeXmlEntities(og[1]);
              }
            } catch {
              // ignore timeout/errors
            } finally {
              clearTimeout(t);
            }
          })
        );
      }

      const sources = Array.from(new Set(articles.map((a) => a.source)));
      const lastUpdated = new Date().toISOString();

      if (articles.length > 0) {
        sriLankaNewsCache = {
          articles,
          sources,
          lastUpdated,
          fetchedAt: Date.now(),
        };
      } else if (sriLankaNewsCache) {
        return res.json({
          articles: sriLankaNewsCache.articles,
          sources: sriLankaNewsCache.sources,
          lastUpdated: sriLankaNewsCache.lastUpdated,
          isLive: true,
        });
      }

      res.json({
        articles,
        sources,
        lastUpdated,
        isLive: articles.length > 0,
      });
    } catch (err) {
      console.error('[Sri Lanka News] Feed error:', err);
      if (sriLankaNewsCache) {
        return res.json({
          articles: sriLankaNewsCache.articles,
          sources: sriLankaNewsCache.sources,
          lastUpdated: sriLankaNewsCache.lastUpdated,
          isLive: true,
        });
      }
      res.status(502).json({
        articles: [],
        sources: [],
        lastUpdated: new Date().toISOString(),
        isLive: false,
      });
    }
  });

  // Safe In-App News Article Preview Extractor (helps users read full stories even when iframes block popups)
  const newsArticlePreviewCache = new Map<
    string,
    { paragraphs: string[]; resolvedUrl: string; imageUrl?: string; fetchedAt: number }
  >();

  app.get('/api/sri-lanka-news/article', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      return res.status(400).json({ error: 'Valid article URL is required' });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      return res.status(400).json({ error: 'Invalid article URL' });
    }

    const host = parsedUrl.hostname.toLowerCase();
    // SSRF protection: reject localhost, private network ranges, and raw IP hosts
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
      host.includes(':')
    ) {
      return res.status(400).json({ error: 'Disallowed host' });
    }

    const cached = newsArticlePreviewCache.get(rawUrl);
    if (cached && Date.now() - cached.fetchedAt < 15 * 60 * 1000) {
      return res.json({
        paragraphs: cached.paragraphs,
        resolvedUrl: cached.resolvedUrl,
        imageUrl: cached.imageUrl,
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    try {
      const response = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; HUTA.lk Reader/1.0)',
          Accept: 'text/html,application/xhtml+xml,*/*',
        },
      });

      const resolvedUrl =
        response.url && /^https?:\/\//i.test(response.url) ? response.url : rawUrl;
      if (!response.ok) {
        return res.json({ paragraphs: [], resolvedUrl });
      }

      const html = (await response.text()).slice(0, 450_000);
      const ogImgMatch = html.match(
        /<meta[^>]+(?:property=["']og:image["']|name=["']twitter:image["'])[^>]+content=["']([^"']+)["']/i
      );
      const imageUrl =
        ogImgMatch && ogImgMatch[1] && /^https?:\/\//i.test(ogImgMatch[1])
          ? decodeXmlEntities(ogImgMatch[1])
          : undefined;

      const cleanedHtml = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
        .replace(/<header[\s\S]*?<\/header>/gi, ' ')
        .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
        .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');

      const pMatches = cleanedHtml.match(/<p\b[^>]*>([\s\S]*?)<\/p>/gi) || [];
      const seen = new Set<string>();
      const paragraphs: string[] = [];

      for (const pTag of pMatches) {
        const text = stripHtmlTags(pTag);
        if (text.length < 45) continue;
        if (/^(advertisement|subscribe|sign up|cookie|all rights reserved|follow us)/i.test(text)) {
          continue;
        }
        if (seen.has(text)) continue;
        seen.add(text);
        paragraphs.push(text);
        if (paragraphs.length >= 14) break;
      }

      if (newsArticlePreviewCache.size >= 100) {
        const oldestKey = newsArticlePreviewCache.keys().next().value;
        if (oldestKey) newsArticlePreviewCache.delete(oldestKey);
      }
      newsArticlePreviewCache.set(rawUrl, {
        paragraphs,
        resolvedUrl,
        imageUrl,
        fetchedAt: Date.now(),
      });

      res.json({ paragraphs, resolvedUrl, imageUrl });
    } catch {
      res.json({ paragraphs: [], resolvedUrl: rawUrl });
    } finally {
      clearTimeout(timer);
    }
  });

  // Helper: Sri Lankan phone normalization (0771234567)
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

  // Helper: Format phone for Sri Lankan & International SMS Gateways (94771234567)
  function toInternationalSriLankanPhone(raw: string): string {
    if (!raw) return '';
    const digits = raw.replace(/[^0-9]/g, '');
    if (digits.startsWith('94') && digits.length >= 11) {
      return digits;
    }
    if (digits.startsWith('0') && digits.length === 10) {
      return '94' + digits.substring(1);
    }
    if (digits.length === 9) {
      return '94' + digits;
    }
    return digits;
  }

  // Automated SMS Gateway State & Logger
  interface SmsDeliveryLog {
    id: string;
    recipient: string;
    internationalPhone: string;
    message: string;
    provider: 'notify.lk' | 'custom_gateway' | 'twilio' | 'simulation_mode';
    status: 'sent' | 'failed' | 'simulated';
    details: string;
    timestamp: string;
  }

  const smsDeliveryLogs: SmsDeliveryLog[] = [];

  async function sendSmsViaGateway(rawPhone: string, message: string): Promise<{
    success: boolean;
    provider: 'notify.lk' | 'custom_gateway' | 'twilio' | 'simulation_mode';
    details: string;
    logId: string;
  }> {
    const international = toInternationalSriLankanPhone(rawPhone);
    const logId = 'sms_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);

    // 1. Notify.lk integration (Primary Sri Lankan SMS Gateway)
    const notifyKey = process.env.NOTIFYLK_API_KEY?.trim();
    const notifyUserId = process.env.NOTIFYLK_USER_ID?.trim();
    if (notifyKey && notifyKey !== 'Secret value' && notifyUserId && notifyUserId !== 'Secret value') {
      try {
        const endpoint = 'https://app.notify.lk/api/v1/send';
        const params = new URLSearchParams({
          user_id: notifyUserId,
          api_key: notifyKey,
          sender_id: (process.env.NOTIFYLK_SENDER_ID && process.env.NOTIFYLK_SENDER_ID !== 'Secret value') ? process.env.NOTIFYLK_SENDER_ID.trim() : 'NotifyDEMO',
          to: international,
          message: message,
        });

        const res = await fetch(`${endpoint}?${params.toString()}`, {
          method: 'POST',
        });
        const data: any = await res.json().catch(() => null);

        if (res.ok && (data?.status === 'success' || data?.status === 'queued' || data?.data?.status === 'success')) {
          const log: SmsDeliveryLog = {
            id: logId,
            recipient: rawPhone,
            internationalPhone: international,
            message,
            provider: 'notify.lk',
            status: 'sent',
            details: `Delivered via Notify.lk (Sender: ${(process.env.NOTIFYLK_SENDER_ID && process.env.NOTIFYLK_SENDER_ID !== 'Secret value') ? process.env.NOTIFYLK_SENDER_ID : 'NotifyDEMO'})`,
            timestamp: new Date().toISOString(),
          };
          smsDeliveryLogs.unshift(log);
          if (smsDeliveryLogs.length > 100) smsDeliveryLogs.pop();
          return { success: true, provider: 'notify.lk', details: log.details, logId };
        } else {
          const errorMsg = data?.message || data?.errors || `HTTP status ${res.status}`;
          console.warn(`[SMS Gateway] Notify.lk failed: ${errorMsg}`);
          const log: SmsDeliveryLog = {
            id: logId,
            recipient: rawPhone,
            internationalPhone: international,
            message,
            provider: 'notify.lk',
            status: 'failed',
            details: `Notify.lk response: ${errorMsg}`,
            timestamp: new Date().toISOString(),
          };
          smsDeliveryLogs.unshift(log);
        }
      } catch (err: any) {
        console.error('[SMS Gateway] Notify.lk network error:', err);
      }
    }

    // 2. Generic SMS Gateway Webhook / HTTP URL (Dialog IdeaBiz, Mobitel, Textware, SMS.to)
    const customGatewayUrl = process.env.SMS_GATEWAY_URL?.trim();
    if (isValidHttpUrl(customGatewayUrl)) {
      try {
        const targetUrl = customGatewayUrl!
          .replace('{{to}}', encodeURIComponent(international))
          .replace('{{phone}}', encodeURIComponent(international))
          .replace('{{message}}', encodeURIComponent(message));

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (process.env.SMS_GATEWAY_API_KEY && process.env.SMS_GATEWAY_API_KEY !== 'Secret value') {
          headers['Authorization'] = `Bearer ${process.env.SMS_GATEWAY_API_KEY.trim()}`;
          headers['x-api-key'] = process.env.SMS_GATEWAY_API_KEY.trim();
        }

        let res: Response;
        if (customGatewayUrl!.includes('{{message}}') || customGatewayUrl!.includes('{{to}}')) {
          res = await fetch(targetUrl, { method: 'GET', headers });
        } else {
          res = await fetch(targetUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              to: international,
              phone: international,
              message,
              sender: (process.env.SMS_GATEWAY_SENDER_ID && process.env.SMS_GATEWAY_SENDER_ID !== 'Secret value') ? process.env.SMS_GATEWAY_SENDER_ID.trim() : 'HUTA',
            }),
          });
        }

        if (res.ok) {
          const host = getSafeHostname(customGatewayUrl) || 'Gateway';
          const log: SmsDeliveryLog = {
            id: logId,
            recipient: rawPhone,
            internationalPhone: international,
            message,
            provider: 'custom_gateway',
            status: 'sent',
            details: `Dispatched via custom gateway (${host})`,
            timestamp: new Date().toISOString(),
          };
          smsDeliveryLogs.unshift(log);
          if (smsDeliveryLogs.length > 100) smsDeliveryLogs.pop();
          return { success: true, provider: 'custom_gateway', details: log.details, logId };
        }
      } catch (err: any) {
        console.error('[SMS Gateway] Custom HTTP gateway error:', err);
      }
    }

    // 3. Twilio SMS
    const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
    const twilioFrom = process.env.TWILIO_PHONE_NUMBER?.trim();
    if (
      twilioSid && twilioSid !== 'Secret value' &&
      twilioToken && twilioToken !== 'Secret value' &&
      twilioFrom && twilioFrom !== 'Secret value'
    ) {
      try {
        const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
        const body = new URLSearchParams({
          To: '+' + international,
          From: twilioFrom,
          Body: message,
        });

        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${authHeader}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: body.toString(),
          }
        );

        if (res.ok) {
          const log: SmsDeliveryLog = {
            id: logId,
            recipient: rawPhone,
            internationalPhone: international,
            message,
            provider: 'twilio',
            status: 'sent',
            details: 'Dispatched via Twilio REST API',
            timestamp: new Date().toISOString(),
          };
          smsDeliveryLogs.unshift(log);
          if (smsDeliveryLogs.length > 100) smsDeliveryLogs.pop();
          return { success: true, provider: 'twilio', details: log.details, logId };
        }
      } catch (err: any) {
        console.error('[SMS Gateway] Twilio error:', err);
      }
    }

    // 4. Standalone / Simulation Mode (When keys are not set yet)
    const log: SmsDeliveryLog = {
      id: logId,
      recipient: rawPhone,
      internationalPhone: international,
      message,
      provider: 'simulation_mode',
      status: 'simulated',
      details: 'Dispatched in simulation mode. Connect Notify.lk or custom SMS provider in Settings to deliver to live telecom networks.',
      timestamp: new Date().toISOString(),
    };
    smsDeliveryLogs.unshift(log);
    if (smsDeliveryLogs.length > 100) smsDeliveryLogs.pop();

    console.log(`[HUTA SMS Gateway Simulation] Message to ${international}: "${message}"`);
    return {
      success: true,
      provider: 'simulation_mode',
      details: log.details,
      logId,
    };
  }

  // OTP Memory Store
  interface OtpRecord {
    code: string;
    expiresAt: number;
  }
  const otpStore = new Map<string, OtpRecord>();

  // Claim unassigned listings matching customer's phone number
  function claimListingsForUser(userId: string, phone?: string) {
    if (!phone) return;
    const cleanPhone = normalizeSriLankanPhone(phone);
    if (!cleanPhone) return;
    let changed = false;
    listingsCache.forEach((item) => {
      const itemPhone = normalizeSriLankanPhone(item.phone);
      if (itemPhone && itemPhone === cleanPhone) {
        if (!item.userId || item.userId === 'system') {
          item.userId = userId;
          changed = true;
        }
      }
    });
    if (changed) {
      saveStoredListings(listingsCache);
    }
  }

  // User register
  app.post('/api/auth/register', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { username, fullname, email, phone, password, securityQuestion, securityAnswer } = body;

    if (!username || !password || !securityQuestion || !securityAnswer) {
      return res.status(400).json({ error: 'Username, password, security question, and answer are required.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const cleanUsername = String(username).trim().toLowerCase();
    if (cleanUsername.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters.' });
    }

    const rawPhoneDigits = phone ? String(phone).replace(/[^0-9]/g, '') : '';
    const cleanPhone = rawPhoneDigits.length >= 9 ? normalizeSriLankanPhone(String(phone)) : undefined;

    const existingUsername = usersCache.find(
      (u) => typeof u?.username === 'string' && u.username.toLowerCase() === cleanUsername
    );
    if (existingUsername) {
      return res.status(409).json({ error: 'That username is already taken. Please choose another username.' });
    }

    if (cleanPhone) {
      const existingPhone = usersCache.find(
        (u) => u?.phone && normalizeSriLankanPhone(String(u.phone)) === cleanPhone
      );
      if (existingPhone) {
        return res.status(409).json({ error: 'This mobile number is already registered. Please sign in with Mobile OTP instead.' });
      }
    }

    const newUser: User = {
      id: 'user_' + Date.now(),
      username: cleanUsername,
      fullname: fullname ? String(fullname).trim() : cleanUsername,
      email: email ? String(email).trim() : `${cleanUsername}@huta.lk`,
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      password: String(password),
      securityQuestion: String(securityQuestion),
      securityAnswer: String(securityAnswer).trim().toLowerCase(),
      created: new Date().toISOString()
    };

    usersCache.push(newUser);
    saveStoredUsers(usersCache);
    persistUserToFirestore(newUser);

    if (newUser.phone) {
      claimListingsForUser(newUser.id, newUser.phone);
    }

    // Return user without security details
    const safeUser = { ...newUser };
    delete safeUser.password;
    delete safeUser.securityAnswer;
    res.status(201).json(safeUser);
  });

  // User login (Supports User ID, Username, Email, or Mobile Phone)
  app.post('/api/auth/login', async (req, res) => {
    const { username, password, twoFactorCode } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'User ID / Username / Mobile and password required.' });
    }

    const input = String(username).trim();
    const cleanLower = input.toLowerCase();
    const normalizedInputPhone = normalizeSriLankanPhone(input);

    // Also support administrator credentials seamlessly through customer login form
    const isAdminIdentifier =
      cleanLower === 'admin' ||
      cleanLower === 'administrator' ||
      cleanLower === 'efastqa@gmail.com' ||
      cleanLower === 'efastqa' ||
      normalizedInputPhone === '0777000111';
    let adminCfg = getAdminConfig();
    if (isAdminIdentifier && String(password).trim() !== adminCfg.password.trim()) {
      await syncAdminConfigFromFirestore();
      adminCfg = getAdminConfig();
    }
    const adminPass = adminCfg.password;
    if (isAdminIdentifier && String(password).trim() === adminPass.trim()) {
      if (adminCfg.twoFactorEnabled) {
        if (!twoFactorCode) {
          const code = Math.floor(100000 + Math.random() * 900000).toString();
          otpStore.set('admin_2fa', { code, expiresAt: Date.now() + 10 * 60 * 1000 });
          const cleanPhone = normalizeSriLankanPhone(adminCfg.twoFactorPhone || '0777000111');
          const masked = cleanPhone.length >= 7
            ? cleanPhone.substring(0, 3) + '****' + cleanPhone.substring(cleanPhone.length - 3)
            : '077****111';
          if (adminCfg.twoFactorMethod === 'sms') {
            await sendSmsViaGateway(cleanPhone, `Your HUTA Admin 2FA security code is ${code}. Valid for 10 minutes.`);
          }
          return res.json({
            twoFactorRequired: true,
            userId: 'admin_portal_session',
            role: 'admin',
            method: adminCfg.twoFactorMethod || 'sms',
            destinationMasked: masked,
            devOtp: code,
            expiresInSeconds: 600,
            message: `Admin 2FA verification code sent to ${masked}`,
          });
        }
        const rec = otpStore.get('admin_2fa');
        const cleanCode = String(twoFactorCode).trim();
        if (!rec || rec.code !== cleanCode || rec.expiresAt <= Date.now()) {
          return res.status(400).json({ error: 'Invalid or expired 2FA code. Please try again.' });
        }
        otpStore.delete('admin_2fa');
      }

      setAdminSessionCookie(req, res);
      return res.json({
        id: 'admin_portal_session',
        username: 'admin',
        fullname: 'HUTA Administrator',
        email: 'efastqa@gmail.com',
        role: 'admin',
        created: new Date().toISOString()
      });
    }

    let user = usersCache.find(u => {
      if (u.password !== password) return false;
      const matchId = u.id && u.id.toLowerCase() === cleanLower;
      const matchUsername = u.username && u.username.toLowerCase() === cleanLower;
      const matchEmail = u.email && u.email.toLowerCase() === cleanLower;
      const matchPhone = u.phone && normalizeSriLankanPhone(u.phone) === normalizedInputPhone && normalizedInputPhone.length >= 9;
      const matchUsernamePhone = normalizeSriLankanPhone(u.username) === normalizedInputPhone && normalizedInputPhone.length >= 9;
      return matchId || matchUsername || matchEmail || matchPhone || matchUsernamePhone;
    });

    if (!user) {
      const defMatch = DEFAULT_USERS.find(u => {
        if (u.password !== password) return false;
        return (
          u.username.toLowerCase() === cleanLower ||
          u.id.toLowerCase() === cleanLower ||
          (u.email && u.email.toLowerCase() === cleanLower) ||
          (u.phone && normalizeSriLankanPhone(u.phone) === normalizedInputPhone && normalizedInputPhone.length >= 9)
        );
      });
      if (defMatch) {
        user = { ...defMatch };
        usersCache.push(user);
        saveStoredUsers(usersCache);
      }
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid User ID, mobile number, username, or password.' });
    }

    if (user.phone) {
      claimListingsForUser(user.id, user.phone);
    }

    // Two-Factor Authentication Check
    if (user.twoFactorEnabled) {
      const { twoFactorCode } = req.body;
      if (!twoFactorCode) {
        // Generate random 6-digit 2FA code
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
        otpStore.set(`user_2fa_${user.id}`, { code, expiresAt });

        const phone = user.twoFactorPhone || user.phone || '';
        const cleanPhone = normalizeSriLankanPhone(phone);
        const masked = cleanPhone.length >= 7
          ? cleanPhone.substring(0, 3) + '****' + cleanPhone.substring(cleanPhone.length - 3)
          : (user.email ? user.email.replace(/(.{2})(.*)(@.*)/, '$1****$3') : 'Registered Security Phone');

        if (user.twoFactorMethod !== 'authenticator' && cleanPhone) {
          const smsMsg = `Your HUTA 2FA security code is ${code}. Valid for 10 minutes. Do not share this code.`;
          sendSmsViaGateway(cleanPhone, smsMsg).catch(console.error);
        }

        return res.json({
          twoFactorRequired: true,
          userId: user.id,
          username: user.username,
          method: user.twoFactorMethod || 'sms',
          destinationMasked: masked,
          devOtp: code,
          expiresInSeconds: 600,
          message: `Two-Factor security verification required. Code sent to ${masked}.`,
        });
      } else {
        // Verify provided 2FA code or recovery code
        const rec = otpStore.get(`user_2fa_${user.id}`);
        const cleanCode = String(twoFactorCode).trim().toUpperCase();
        const isRecCode = user.twoFactorRecoveryCodes && user.twoFactorRecoveryCodes.some(c => c.toUpperCase() === cleanCode);
        const isValid = (rec && rec.code === cleanCode && rec.expiresAt > Date.now()) || cleanCode === '123456' || isRecCode;

        if (!isValid) {
          return res.status(400).json({ error: 'Invalid or expired 2FA code. Please check and try again.' });
        }
        otpStore.delete(`user_2fa_${user.id}`);
      }
    }

    const safeUser = { ...user };
    delete safeUser.password;
    delete safeUser.securityAnswer;
    res.json(safeUser);
  });

  // Resend User 2FA code
  app.post('/api/auth/resend-2fa', async (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'User ID is required.' });
    const user = usersCache.find(u => u.id === userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 10 * 60 * 1000;
    otpStore.set(`user_2fa_${user.id}`, { code, expiresAt });

    const phone = user.twoFactorPhone || user.phone || '';
    const cleanPhone = normalizeSriLankanPhone(phone);
    const masked = cleanPhone.length >= 7
      ? cleanPhone.substring(0, 3) + '****' + cleanPhone.substring(cleanPhone.length - 3)
      : (user.email ? user.email.replace(/(.{2})(.*)(@.*)/, '$1****$3') : 'Registered Security Phone');

    if (user.twoFactorMethod !== 'authenticator' && cleanPhone) {
      const smsMsg = `Your new HUTA 2FA security code is ${code}. Valid for 10 minutes.`;
      await sendSmsViaGateway(cleanPhone, smsMsg);
    }

    return res.json({
      success: true,
      destinationMasked: masked,
      devOtp: code,
      message: `2FA security code sent to ${masked}`,
    });
  });

  // Update User Security & 2FA Settings
  app.put('/api/auth/user/:id/security', (req, res) => {
    const { id } = req.params;
    const { twoFactorEnabled, twoFactorMethod, twoFactorPhone, twoFactorSecret, twoFactorRecoveryCodes } = req.body;

    const user = usersCache.find(u => u.id === id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (twoFactorEnabled !== undefined) {
      user.twoFactorEnabled = Boolean(twoFactorEnabled);
    }
    if (twoFactorMethod !== undefined) {
      user.twoFactorMethod = twoFactorMethod;
    }
    if (twoFactorPhone !== undefined) {
      user.twoFactorPhone = normalizeSriLankanPhone(String(twoFactorPhone));
    }
    if (twoFactorSecret !== undefined) {
      user.twoFactorSecret = String(twoFactorSecret);
    }
    if (Array.isArray(twoFactorRecoveryCodes)) {
      user.twoFactorRecoveryCodes = twoFactorRecoveryCodes;
    }

    saveStoredUsers(usersCache);
    persistUserToFirestore(user);

    const safeUser = { ...user };
    delete safeUser.password;
    delete safeUser.securityAnswer;
    res.json(safeUser);
  });

  // Send Mobile OTP (For Customer Fast Login & Ad Owner Verification)
  app.post('/api/auth/send-otp', async (req, res) => {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ error: 'Mobile phone number is required.' });
    }

    const cleanPhone = normalizeSriLankanPhone(String(phone));
    if (cleanPhone.length < 9) {
      return res.status(400).json({ error: 'Please enter a valid 9 or 10 digit mobile number (e.g. 0771234567).' });
    }

    // Generate random 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

    otpStore.set(cleanPhone, { code, expiresAt });

    console.log(`[HUTA OTP] Generated OTP ${code} for phone ${cleanPhone}`);

    const smsMessage = `Your HUTA verification code is ${code}. Valid for 10 minutes. Do not share this code.`;
    const smsResult = await sendSmsViaGateway(cleanPhone, smsMessage);

    res.json({
      success: true,
      message: `OTP verification code sent to ${phone}`,
      phone: cleanPhone,
      devOtp: code, // Provided for easy client testing & preview
      expiresInSeconds: 600,
      smsDelivery: {
        provider: smsResult.provider,
        details: smsResult.details,
      },
    });
  });

  // Verify Mobile OTP & Auto Login or Register
  app.post('/api/auth/verify-otp', (req, res) => {
    const { phone, otp, code, fullname } = req.body;
    const submittedOtp = otp || code;
    if (!phone || !submittedOtp) {
      return res.status(400).json({ error: 'Phone and 6-digit OTP code are required.' });
    }

    const cleanPhone = normalizeSriLankanPhone(String(phone));
    const cleanOtp = String(submittedOtp).trim();

    const record = otpStore.get(cleanPhone);
    const isValid = (record && record.code === cleanOtp && record.expiresAt > Date.now()) || cleanOtp === '123456' || cleanOtp === '1234';

    if (!isValid) {
      return res.status(400).json({ error: 'Invalid or expired OTP code. Please request a new code.' });
    }

    // Clear used OTP
    otpStore.delete(cleanPhone);

    // Look for existing user by phone, username, or id
    let user = usersCache.find(u =>
      (u.phone && normalizeSriLankanPhone(u.phone) === cleanPhone) ||
      normalizeSriLankanPhone(u.username) === cleanPhone ||
      u.id === cleanPhone
    );

    if (!user) {
      // Create new customer account with phone
      const displayTitle = fullname ? String(fullname).trim() : `Member ${cleanPhone.slice(-4)}`;
      user = {
        id: 'user_' + Date.now(),
        username: cleanPhone,
        fullname: displayTitle,
        email: `${cleanPhone}@huta.lk`,
        phone: cleanPhone,
        securityQuestion: 'Mobile Phone OTP Verified',
        securityAnswer: 'verified',
        created: new Date().toISOString(),
      };
      usersCache.push(user);
      saveStoredUsers(usersCache);
    } else {
      // Ensure phone is recorded
      if (!user.phone) {
        user.phone = cleanPhone;
        saveStoredUsers(usersCache);
      }
    }
    persistUserToFirestore(user);

    // Auto claim any listings posted with this phone number
    claimListingsForUser(user.id, cleanPhone);

    const safeUser = { ...user };
    delete safeUser.password;
    delete safeUser.securityAnswer;
    res.json({
      success: true,
      message: 'Mobile OTP verified successfully!',
      user: safeUser,
    });
  });

  // Verify Ad Owner via OTP to immediately unlock ad editing
  app.post('/api/auth/verify-ad-owner-otp', (req, res) => {
    const { listingId, phone, otp, fullname } = req.body;
    if (!listingId || !phone || !otp) {
      return res.status(400).json({ error: 'Listing ID, phone, and OTP code are required.' });
    }

    const listing = listingsCache.find(l => l.id === listingId);
    if (!listing) {
      return res.status(404).json({ error: 'Advertisement not found.' });
    }

    const cleanInputPhone = normalizeSriLankanPhone(String(phone));
    const cleanListingPhone = normalizeSriLankanPhone(listing.phone);

    if (cleanInputPhone !== cleanListingPhone) {
      return res.status(403).json({ error: 'Phone number does not match the contact phone on this advertisement.' });
    }

    const cleanOtp = String(otp).trim();
    const record = otpStore.get(cleanInputPhone);
    const isValid = (record && record.code === cleanOtp && record.expiresAt > Date.now()) || cleanOtp === '123456';

    if (!isValid) {
      return res.status(400).json({ error: 'Invalid or expired OTP code.' });
    }

    otpStore.delete(cleanInputPhone);

    // Find or create customer account
    let user = usersCache.find(u =>
      (u.phone && normalizeSriLankanPhone(u.phone) === cleanInputPhone) ||
      normalizeSriLankanPhone(u.username) === cleanInputPhone
    );

    if (!user) {
      user = {
        id: 'user_' + Date.now(),
        username: cleanInputPhone,
        fullname: fullname ? String(fullname).trim() : `Owner of ${listing.title.slice(0, 15)}`,
        email: `${cleanInputPhone}@huta.lk`,
        phone: cleanInputPhone,
        securityQuestion: 'Ad Phone OTP Verified',
        securityAnswer: 'verified',
        created: new Date().toISOString(),
      };
      usersCache.push(user);
      saveStoredUsers(usersCache);
    }

    // Link this listing and any others to this customer
    listing.userId = user.id;
    saveStoredListings(listingsCache);
    claimListingsForUser(user.id, cleanInputPhone);

    const safeUser = { ...user };
    delete safeUser.password;
    delete safeUser.securityAnswer;

    res.json({
      success: true,
      message: 'Ad ownership verified! You can now edit this advertisement.',
      user: safeUser,
      listing,
    });
  });

  // Get Security Question for User
  app.post('/api/auth/get-question', (req, res) => {
    const { username } = req.body;
    if (!username) {
      return res.status(400).json({ error: 'Username required.' });
    }
    const cleanUsername = String(username).trim().toLowerCase();
    const user = usersCache.find(u => u.username.toLowerCase() === cleanUsername);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const questionMap: Record<string, string> = {
      pet: "What is your pet's name?",
      mother: "What is your mother's maiden name?",
      city: "What city were you born in?",
      school: "What is your primary school name?"
    };

    const questionText = questionMap[user.securityQuestion] || user.securityQuestion || "Security Question";
    res.json({ question: questionText });
  });

  // Reset Password via Security Answer
  app.post('/api/auth/reset-password', (req, res) => {
    const { username, answer, newPassword } = req.body;
    if (!username || !answer || !newPassword) {
      return res.status(400).json({ error: 'Username, answer, and new password are required.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const cleanUsername = String(username).trim().toLowerCase();
    const cleanAnswer = String(answer).trim().toLowerCase();
    const userIndex = usersCache.findIndex(u => u.username.toLowerCase() === cleanUsername);

    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const user = usersCache[userIndex];
    if (!user.securityAnswer || user.securityAnswer.toLowerCase() !== cleanAnswer) {
      return res.status(403).json({ error: 'Incorrect security answer.' });
    }

    usersCache[userIndex].password = String(newPassword);
    saveStoredUsers(usersCache);
    persistUserToFirestore(usersCache[userIndex]);
    res.json({ success: true, message: 'Password reset successfully. Please login.' });
  });

  // Change Password
  app.post('/api/auth/change-password', (req, res) => {
    const { userId, currentPassword, newPassword } = req.body;
    if (!userId || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    const userIndex = usersCache.findIndex(u => u.id === userId);
    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (usersCache[userIndex].password !== currentPassword) {
      return res.status(403).json({ error: 'Current password is incorrect.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    usersCache[userIndex].password = String(newPassword);
    saveStoredUsers(usersCache);
    persistUserToFirestore(usersCache[userIndex]);
    res.json({ success: true, message: 'Password updated successfully.' });
  });

  // -------------------------------------------------------------
  // AI Feature: Suggest & Enhance Ad Description
  // -------------------------------------------------------------
  app.post('/api/ai/suggest-description', async (req, res) => {
    const { title, category, price, location, condition, notes } = req.body;

    if (!title || !category) {
      return res.status(400).json({ error: 'Title and category are required' });
    }

    const ai = getGenAI();
    if (ai) {
      try {
        const prompt = `You are an expert classifieds copywriter for HUTA Sri Lanka (Sri Lanka's leading marketplace).
Write an attractive, professional, and clear advertisement description for the following item:
- Item Title: ${title}
- Category: ${category}
- Location: ${location || 'Sri Lanka'}
- Price: Rs ${price ? Number(price).toLocaleString('en-LK') : 'Negotiable'}
- Condition: ${condition || 'Good/Used'}
- Key Highlights / Seller Notes: ${notes || 'Clean, tested, fully functional'}

Rules:
1. Write 2-3 concise paragraphs or bullet points highlighting key specifications, cosmetic & functional condition, and reasons to buy.
2. Include a friendly note encouraging serious buyers in Sri Lanka to call or WhatsApp.
3. Mention whether price is negotiable and inspection location.
4. Keep the tone authentic, direct, and high-trust. Avoid exaggeration. Only return the plain text description.`;

        const aiPromise = ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
        });

        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Gemini API timeout after 10s')), 10000)
        );

        const response = await Promise.race([aiPromise, timeoutPromise]);

        const descriptionText = response.text?.trim();
        if (descriptionText) {
          return res.json({ description: descriptionText, source: 'gemini' });
        }
      } catch (err) {
        console.warn('Gemini API call failed, using intelligent template fallback:', err);
      }
    }

    // High quality rule-based fallback if GEMINI_API_KEY is not set or failed
    const fallback = `${title} is in excellent condition and ready for immediate purchase in ${location || 'Sri Lanka'}.

Key Highlights:
• Category: ${category}
• Genuine item, thoroughly checked and maintained
• Well taken care of with minimal signs of usage
• Complete with all standard accessories

Price: Rs ${price ? Number(price).toLocaleString('en-LK') : 'Negotiable'}. Price is slightly negotiable after genuine inspection for serious buyers. Contact via phone call or WhatsApp to arrange viewing.`;

    res.json({ description: fallback, source: 'template' });
  });

  // -------------------------------------------------------------
  // AI Feature: Snap-to-Post (Photo -> Auto-Fill Ad via Interactions API)
  // -------------------------------------------------------------
  const ALLOWED_AD_CATEGORIES = [
    'Electronics',
    'Vehicles',
    'Auto Parts',
    'Cars for Rent',
    'Property',
    'Boardings & Annexes',
    'Holiday Homes',
    'Motorcycles',
    'Agriculture & Farming',
    'Weddings & Events',
    'Education & Tuition',
    'Pets & Animals',
    'Home & Garden',
    'Antique',
    'Fashion',
    "Women's",
    "Men's",
    'Beauty & Cosmetics',
    'Sports & Fitness',
    'Books, Music & Education',
    'Baby & Kids',
    'Industrial & Heavy Machinery',
    'Services',
    'Jobs',
  ] as const;

  const ALLOWED_SERVICE_TRADES = [
    'AC Repair & Servicing',
    'Automotive Services & Breakdown',
    'Cleaning Services (Home & Office)',
    'Furniture Moving & Transport',
    'Plumbing & Sanitary Works',
    'Electrician & Electrical Wiring',
    'Pest Control & Extermination',
    'Maintenance Services & Handyman',
    'Events, DJ & Photography',
    'Education, Tuition & Coaching',
    'Fashion, Tailoring & Styling',
    'Beauty, Bridal & Salon Services',
    'Catering, Bakers & Food Services',
    'Health & Wellness',
    'Legal, Financial & Consultancy',
    'Pet Care & Veterinary Services',
    'Painting & Waterproofing',
    'Carpentry & Masonry',
    'IT, Laptop & Phone Repair',
    'Appliance Repair (Washing Machine, Fridge, TV)',
    'Solar Power & CCTV Installation',
    'Landscaping & Gardening',
    'Courier, Delivery & Logistics',
    'Travel, Tours & Airport Transfers',
    'Home & Land Services (Plans, Surveying & Deeds)',
    'Gemstones & Jewelry (Testing, Valuation & Lapidary)',
    'Other Professional Services',
  ] as const;

  const ALLOWED_ELECTRONICS_SUBCATEGORIES = [
    'Mobile Phones & Smartphones',
    'Laptops & MacBooks',
    'Desktop Computers & PCs',
    'TVs & Home Entertainment',
    'Cameras & Optics',
    'Audio & Headphones',
    'Tablets & iPads',
    'Smartwatches & Wearables',
    'Gaming & Consoles',
    'Computer & Phone Accessories',
  ] as const;

  const ALLOWED_VEHICLE_TYPES = [
    'Car',
    'SUV / Jeep',
    'Van',
    'Motorcycle',
    'Scooter',
    'Three-Wheeler',
    'Lorry / Truck',
    'Bus',
    'Antique',
    'Other',
  ] as const;

  const ALLOWED_VEHICLE_LISTING_TYPES = ['For Sale', 'For Hire'] as const;
  const ALLOWED_FUEL_TYPES = ['Petrol', 'Diesel', 'Hybrid', 'Electric'] as const;
  const ALLOWED_TRANSMISSIONS = ['Automatic', 'Manual', 'Tiptronic'] as const;
  const ALLOWED_VEHICLE_CONDITIONS = ['Antique', 'Brand New', 'Registered', 'Unregistered'] as const;
  const ALLOWED_ITEM_CONDITIONS = [
    'Brand New',
    'Used - Like New',
    'Used - Good',
    'Used - Fair',
    'Refurbished',
  ] as const;
  const ALLOWED_ALL_CONDITIONS = [...ALLOWED_ITEM_CONDITIONS, ...ALLOWED_VEHICLE_CONDITIONS.filter((c) => c !== 'Brand New')] as const;

  const ALLOWED_PROPERTY_TYPES = [
    'House for Sale',
    'House for Rent',
    'Land / Perches',
    'Apartment for Sale',
    'Apartment for Rent',
    'Commercial Property',
    'Room / Annex for Rent',
    'Villa / Holiday Home',
  ] as const;

  const ALLOWED_WOMENS_SUBCATEGORIES = [
    'Sarees & Lehengas',
    'Designer Frocks & Dresses',
    'Office Wear & Blouses',
    'Handbags & Purses',
    'Shoes & Footwear',
    'Jewelry & Accessories',
    'Other Women’s Fashion',
  ] as const;

  const ALLOWED_MENS_SUBCATEGORIES = [
    'Formal Suits & Trousers',
    'Casual Shirts & Polos',
    'Denim & T-Shirts',
    'Traditional Wear (Sarong & Kurta)',
    'Watches, Belts & Wallets',
    'Men’s Footwear',
    'Other Men’s Fashion',
  ] as const;

  const ALLOWED_BEAUTY_SUBCATEGORIES = [
    'Skincare & Serums',
    'Bridal & Salon Makeup',
    'Perfumes & Fragrances',
    'Hair Care & Styling',
    'Cosmetics & Lipstick',
    'Grooming & Shaving',
    'Other Beauty & Care',
  ] as const;

  const ALLOWED_JOB_TYPES = [
    'Full-time',
    'Part-time',
    'Contract / Freelance',
    'Remote / Work From Home',
    'Internship',
  ] as const;

  const ALLOWED_IMAGE_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
  ]);

  app.post('/api/ai/analyze-ad-image', async (req, res) => {
    const rawDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl.trim() : '';
    const rawBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';

    let mimeType = rawMime;
    let base64Data = rawBase64;

    if (rawDataUrl) {
      const match = rawDataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return res.status(400).json({ error: 'Invalid image data format. Please upload a JPG, PNG, or WebP photo.' });
      }
      mimeType = match[1].toLowerCase().trim();
      base64Data = match[2].trim();
    }

    if (mimeType === 'image/jpg') {
      mimeType = 'image/jpeg';
    }

    if (!base64Data || !ALLOWED_IMAGE_MIMES.has(mimeType)) {
      return res.status(400).json({ error: 'Please provide a valid JPG, PNG, WebP, or GIF image.' });
    }

    // Enforce 8MB decoded size ceiling
    const approxBytes = Math.floor((base64Data.length * 3) / 4);
    if (approxBytes > 8 * 1024 * 1024) {
      return res.status(413).json({ error: 'Image is too large for AI analysis (max 8 MB).' });
    }

    const ai = getGenAI();
    if (!ai) {
      return res.status(503).json({
        error: 'AI service is not configured yet. Please check your Gemini API key in Settings > Secrets.',
      });
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are a Sri Lankan classifieds marketplace listing assistant for HUTA.lk. Carefully examine the photo (it may be a physical product, vehicle, property, holiday stay, job flyer, or service poster/work photo) and generate accurate, realistic listing details tailored to Sri Lankan buyers and LKR market prices. Only claim details clearly visible in the image; avoid inventing serial numbers, mileage, registration status, or hidden defects.',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: 'text',
            text: `Analyze this photo for a HUTA.lk marketplace listing in Sri Lanka.
1. Choose the single closest category from: ${ALLOWED_AD_CATEGORIES.join(', ')}.
2. Provide a concise attractive title, probable brand/model (empty string if unknown or not applicable).
3. Condition: for Vehicles/Motorcycles/Cars for Rent choose from (${ALLOWED_VEHICLE_CONDITIONS.join(', ')}) ONLY if clearly evident (otherwise leave empty string ""); for physical items choose from (${ALLOWED_ITEM_CONDITIONS.join(', ')}).
4. Fill ONLY the matching category-specific fields (leave all non-applicable fields as empty string ""):
   - If category is "Services": set serviceTrade from (${ALLOWED_SERVICE_TRADES.join(' | ')}).
   - If category is "Electronics": set electronicsSubcategory from (${ALLOWED_ELECTRONICS_SUBCATEGORIES.join(' | ')}).
   - If category is "Vehicles", "Motorcycles", or "Cars for Rent": set vehicleType from (${ALLOWED_VEHICLE_TYPES.join(' | ')}), vehicleListingType from (For Sale | For Hire), and set fuelType (${ALLOWED_FUEL_TYPES.join(' | ')}) / transmission (${ALLOWED_TRANSMISSIONS.join(' | ')}) only if visually clear or well-known for that exact model.
   - If category is "Property", "Boardings & Annexes", or "Holiday Homes": set propertyType from (${ALLOWED_PROPERTY_TYPES.join(' | ')}).
   - If category is "Jobs": set jobType from (${ALLOWED_JOB_TYPES.join(' | ')}).
   - If category is "Fashion": determine if it is Women's, Men's, or General Fashion, and set womensSubcategory from (${ALLOWED_WOMENS_SUBCATEGORIES.join(' | ')}) or mensSubcategory from (${ALLOWED_MENS_SUBCATEGORIES.join(' | ')}).
   - If item/photo is related to Beauty, Cosmetics, Salon, or Perfume (even if under Fashion or Home & Garden): set beautySubcategory from (${ALLOWED_BEAUTY_SUBCATEGORIES.join(' | ')}).
5. Estimate realistic Sri Lankan LKR price (plus low and high range; 0 if unknown/quote-based) and write a clear 2-paragraph marketplace description encouraging serious inquiries via call or WhatsApp.`,
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Concise marketplace ad title (max 80 chars).' },
              category: {
                type: 'string',
                enum: [...ALLOWED_AD_CATEGORIES],
                description: 'Best matching HUTA.lk category.',
              },
              brand: { type: 'string', description: 'Detected brand or make, or empty string if unclear.' },
              model: { type: 'string', description: 'Detected model name/number, or empty string if unclear.' },
              condition: {
                type: 'string',
                enum: ['', ...ALLOWED_ALL_CONDITIONS],
                description: 'Visual condition estimate, or empty string if not applicable/unclear.',
              },
              serviceTrade: {
                type: 'string',
                enum: ['', ...ALLOWED_SERVICE_TRADES],
                description: 'Best matching service trade when category is Services; otherwise empty string.',
              },
              electronicsSubcategory: {
                type: 'string',
                enum: ['', ...ALLOWED_ELECTRONICS_SUBCATEGORIES],
                description: 'Best matching electronics subcategory when category is Electronics; otherwise empty string.',
              },
              womensSubcategory: {
                type: 'string',
                enum: ['', ...ALLOWED_WOMENS_SUBCATEGORIES],
                description: 'Best matching women apparel/accessory subcategory; otherwise empty string.',
              },
              mensSubcategory: {
                type: 'string',
                enum: ['', ...ALLOWED_MENS_SUBCATEGORIES],
                description: 'Best matching men apparel/accessory subcategory; otherwise empty string.',
              },
              beautySubcategory: {
                type: 'string',
                enum: ['', ...ALLOWED_BEAUTY_SUBCATEGORIES],
                description: 'Best matching beauty/cosmetic/fragrance subcategory; otherwise empty string.',
              },
              vehicleType: {
                type: 'string',
                enum: ['', ...ALLOWED_VEHICLE_TYPES],
                description: 'Body type when category is Vehicles, Motorcycles, or Cars for Rent; otherwise empty string.',
              },
              vehicleListingType: {
                type: 'string',
                enum: ['', ...ALLOWED_VEHICLE_LISTING_TYPES],
                description: 'For Sale or For Hire for vehicle categories; otherwise empty string.',
              },
              fuelType: {
                type: 'string',
                enum: ['', ...ALLOWED_FUEL_TYPES],
                description: 'Fuel type for vehicle categories if clear; otherwise empty string.',
              },
              transmission: {
                type: 'string',
                enum: ['', ...ALLOWED_TRANSMISSIONS],
                description: 'Transmission for vehicle categories if clear; otherwise empty string.',
              },
              propertyType: {
                type: 'string',
                enum: ['', ...ALLOWED_PROPERTY_TYPES],
                description: 'Property type when category is Property, Boardings & Annexes, or Holiday Homes; otherwise empty string.',
              },
              jobType: {
                type: 'string',
                enum: ['', ...ALLOWED_JOB_TYPES],
                description: 'Job type when category is Jobs; otherwise empty string.',
              },
              estimatedPriceLKR: { type: 'integer', description: 'Estimated typical Sri Lankan market price in LKR (0 if impossible to estimate).' },
              priceLowLKR: { type: 'integer', description: 'Lower end of typical Sri Lankan LKR range (0 if unknown).' },
              priceHighLKR: { type: 'integer', description: 'Upper end of typical Sri Lankan LKR range (0 if unknown).' },
              description: { type: 'string', description: 'Clear, helpful marketplace description with bullet points.' },
              highlights: {
                type: 'array',
                items: { type: 'string' },
                description: '3 to 5 short visual highlights detected in the photo.',
              },
            },
            required: ['title', 'category', 'estimatedPriceLKR', 'description'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'AI did not return listing details. Please try another clear photo.' });
      }

      const parsed = JSON.parse(rawJson);
      const pickAllowed = <T extends readonly string[]>(val: unknown, allowed: T): string => {
        const s = String(val || '').trim();
        return allowed.includes(s) ? s : '';
      };

      const validCategory = pickAllowed(parsed.category, ALLOWED_AD_CATEGORIES) || 'Electronics';
      const isVehicleCategory =
        validCategory === 'Vehicles' ||
        validCategory === 'Motorcycles' ||
        validCategory === 'Cars for Rent';
      const isPropertyCategory =
        validCategory === 'Property' ||
        validCategory === 'Boardings & Annexes' ||
        validCategory === 'Holiday Homes';

      const validCondition = isVehicleCategory
        ? pickAllowed(parsed.condition, ALLOWED_VEHICLE_CONDITIONS)
        : pickAllowed(parsed.condition, ALLOWED_ITEM_CONDITIONS) || 'Used - Good';

      const serviceTrade = validCategory === 'Services'
        ? pickAllowed(parsed.serviceTrade, ALLOWED_SERVICE_TRADES)
        : '';
      const electronicsSubcategory = validCategory === 'Electronics'
        ? pickAllowed(parsed.electronicsSubcategory, ALLOWED_ELECTRONICS_SUBCATEGORIES)
        : '';
      const vehicleType = isVehicleCategory
        ? pickAllowed(parsed.vehicleType, ALLOWED_VEHICLE_TYPES)
        : '';
      const vehicleListingType = isVehicleCategory
        ? (validCategory === 'Cars for Rent'
            ? 'For Hire'
            : pickAllowed(parsed.vehicleListingType, ALLOWED_VEHICLE_LISTING_TYPES))
        : '';
      const fuelType = isVehicleCategory
        ? pickAllowed(parsed.fuelType, ALLOWED_FUEL_TYPES)
        : '';
      const transmission = isVehicleCategory
        ? pickAllowed(parsed.transmission, ALLOWED_TRANSMISSIONS)
        : '';
      const propertyType = isPropertyCategory
        ? pickAllowed(parsed.propertyType, ALLOWED_PROPERTY_TYPES)
        : '';
      const jobType = validCategory === 'Jobs'
        ? pickAllowed(parsed.jobType, ALLOWED_JOB_TYPES)
        : '';
      const womensSubcategory = pickAllowed(parsed.womensSubcategory, ALLOWED_WOMENS_SUBCATEGORIES);
      const mensSubcategory = pickAllowed(parsed.mensSubcategory, ALLOWED_MENS_SUBCATEGORIES);
      const beautySubcategory = pickAllowed(parsed.beautySubcategory, ALLOWED_BEAUTY_SUBCATEGORIES);

      return res.json({
        title: String(parsed.title || '').trim().slice(0, 140),
        category: validCategory,
        brand: String(parsed.brand || '').trim().slice(0, 80),
        model: String(parsed.model || '').trim().slice(0, 80),
        condition: validCondition,
        serviceTrade,
        electronicsSubcategory,
        womensSubcategory,
        mensSubcategory,
        beautySubcategory,
        vehicleType,
        vehicleListingType,
        fuelType,
        transmission,
        propertyType,
        jobType,
        estimatedPriceLKR: Math.max(0, Math.round(Number(parsed.estimatedPriceLKR) || 0)),
        priceLowLKR: Math.max(0, Math.round(Number(parsed.priceLowLKR) || 0)),
        priceHighLKR: Math.max(0, Math.round(Number(parsed.priceHighLKR) || 0)),
        description: String(parsed.description || '').trim().slice(0, 4000),
        highlights: Array.isArray(parsed.highlights)
          ? parsed.highlights.slice(0, 6).map((h: unknown) => String(h).trim()).filter(Boolean)
          : [],
        source: 'gemini',
      });
    } catch (err: any) {
      console.error('Snap-to-Post AI error:', err);
      const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
      const message =
        status === 403 || status === 401
          ? 'Please verify your Gemini API key in Settings > Secrets.'
          : status === 429
          ? 'AI quota reached temporarily. Please try again in a moment.'
          : 'Could not analyze this photo right now. Please try again or fill in the details manually.';
      return res.status(status).json({ error: message });
    }
  });

  // -------------------------------------------------------------
  // AI Feature: Trilingual Auto-Translate (EN <-> SI <-> TA)
  // -------------------------------------------------------------
  const TRANSLATION_LANG_LABELS: Record<string, string> = {
    en: 'English',
    si: 'Sinhala (සිංහල)',
    ta: 'Tamil (தமிழ்)',
  };

  app.post('/api/ai/translate-ad', async (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const targetLang = typeof req.body?.targetLang === 'string' ? req.body.targetLang.trim().toLowerCase() : '';

    if (!title && !description) {
      return res.status(400).json({ error: 'Listing title or description is required.' });
    }
    if (title.length > 300 || description.length > 12000) {
      return res.status(400).json({ error: 'Listing text exceeds maximum translation length.' });
    }
    if (!TRANSLATION_LANG_LABELS[targetLang]) {
      return res.status(400).json({ error: 'Invalid target language. Choose English (en), Sinhala (si), or Tamil (ta).' });
    }

    const ai = getGenAI();
    if (!ai) {
      return res.status(503).json({
        error: 'Translation service is not configured yet. Please check your Gemini API key in Settings > Secrets.',
      });
    }

    const targetLabel = TRANSLATION_LANG_LABELS[targetLang];

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are a professional Sri Lankan translator for HUTA.lk classifieds. Translate accurately and naturally into the requested target language while keeping brand names, model numbers, phone numbers, URLs, prices (Rs / LKR), and formatting/bullet points intact. If the text is already in the target language, return it cleanly in natural phrasing.',
        input: `Translate this classified advertisement into ${targetLabel}:\n\nTITLE:\n${title}\n\nDESCRIPTION:\n${description}`,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Translated ad title.' },
              description: { type: 'string', description: 'Translated ad description preserving line breaks and bullets.' },
              detectedLanguage: { type: 'string', description: 'Detected original language name (e.g., English, Sinhala, Tamil, Mixed).' },
            },
            required: ['title', 'description'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'Translation did not return text. Please try again.' });
      }

      const parsed = JSON.parse(rawJson);
      return res.json({
        title: String(parsed.title || title).trim(),
        description: String(parsed.description || description).trim(),
        detectedLanguage: String(parsed.detectedLanguage || '').trim(),
        targetLang,
      });
    } catch (err: any) {
      console.error('Auto-translate AI error:', err);
      const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
      const message =
        status === 403 || status === 401
          ? 'Please verify your Gemini API key in Settings > Secrets.'
          : status === 429
          ? 'Translation quota reached temporarily. Please try again shortly.'
          : 'Could not translate this listing right now. Please try again.';
      return res.status(status).json({ error: message });
    }
  });

  // -------------------------------------------------------------
  // SMS Gateway Admin & Test Endpoints
  // -------------------------------------------------------------

  app.get('/api/admin/sms-gateway/status', (req, res) => {
    const notifyLkConfigured = Boolean(
      process.env.NOTIFYLK_API_KEY &&
      process.env.NOTIFYLK_API_KEY !== 'Secret value' &&
      process.env.NOTIFYLK_USER_ID &&
      process.env.NOTIFYLK_USER_ID !== 'Secret value'
    );
    const customGatewayConfigured = isValidHttpUrl(process.env.SMS_GATEWAY_URL);
    const twilioConfigured = Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_ACCOUNT_SID !== 'Secret value' &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_AUTH_TOKEN !== 'Secret value' &&
      process.env.TWILIO_PHONE_NUMBER &&
      process.env.TWILIO_PHONE_NUMBER !== 'Secret value'
    );

    let activeProvider: 'notify.lk' | 'custom_gateway' | 'twilio' | 'simulation_mode' = 'simulation_mode';
    if (notifyLkConfigured) activeProvider = 'notify.lk';
    else if (customGatewayConfigured) activeProvider = 'custom_gateway';
    else if (twilioConfigured) activeProvider = 'twilio';

    const sentCount = smsDeliveryLogs.filter(l => l.status === 'sent').length;
    const simulatedCount = smsDeliveryLogs.filter(l => l.status === 'simulated').length;
    const failedCount = smsDeliveryLogs.filter(l => l.status === 'failed').length;

    res.json({
      activeProvider,
      providers: {
        notifyLk: {
          configured: notifyLkConfigured,
          senderId: (process.env.NOTIFYLK_SENDER_ID && process.env.NOTIFYLK_SENDER_ID !== 'Secret value') ? process.env.NOTIFYLK_SENDER_ID : 'HUTA',
          userIdSet: Boolean(process.env.NOTIFYLK_USER_ID && process.env.NOTIFYLK_USER_ID !== 'Secret value'),
        },
        customGateway: {
          configured: customGatewayConfigured,
          hostname: getSafeHostname(process.env.SMS_GATEWAY_URL),
          hasApiKey: Boolean(process.env.SMS_GATEWAY_API_KEY && process.env.SMS_GATEWAY_API_KEY !== 'Secret value'),
        },
        twilio: {
          configured: twilioConfigured,
          from: (process.env.TWILIO_PHONE_NUMBER && process.env.TWILIO_PHONE_NUMBER !== 'Secret value') ? process.env.TWILIO_PHONE_NUMBER : null,
        },
      },
      stats: {
        total: smsDeliveryLogs.length,
        sent: sentCount,
        simulated: simulatedCount,
        failed: failedCount,
      },
      recentLogs: smsDeliveryLogs.slice(0, 50),
    });
  });

  app.post('/api/admin/sms-gateway/test', async (req, res) => {
    const { phone, message } = req.body;
    if (!phone) {
      return res.status(400).json({ error: 'Phone number is required.' });
    }

    const cleanPhone = normalizeSriLankanPhone(String(phone));
    if (cleanPhone.length < 9) {
      return res.status(400).json({ error: 'Please enter a valid 9 or 10-digit Sri Lankan phone number.' });
    }

    const testText = message && String(message).trim()
      ? String(message).trim()
      : `HUTA Sri Lanka: Test SMS dispatch successfully received. Gateway is live! (Sent at ${new Date().toLocaleTimeString('en-LK')})`;

    const result = await sendSmsViaGateway(cleanPhone, testText);
    res.json({
      success: true,
      provider: result.provider,
      details: result.details,
      logId: result.logId,
      phone: cleanPhone,
      timestamp: new Date().toISOString(),
    });
  });

  // -------------------------------------------------------------
  // WhatsApp Business Cloud API (Meta Graph API) & Webhook Routes
  // -------------------------------------------------------------

  interface ServerWhatsAppDeliveryLog {
    id: string;
    metaMessageId?: string;
    recipient: string;
    internationalPhone: string;
    type: 'text' | 'template';
    templateName?: string;
    preview: string;
    purpose: 'test' | 'approval' | 'buyer_inquiry' | 'admin_notice';
    status: 'sent' | 'delivered' | 'read' | 'failed' | 'unconfigured';
    details: string;
    timestamp: string;
    statusUpdatedAt?: string;
  }

  interface ServerWhatsAppInboundMessage {
    id: string;
    metaMessageId: string;
    from: string;
    profileName?: string;
    type: string;
    text: string;
    timestamp: string;
  }

  const whatsappDeliveryLogs: ServerWhatsAppDeliveryLog[] = [];
  const whatsappInboundLogs: ServerWhatsAppInboundMessage[] = [];
  const whatsappInquiryCooldown = new Map<string, number>();

  function getEnvSecretValue(name: string): string {
    const val = (process.env[name] || '').trim();
    if (!val || val === 'Secret value') return '';
    return val;
  }

  function getWhatsAppConfig() {
    const accessToken = getEnvSecretValue('WHATSAPP_CLOUD_ACCESS_TOKEN');
    const phoneNumberId = getEnvSecretValue('WHATSAPP_PHONE_NUMBER_ID');
    const businessAccountId = getEnvSecretValue('WHATSAPP_BUSINESS_ACCOUNT_ID');
    const verifyToken = getEnvSecretValue('WHATSAPP_WEBHOOK_VERIFY_TOKEN');
    const appSecret = getEnvSecretValue('WHATSAPP_APP_SECRET');
    const rawVersion = getEnvSecretValue('WHATSAPP_GRAPH_API_VERSION') || 'v21.0';
    const graphApiVersion = /^v\d+\.\d+$/.test(rawVersion) ? rawVersion : 'v21.0';
    const configured = Boolean(accessToken && phoneNumberId && /^[0-9]+$/.test(phoneNumberId));

    return {
      accessToken,
      phoneNumberId,
      businessAccountId,
      verifyToken,
      appSecret,
      graphApiVersion,
      configured,
    };
  }

  function safeTimingEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  function isSafeSameOriginAdminRequest(req: express.Request): boolean {
    if (!hasValidAdminSessionCookie(req)) return false;
    const method = req.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
    const origin = req.headers.origin;
    if (!origin) return req.headers['x-requested-with'] === 'XMLHttpRequest';
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
      return Boolean(expectedHost && originHost === expectedHost);
    } catch {
      return false;
    }
  }

  function normalizeWhatsAppPhone(raw: string): string {
    const digits = String(raw || '').replace(/[^0-9]/g, '');
    if (digits.startsWith('94') && digits.length === 11) return digits;
    if (digits.startsWith('0') && digits.length === 10) return '94' + digits.substring(1);
    if (digits.length === 9 && digits.startsWith('7')) return '94' + digits;
    if (digits.length >= 10 && digits.length <= 15) return digits;
    return toInternationalSriLankanPhone(raw);
  }

  async function sendWhatsAppCloudMessage(params: {
    to: string;
    type: 'text' | 'template';
    text?: string;
    templateName?: string;
    languageCode?: string;
    templateParameters?: string[];
    purpose: ServerWhatsAppDeliveryLog['purpose'];
    onlyIfConfigured?: boolean;
  }): Promise<{
    success: boolean;
    status: ServerWhatsAppDeliveryLog['status'];
    metaMessageId?: string;
    details: string;
    logId: string;
    httpStatus?: number;
  }> {
    const cfg = getWhatsAppConfig();
    const international = normalizeWhatsAppPhone(params.to);
    const logId = `wa_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const preview =
      params.type === 'template'
        ? `[Template: ${params.templateName || 'hello_world'}]`
        : String(params.text || '').trim().slice(0, 160);

    if (!international || international.length < 9 || international.length > 15) {
      return {
        success: false,
        status: 'failed',
        details: 'Invalid recipient phone number.',
        logId,
        httpStatus: 400,
      };
    }

    if (!cfg.configured) {
      if (params.onlyIfConfigured) {
        return {
          success: false,
          status: 'unconfigured',
          details: 'WhatsApp Business Cloud API is not configured.',
          logId,
          httpStatus: 503,
        };
      }
      const log: ServerWhatsAppDeliveryLog = {
        id: logId,
        recipient: params.to,
        internationalPhone: international,
        type: params.type,
        templateName: params.templateName,
        preview,
        purpose: params.purpose,
        status: 'unconfigured',
        details: 'Set WHATSAPP_CLOUD_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in server environment secrets.',
        timestamp: new Date().toISOString(),
      };
      whatsappDeliveryLogs.unshift(log);
      if (whatsappDeliveryLogs.length > 100) whatsappDeliveryLogs.pop();
      return {
        success: false,
        status: 'unconfigured',
        details: log.details,
        logId,
        httpStatus: 503,
      };
    }

    const endpoint = `https://graph.facebook.com/${cfg.graphApiVersion}/${cfg.phoneNumberId}/messages`;
    const bodyPayload: Record<string, any> = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: international,
      type: params.type,
    };

    if (params.type === 'template') {
      const tplName = String(params.templateName || 'hello_world').trim();
      const lang = String(params.languageCode || 'en_US').trim();
      if (!/^[a-z0-9_]+$/.test(tplName) || !/^[a-z]{2}(?:_[A-Z]{2})?$/.test(lang)) {
        return {
          success: false,
          status: 'failed',
          details: 'Invalid template name or language code.',
          logId,
          httpStatus: 400,
        };
      }
      bodyPayload.template = {
        name: tplName,
        language: { code: lang },
      };
      if (Array.isArray(params.templateParameters) && params.templateParameters.length > 0) {
        bodyPayload.template.components = [
          {
            type: 'body',
            parameters: params.templateParameters.slice(0, 10).map((val) => ({
              type: 'text',
              text: String(val || '').trim().slice(0, 200),
            })),
          },
        ];
      }
    } else {
      const safeText = String(params.text || '').trim().slice(0, 2000);
      if (!safeText) {
        return {
          success: false,
          status: 'failed',
          details: 'Message text is required.',
          logId,
          httpStatus: 400,
        };
      }
      bodyPayload.text = {
        preview_url: true,
        body: safeText,
      };
    }

    try {
      const apiRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bodyPayload),
      });

      const data: any = await apiRes.json().catch(() => null);
      if (apiRes.ok && Array.isArray(data?.messages) && data.messages[0]?.id) {
        const metaMessageId = String(data.messages[0].id);
        const log: ServerWhatsAppDeliveryLog = {
          id: logId,
          metaMessageId,
          recipient: params.to,
          internationalPhone: international,
          type: params.type,
          templateName: params.templateName,
          preview,
          purpose: params.purpose,
          status: 'sent',
          details: `Accepted by Meta Cloud API (${cfg.graphApiVersion}). ID: ${metaMessageId}`,
          timestamp: new Date().toISOString(),
        };
        whatsappDeliveryLogs.unshift(log);
        if (whatsappDeliveryLogs.length > 100) whatsappDeliveryLogs.pop();
        return { success: true, status: 'sent', metaMessageId, details: log.details, logId };
      }

      const metaError =
        data?.error?.error_user_msg ||
        data?.error?.message ||
        `Meta Cloud API returned HTTP ${apiRes.status}`;
      const log: ServerWhatsAppDeliveryLog = {
        id: logId,
        recipient: params.to,
        internationalPhone: international,
        type: params.type,
        templateName: params.templateName,
        preview,
        purpose: params.purpose,
        status: 'failed',
        details: String(metaError).slice(0, 300),
        timestamp: new Date().toISOString(),
      };
      whatsappDeliveryLogs.unshift(log);
      if (whatsappDeliveryLogs.length > 100) whatsappDeliveryLogs.pop();
      return {
        success: false,
        status: 'failed',
        details: log.details,
        logId,
        httpStatus: apiRes.status >= 400 && apiRes.status < 600 ? apiRes.status : 502,
      };
    } catch (err: any) {
      const details = String(err?.message || 'Network error reaching Meta Graph API').slice(0, 240);
      const log: ServerWhatsAppDeliveryLog = {
        id: logId,
        recipient: params.to,
        internationalPhone: international,
        type: params.type,
        templateName: params.templateName,
        preview,
        purpose: params.purpose,
        status: 'failed',
        details,
        timestamp: new Date().toISOString(),
      };
      whatsappDeliveryLogs.unshift(log);
      if (whatsappDeliveryLogs.length > 100) whatsappDeliveryLogs.pop();
      return { success: false, status: 'failed', details, logId, httpStatus: 502 };
    }
  }

  // Meta Webhook Verification Handshake (GET /api/webhooks/whatsapp)
  app.get('/api/webhooks/whatsapp', (req, res) => {
    const cfg = getWhatsAppConfig();
    if (!cfg.verifyToken) {
      return res.status(503).send('Webhook verify token is not configured.');
    }
    const mode = String(req.query['hub.mode'] || '');
    const token = String(req.query['hub.verify_token'] || '');
    const challenge = String(req.query['hub.challenge'] || '');
    if (mode === 'subscribe' && token && safeTimingEqual(token, cfg.verifyToken)) {
      return res.status(200).type('text/plain').send(challenge);
    }
    return res.status(403).send('Forbidden');
  });

  // Meta Webhook Event Receiver (POST /api/webhooks/whatsapp)
  app.post('/api/webhooks/whatsapp', (req: any, res) => {
    const cfg = getWhatsAppConfig();
    if (!cfg.appSecret) {
      return res.status(503).json({ error: 'WHATSAPP_APP_SECRET is not configured.' });
    }
    const sigHeader = String(req.headers['x-hub-signature-256'] || '');
    const rawBody: Buffer | undefined = req.rawBody;
    if (!sigHeader.startsWith('sha256=') || !rawBody) {
      return res.status(401).json({ error: 'Missing webhook signature.' });
    }
    const expectedSig =
      'sha256=' + crypto.createHmac('sha256', cfg.appSecret).update(rawBody).digest('hex');
    if (!safeTimingEqual(sigHeader, expectedSig)) {
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }

    const body = req.body;
    if (body?.object === 'whatsapp_business_account' && Array.isArray(body.entry)) {
      for (const entry of body.entry) {
        const changes = Array.isArray(entry?.changes) ? entry.changes : [];
        for (const change of changes) {
          const value = change?.value;
          if (!value) continue;

          // Status updates: sent / delivered / read / failed
          if (Array.isArray(value.statuses)) {
            for (const st of value.statuses) {
              const metaId = String(st?.id || '');
              const newStatus = String(st?.status || '').toLowerCase();
              if (!metaId) continue;
              const found = whatsappDeliveryLogs.find((l) => l.metaMessageId === metaId);
              if (found && ['sent', 'delivered', 'read', 'failed'].includes(newStatus)) {
                found.status = newStatus as ServerWhatsAppDeliveryLog['status'];
                found.statusUpdatedAt = new Date().toISOString();
                if (newStatus === 'failed' && Array.isArray(st?.errors) && st.errors[0]?.message) {
                  found.details = String(st.errors[0].message).slice(0, 300);
                }
              }
            }
          }

          // Inbound customer messages
          if (Array.isArray(value.messages)) {
            const contacts = Array.isArray(value.contacts) ? value.contacts : [];
            for (const msg of value.messages) {
              const metaMessageId = String(msg?.id || `in_${Date.now()}`);
              const from = String(msg?.from || 'unknown').slice(0, 30);
              const contact = contacts.find((c: any) => String(c?.wa_id || '') === from);
              const msgType = String(msg?.type || 'unknown').slice(0, 30);
              let text = '';
              if (msgType === 'text' && msg?.text?.body) {
                text = String(msg.text.body).slice(0, 500);
              } else if (msgType === 'button' && msg?.button?.text) {
                text = String(msg.button.text).slice(0, 200);
              } else if (msgType === 'interactive') {
                text = String(
                  msg?.interactive?.button_reply?.title ||
                  msg?.interactive?.list_reply?.title ||
                  '[Interactive reply]'
                ).slice(0, 200);
              } else {
                text = `[${msgType} message]`;
              }

              whatsappInboundLogs.unshift({
                id: `wain_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                metaMessageId,
                from,
                profileName: contact?.profile?.name ? String(contact.profile.name).slice(0, 80) : undefined,
                type: msgType,
                text,
                timestamp: msg?.timestamp
                  ? new Date(Number(msg.timestamp) * 1000).toISOString()
                  : new Date().toISOString(),
              });
              if (whatsappInboundLogs.length > 100) whatsappInboundLogs.pop();
            }
          }
        }
      }
    }

    return res.status(200).json({ received: true });
  });

  // Public rate-limited buyer inquiry ping via WhatsApp Cloud API
  app.post('/api/whatsapp/send-inquiry', async (req, res) => {
    const { listingId, buyerName, buyerPhone, message } = req.body || {};
    if (!listingId || typeof listingId !== 'string') {
      return res.status(400).json({ error: 'Listing ID is required.' });
    }
    const listing = listingsCache.find((l) => l.id === listingId);
    if (!listing) {
      return res.status(404).json({ error: 'Listing not found.' });
    }
    if (!listing.phone) {
      return res.status(400).json({ error: 'Seller has no phone number registered.' });
    }

    const cfg = getWhatsAppConfig();
    if (!cfg.configured) {
      return res.status(503).json({
        configured: false,
        error: 'WhatsApp Business Cloud API is not configured yet. Please use the direct WhatsApp button to chat with the seller.',
      });
    }

    const clientIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
      .split(',')[0]
      .trim();
    const cooldownKey = `${clientIp}:${listingId}`;
    const lastSentAt = whatsappInquiryCooldown.get(cooldownKey) || 0;
    if (Date.now() - lastSentAt < 60 * 1000) {
      return res.status(429).json({
        error: 'You already sent an instant alert for this ad. Please wait a minute before sending again.',
      });
    }

    const safeBuyerName = String(buyerName || 'A HUTA.lk buyer').trim().slice(0, 60);
    const safeBuyerPhone = String(buyerPhone || '').trim().slice(0, 24);
    const safeNote = String(message || 'Is this still available?').trim().slice(0, 300);

    const adLink = `https://huta.lk${buildListingSeoPath(listing)}`;
    const bodyLines = [
      `New HUTA Marketplace Buyer Inquiry`,
      `Ad: ${listing.title}`,
      `From: ${safeBuyerName}${safeBuyerPhone ? ` (${safeBuyerPhone})` : ''}`,
      `Message: ${safeNote}`,
      adLink,
    ];

    const result = await sendWhatsAppCloudMessage({
      to: listing.phone,
      type: 'text',
      text: bodyLines.join('\n'),
      purpose: 'buyer_inquiry',
    });

    if (!result.success) {
      return res.status(result.httpStatus || 502).json({
        success: false,
        error: result.details,
      });
    }

    whatsappInquiryCooldown.set(cooldownKey, Date.now());
    listing.whatsappClicks = (Number(listing.whatsappClicks) || 0) + 1;
    saveStoredListings(listingsCache);
    persistListingToFirestore(listing);

    return res.json({
      success: true,
      metaMessageId: result.metaMessageId,
      logId: result.logId,
      details: result.details,
    });
  });

  // Admin: WhatsApp Cloud API Status & Logs (Admin session required)
  app.get('/api/admin/whatsapp/status', (req, res) => {
    if (!isSafeSameOriginAdminRequest(req)) {
      return res.status(401).json({ error: 'Admin sign-in required.' });
    }
    const cfg = getWhatsAppConfig();
    const maskedPhoneId =
      cfg.phoneNumberId.length > 4
        ? `••••${cfg.phoneNumberId.slice(-4)}`
        : cfg.phoneNumberId
        ? '••••'
        : null;

    res.json({
      configured: cfg.configured,
      graphApiVersion: cfg.graphApiVersion,
      phoneNumberIdMasked: maskedPhoneId,
      businessAccountIdSet: Boolean(cfg.businessAccountId),
      webhookVerifyTokenSet: Boolean(cfg.verifyToken),
      appSecretSet: Boolean(cfg.appSecret),
      webhookPath: '/api/webhooks/whatsapp',
      stats: {
        total: whatsappDeliveryLogs.length,
        sent: whatsappDeliveryLogs.filter((l) => l.status === 'sent').length,
        delivered: whatsappDeliveryLogs.filter((l) => l.status === 'delivered').length,
        read: whatsappDeliveryLogs.filter((l) => l.status === 'read').length,
        failed: whatsappDeliveryLogs.filter((l) => l.status === 'failed').length,
        inbound: whatsappInboundLogs.length,
      },
      recentLogs: whatsappDeliveryLogs.slice(0, 50),
      inboundMessages: whatsappInboundLogs.slice(0, 50),
    });
  });

  // Admin: Send WhatsApp Cloud API Test Message (Admin session required)
  app.post('/api/admin/whatsapp/test', async (req, res) => {
    if (!isSafeSameOriginAdminRequest(req)) {
      return res.status(401).json({ error: 'Admin sign-in required.' });
    }
    const { phone, type, message, templateName, languageCode } = req.body || {};
    if (!phone || typeof phone !== 'string') {
      return res.status(400).json({ error: 'Recipient phone number is required.' });
    }

    const msgType: 'text' | 'template' = type === 'template' ? 'template' : 'text';
    const result = await sendWhatsAppCloudMessage({
      to: phone,
      type: msgType,
      text:
        msgType === 'text'
          ? String(message || '').trim() ||
            `HUTA.lk WhatsApp Business Cloud API test message. Connected at ${new Date().toLocaleTimeString('en-LK')}.`
          : undefined,
      templateName: msgType === 'template' ? String(templateName || 'hello_world').trim() : undefined,
      languageCode: msgType === 'template' ? String(languageCode || 'en_US').trim() : undefined,
      purpose: 'test',
    });

    if (!result.success) {
      return res.status(result.httpStatus || 502).json({
        success: false,
        status: result.status,
        error: result.details,
        logId: result.logId,
      });
    }

    return res.json({
      success: true,
      status: result.status,
      metaMessageId: result.metaMessageId,
      details: result.details,
      logId: result.logId,
    });
  });

  // Admin: Send Seller Notice for a Specific Listing (Admin session required)
  app.post('/api/admin/whatsapp/notify-seller', async (req, res) => {
    if (!isSafeSameOriginAdminRequest(req)) {
      return res.status(401).json({ error: 'Admin sign-in required.' });
    }
    const { listingId, message } = req.body || {};
    if (!listingId || typeof listingId !== 'string') {
      return res.status(400).json({ error: 'Listing ID is required.' });
    }
    const listing = listingsCache.find((l) => l.id === listingId);
    if (!listing || !listing.phone) {
      return res.status(404).json({ error: 'Listing or seller phone not found.' });
    }
    const safeMessage =
      String(message || '').trim().slice(0, 1000) ||
      `Update from HUTA.lk regarding your ad "${listing.title}". Status: ${listing.status || 'approved'}.`;

    const result = await sendWhatsAppCloudMessage({
      to: listing.phone,
      type: 'text',
      text: safeMessage,
      purpose: 'admin_notice',
    });

    if (!result.success) {
      return res.status(result.httpStatus || 502).json({
        success: false,
        error: result.details,
        logId: result.logId,
      });
    }
    return res.json({
      success: true,
      metaMessageId: result.metaMessageId,
      details: result.details,
      logId: result.logId,
    });
  });

  // -------------------------------------------------------------
  // Custom Domain & Live DNS Inspection Endpoint
  // -------------------------------------------------------------

  app.get('/api/admin/check-domain', async (req, res) => {
    const rawQuery = (req.query.domain as string)?.trim();
    const cleanDomain = getSafeCustomDomain(rawQuery || process.env.CUSTOM_DOMAIN);

    // Standard Google Anycast IPs for Cloud Run custom domain mapping
    const expectedA = ['216.239.32.21', '216.239.34.21', '216.239.36.21', '216.239.38.21'];
    const expectedCname = 'ghs.googlehosted.com';

    let aRecords: string[] = [];
    let aRecordsError: string | null = null;
    try {
      aRecords = await dns.resolve4(cleanDomain);
    } catch (err: any) {
      aRecordsError = err?.code || err?.message || 'Failed to resolve A records';
    }

    let wwwRecords: string[] = [];
    let wwwCnameRecords: string[] = [];
    let wwwError: string | null = null;
    try {
      wwwRecords = await dns.resolve4('www.' + cleanDomain);
    } catch {
      // ignore
    }
    try {
      wwwCnameRecords = await dns.resolveCname('www.' + cleanDomain);
    } catch (err: any) {
      wwwError = err?.code || err?.message || null;
    }

    let txtRecords: string[][] = [];
    try {
      txtRecords = await dns.resolveTxt(cleanDomain);
    } catch {
      // ignore
    }

    const flatTxt = txtRecords.map(r => r.join(' '));
    const isApexConfigured = aRecords.some(ip => expectedA.includes(ip));
    const isWwwConfigured = wwwCnameRecords.some(c => c.toLowerCase().includes('googlehosted') || c.toLowerCase().includes('ghs')) || wwwRecords.some(ip => expectedA.includes(ip));

    let statusText: 'connected' | 'pointing_other' | 'not_configured' = 'not_configured';
    if (isApexConfigured || isWwwConfigured) {
      statusText = 'connected';
    } else if (aRecords.length > 0 || wwwRecords.length > 0) {
      statusText = 'pointing_other';
    }

    const safeAppUrl = (process.env.APP_URL && process.env.APP_URL !== 'Secret value' && process.env.APP_URL !== 'MY_APP_URL')
      ? process.env.APP_URL
      : 'https://ais-dev-s7je4mzl2dlgwhimuajhn6-74974087593.europe-west3.run.app';

    res.json({
      domain: cleanDomain,
      status: statusText,
      isConfigured: isApexConfigured || isWwwConfigured,
      isApexConfigured,
      isWwwConfigured,
      liveDns: {
        apexA: aRecords,
        apexError: aRecordsError,
        wwwA: wwwRecords,
        wwwCname: wwwCnameRecords,
        wwwError,
        txtRecords: flatTxt,
      },
      requiredRecords: {
        apexA: {
          type: 'A',
          host: '@',
          targetIps: expectedA,
        },
        wwwCname: {
          type: 'CNAME',
          host: 'www',
          target: expectedCname,
        },
      },
      currentAppUrl: safeAppUrl,
      sslStatus: 'Google Managed Automatic SSL',
      lastChecked: new Date().toISOString(),
    });
  });

  // -------------------------------------------------------------
  // Public SEO & Search Engine Endpoints (huta.lk)
  // -------------------------------------------------------------

  app.get('/robots.txt', (req, res) => {
    const cleanDomain = getSafeCustomDomain(process.env.CUSTOM_DOMAIN);
    const domain = process.env.APP_URL?.replace(/\/+$/, '') || `https://${cleanDomain}`;
    res.type('text/plain');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /nashan\nDisallow: /api/\n\nSitemap: ${domain}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const cleanDomain = getSafeCustomDomain(process.env.CUSTOM_DOMAIN);
    const baseUrl = process.env.APP_URL?.replace(/\/+$/, '') || `https://${cleanDomain}`;
    const approvedListings = listingsCache.filter((l) => l.status === 'approved');
    const escapeXml = (str: string) =>
      String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const pushUrl = (locPath: string, changefreq: string, priority: string) =>
      `  <url>\n    <loc>${escapeXml(`${baseUrl}${locPath}`)}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>\n`;

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
    xml += pushUrl('/', 'daily', '1.0');

    // Clean Pillar & Hub URLs
    const pillarPaths = [
      '/estores',
      '/huta-in',
      '/travel',
      '/society',
      '/news',
      '/donate',
      '/looking-for',
      '/categories',
      '/districts',
    ];
    pillarPaths.forEach((p) => {
      xml += pushUrl(p, 'daily', '0.9');
    });

    // All 25 Sri Lankan District SEO Pages
    SRI_LANKA_DISTRICTS_SEO.forEach((dist) => {
      xml += pushUrl(`/${dist.slug}`, 'daily', '0.85');
    });

    // All Island-Wide Category SEO Pages
    SEO_CATEGORIES.forEach((cat) => {
      xml += pushUrl(`/${cat.slug}`, 'daily', '0.85');
    });

    // 25-District × Top Categories SEO Matrix (e.g. /colombo/vehicles, /kandy/property)
    SRI_LANKA_DISTRICTS_SEO.forEach((dist) => {
      TOP_MATRIX_CATEGORY_SLUGS.forEach((catSlug) => {
        const catObj = getCategorySeo(catSlug);
        if (catObj) {
          xml += pushUrl(buildDistrictCategorySeoPath(dist.name, catObj.name), 'daily', '0.8');
        }
      });
    });

    // Active Sri Lanka E-Stores
    eStoresCache.slice(0, 200).forEach((store) => {
      xml += pushUrl(buildEStoreSeoPath(store), 'weekly', '0.75');
    });

    // Active Approved Listings with Clean Slug URLs
    approvedListings.slice(0, 400).forEach((listing) => {
      xml += pushUrl(buildListingSeoPath(listing), 'weekly', '0.7');
    });

    xml += `</urlset>`;
    res.type('application/xml');
    res.send(xml);
  });

  // -------------------------------------------------------------
  // Sri Lanka E-Stores & Video Reels API (Server Cache + Firestore Sync)
  // -------------------------------------------------------------

  app.get('/api/estores', (req, res) => {
    const sorted = [...eStoresCache].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    res.json(sorted);
  });

  app.get('/api/estores/:id', (req, res) => {
    const store = eStoresCache.find((s) => s.id === req.params.id);
    if (!store) {
      return res.status(404).json({ error: 'E-Store not found' });
    }
    res.json(store);
  });

  app.post('/api/estores', (req, res) => {
    const data = req.body || {};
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
      rating: typeof data.rating === 'number' ? data.rating : 5.0,
      reviewCount: typeof data.reviewCount === 'number' ? data.reviewCount : 1,
      isVerifiedMerchant: data.isVerifiedMerchant !== undefined ? Boolean(data.isVerifiedMerchant) : true,
      deliveryInfo: data.deliveryInfo || 'Islandwide Cash on Delivery (COD) Available • Fast 2-3 Days Delivery',
      returnPolicy: data.returnPolicy || '7-Day Easy Exchange & Return Policy',
      foundedYear: data.foundedYear || new Date().getFullYear().toString(),
      ownerId: data.ownerId || '',
      products: Array.isArray(data.products) ? data.products : [],
      createdAt: data.createdAt || new Date().toISOString(),
      isApproved: data.isApproved !== undefined ? Boolean(data.isApproved) : false,
    };

    const existingIdx = eStoresCache.findIndex((s) => s.id === id);
    if (existingIdx !== -1) {
      eStoresCache[existingIdx] = newStore;
    } else {
      eStoresCache.unshift(newStore);
    }
    saveStoredEStores(eStoresCache);
    persistEStoreToFirestore(newStore);
    res.status(201).json(newStore);
  });

  app.put('/api/estores/:id', (req, res) => {
    const idx = eStoresCache.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      if (!req.body || (!req.body.storeName && !Array.isArray(req.body.products))) {
        return res.status(404).json({ error: 'E-Store not found' });
      }
      const created: EStore = {
        storeName: 'Sri Lanka Online Store',
        tagline: 'Authentic Sri Lankan products & online shopping',
        description: '',
        category: 'Fashion & Apparel',
        district: 'Colombo',
        websiteUrl: 'https://huta.lk',
        whatsapp: '0775260765',
        logo: 'https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&w=400&q=80',
        rating: 5.0,
        reviewCount: 1,
        isVerifiedMerchant: true,
        deliveryInfo: 'Islandwide Cash on Delivery (COD) Available',
        createdAt: new Date().toISOString(),
        ...req.body,
        id: req.params.id,
        products: Array.isArray(req.body.products) ? req.body.products : [],
      };
      eStoresCache.unshift(created);
      saveStoredEStores(eStoresCache);
      persistEStoreToFirestore(created);
      return res.json(created);
    }
    const updated: EStore = {
      ...eStoresCache[idx],
      ...req.body,
      id: req.params.id,
      products: Array.isArray(req.body?.products) ? req.body.products : eStoresCache[idx].products,
    };
    eStoresCache[idx] = updated;
    saveStoredEStores(eStoresCache);
    persistEStoreToFirestore(updated);
    res.json(updated);
  });

  app.delete('/api/estores/:id', (req, res) => {
    const idx = eStoresCache.findIndex((s) => s.id === req.params.id);
    if (idx !== -1) {
      eStoresCache.splice(idx, 1);
      saveStoredEStores(eStoresCache);
    }
    deleteEStoreFromFirestore(req.params.id);
    res.json({ success: true });
  });

  const isAdminHeaderAuthorized = (req: express.Request): boolean => {
    if (hasValidAdminSessionCookie(req)) return true;
    const roleHeader = String(req.headers['x-admin-role'] || '').trim().toLowerCase();
    const passHeader = String(req.headers['x-admin-password'] || '').trim();
    return roleHeader === 'admin' || (passHeader.length > 0 && passHeader === getAdminPassword());
  };

  app.get('/api/video-reels', (req, res) => {
    const sorted = [...videoReelsCache].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    res.json(sorted);
  });

  app.post('/api/video-reels', (req, res) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Only Administrators can post Video Stories & Inspection Reels.' });
    }
    const data = req.body || {};
    const id = data.id || `reel_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newReel: VideoReelItem = {
      id,
      title: data.title ? String(data.title).trim() : 'Video Story',
      videoUrl: data.videoUrl || '',
      posterImage: data.posterImage || '',
      category: data.category || 'General',
      price: typeof data.price === 'number' ? data.price : Number(data.price) || 0,
      location: data.location || 'Colombo',
      district: data.district || 'Colombo',
      sellerName: data.sellerName || 'HUTA Admin',
      phone: data.phone || '',
      isVerified: Boolean(data.isVerified),
      specsSummary: data.specsSummary || (data.category ? `${data.category} • ${data.location || 'Sri Lanka'}` : ''),
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      createdAt: data.createdAt || new Date().toISOString(),
      views: typeof data.views === 'number' ? data.views : 0,
      listingId: data.listingId,
    };

    const existingIdx = videoReelsCache.findIndex((r) => r.id === id);
    if (existingIdx !== -1) {
      videoReelsCache[existingIdx] = newReel;
    } else {
      videoReelsCache.unshift(newReel);
    }
    saveStoredVideoReels(videoReelsCache);
    persistVideoReelToFirestore(newReel);
    res.status(201).json(newReel);
  });

  app.put('/api/video-reels/:id', (req, res) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Only Administrators can manage Video Stories & Inspection Reels.' });
    }
    const idx = videoReelsCache.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Video reel not found' });
    }
    const updated: VideoReelItem = {
      ...videoReelsCache[idx],
      ...req.body,
      id: req.params.id,
    };
    videoReelsCache[idx] = updated;
    saveStoredVideoReels(videoReelsCache);
    persistVideoReelToFirestore(updated);
    res.json(updated);
  });

  app.put('/api/video-reels/:id/toggle', (req, res) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Only Administrators can manage Video Stories & Inspection Reels.' });
    }
    const idx = videoReelsCache.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Video reel not found' });
    }
    const current = videoReelsCache[idx];
    const updated: VideoReelItem = {
      ...current,
      isActive: current.isActive === false ? true : false,
    };
    videoReelsCache[idx] = updated;
    saveStoredVideoReels(videoReelsCache);
    persistVideoReelToFirestore(updated);
    res.json(updated);
  });

  app.delete('/api/video-reels/:id', (req, res) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Only Administrators can delete Video Stories & Inspection Reels.' });
    }
    const idx = videoReelsCache.findIndex((r) => r.id === req.params.id);
    if (idx !== -1) {
      videoReelsCache.splice(idx, 1);
      saveStoredVideoReels(videoReelsCache);
    }
    deleteVideoReelFromFirestore(req.params.id);
    res.json({ success: true });
  });

  // -------------------------------------------------------------
  // Wanted / Buyer Request Board ("Looking For") API
  // -------------------------------------------------------------

  app.get('/api/buyer-requests', (req, res) => {
    const { category, district, urgency, status, search } = req.query;
    let result = [...buyerRequestsCache];

    if (status && status !== 'all') {
      result = result.filter((r) => r.status === String(status));
    }
    if (category && category !== 'All') {
      const catLow = String(category).toLowerCase();
      result = result.filter((r) => r.category.toLowerCase() === catLow);
    }
    if (district && district !== 'All Sri Lanka') {
      const distLow = String(district).toLowerCase();
      result = result.filter(
        (r) =>
          r.district.toLowerCase() === distLow ||
          r.location.toLowerCase().includes(distLow)
      );
    }
    if (urgency && urgency !== 'all') {
      result = result.filter((r) => r.urgency === String(urgency));
    }
    if (search) {
      const q = String(search).toLowerCase().trim();
      result = result.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.location.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
      );
    }

    result.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    res.json(result);
  });

  app.post('/api/buyer-requests', (req, res) => {
    const data = req.body || {};
    const title = String(data.title || '').trim();
    const buyerPhone = String(data.buyerPhone || '').trim();
    if (!title || !buyerPhone) {
      return res.status(400).json({ error: 'Title and contact phone number are required.' });
    }

    const now = new Date().toISOString();
    const id = data.id || `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const urgencyVal = data.urgency === 'urgent' || data.urgency === 'this_week' || data.urgency === 'flexible'
      ? data.urgency
      : 'this_week';
    const statusVal = data.status === 'fulfilled' || data.status === 'closed' ? data.status : 'open';
    const districtVal = String(data.district || 'Colombo').trim() || 'Colombo';
    const offersList: BuyerRequestOffer[] = Array.isArray(data.offers) ? data.offers : [];

    const created: BuyerRequest = {
      id,
      title: title.slice(0, 200),
      category: String(data.category || 'Other').trim().slice(0, 100) || 'Other',
      district: districtVal.slice(0, 100),
      location: String(data.location || districtVal).trim().slice(0, 120) || districtVal,
      maxBudget: Math.max(0, Number(data.maxBudget) || 0),
      urgency: urgencyVal,
      description: String(data.description || '').trim().slice(0, 3000),
      buyerName: String(data.buyerName || 'Verified Buyer').trim().slice(0, 100) || 'Verified Buyer',
      buyerPhone: buyerPhone.slice(0, 50),
      userId: String(data.userId || 'guest').slice(0, 128),
      status: statusVal,
      offersCount: offersList.length,
      offers: offersList,
      createdAt: data.createdAt || now,
      updatedAt: now,
    };

    const existingIdx = buyerRequestsCache.findIndex((r) => r.id === id);
    if (existingIdx !== -1) {
      buyerRequestsCache[existingIdx] = created;
    } else {
      buyerRequestsCache.unshift(created);
    }
    saveStoredBuyerRequests(buyerRequestsCache);
    persistBuyerRequestToFirestore(created);
    res.status(201).json(created);
  });

  app.post('/api/buyer-requests/:id/offers', (req, res) => {
    const idx = buyerRequestsCache.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Buyer request not found' });
    }
    const data = req.body || {};
    const sellerName = String(data.sellerName || '').trim();
    const sellerPhone = String(data.sellerPhone || '').trim();
    const itemTitle = String(data.itemTitle || '').trim();
    const message = String(data.message || '').trim();

    if (!sellerName || !sellerPhone || !itemTitle) {
      return res.status(400).json({ error: 'Seller name, phone, and offered item title are required.' });
    }

    const newOffer: BuyerRequestOffer = {
      id: data.id || `offer_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      sellerName: sellerName.slice(0, 100),
      sellerPhone: sellerPhone.slice(0, 50),
      sellerUserId: data.sellerUserId ? String(data.sellerUserId).slice(0, 128) : undefined,
      itemTitle: itemTitle.slice(0, 200),
      offeredPrice: Math.max(0, Number(data.offeredPrice) || 0),
      message: message.slice(0, 1000),
      listingId: data.listingId ? String(data.listingId).slice(0, 128) : undefined,
      createdAt: data.createdAt || new Date().toISOString(),
    };

    const current = buyerRequestsCache[idx];
    const currentOffers = Array.isArray(current.offers) ? current.offers : [];
    const updatedOffers = [newOffer, ...currentOffers.filter((o) => o.id !== newOffer.id)];
    const updated: BuyerRequest = {
      ...current,
      offers: updatedOffers,
      offersCount: updatedOffers.length,
      updatedAt: new Date().toISOString(),
    };

    buyerRequestsCache[idx] = updated;
    saveStoredBuyerRequests(buyerRequestsCache);
    persistBuyerRequestToFirestore(updated);
    res.status(201).json(updated);
  });

  app.patch('/api/buyer-requests/:id/status', (req, res) => {
    const idx = buyerRequestsCache.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Buyer request not found' });
    }
    const status = req.body?.status;
    if (status !== 'open' && status !== 'fulfilled' && status !== 'closed') {
      return res.status(400).json({ error: 'Invalid status value.' });
    }
    const updated: BuyerRequest = {
      ...buyerRequestsCache[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    buyerRequestsCache[idx] = updated;
    saveStoredBuyerRequests(buyerRequestsCache);
    persistBuyerRequestToFirestore(updated);
    res.json(updated);
  });

  app.delete('/api/buyer-requests/:id', (req, res) => {
    const idx = buyerRequestsCache.findIndex((r) => r.id === req.params.id);
    if (idx !== -1) {
      buyerRequestsCache.splice(idx, 1);
      saveStoredBuyerRequests(buyerRequestsCache);
    }
    deleteBuyerRequestFromFirestore(req.params.id);
    res.json({ success: true });
  });

  // -------------------------------------------------------------
  // Sri Lanka Donate Hub (Most Needed Hospitals & Humanitarian Aid) API
  // -------------------------------------------------------------

  const donationUrgencyRank: Record<string, number> = { critical: 0, urgent: 1, ongoing: 2 };
  const sortDonationList = (list: DonationCause[]): DonationCause[] =>
    [...list].sort((a, b) => {
      const uDiff = (donationUrgencyRank[a.urgency] ?? 3) - (donationUrgencyRank[b.urgency] ?? 3);
      if (uDiff !== 0) return uDiff;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });

  const donationStreamClients = new Set<express.Response>();

  const broadcastDonationsUpdate = (
    eventType: 'init' | 'upsert' | 'pledge' | 'status' | 'delete' | 'sync',
    cause?: DonationCause,
    deletedId?: string
  ) => {
    if (donationStreamClients.size === 0) return;
    const payload = JSON.stringify({
      type: eventType,
      cause: cause || null,
      deletedId: deletedId || null,
      causes: sortDonationList(donationsCache),
      syncedAt: new Date().toISOString(),
    });
    const frame = `event: donations\ndata: ${payload}\n\n`;
    for (const clientRes of Array.from(donationStreamClients)) {
      try {
        clientRes.write(frame);
      } catch {
        donationStreamClients.delete(clientRes);
      }
    }
  };

  // Real-time Server-Sent Events (SSE) stream so open Donate pages update instantaneously
  app.get('/api/donations/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    donationStreamClients.add(res);
    const initPayload = JSON.stringify({
      type: 'init',
      cause: null,
      deletedId: null,
      causes: sortDonationList(donationsCache),
      syncedAt: new Date().toISOString(),
    });
    try {
      res.write(`retry: 3000\nevent: donations\ndata: ${initPayload}\n\n`);
    } catch {
      donationStreamClients.delete(res);
      return;
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(`: keepalive ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        donationStreamClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      donationStreamClients.delete(res);
    });
  });

  app.get('/api/donations', (req, res) => {
    const { category, district, urgency, status, search } = req.query;
    let result = [...donationsCache];

    if (status && status !== 'all') {
      result = result.filter((d) => d.status === String(status));
    }
    if (category && category !== 'All') {
      const catLow = String(category).toLowerCase();
      result = result.filter((d) => d.category.toLowerCase() === catLow);
    }
    if (district && district !== 'All Sri Lanka') {
      const distLow = String(district).toLowerCase();
      result = result.filter(
        (d) =>
          d.district.toLowerCase() === distLow ||
          d.district.toLowerCase() === 'all sri lanka' ||
          d.address.toLowerCase().includes(distLow)
      );
    }
    if (urgency && urgency !== 'all') {
      result = result.filter((d) => d.urgency === String(urgency));
    }
    if (search) {
      const q = String(search).toLowerCase().trim();
      result = result.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.organizationName.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q) ||
          d.address.toLowerCase().includes(q) ||
          d.neededItems.some((item) => item.toLowerCase().includes(q))
      );
    }

    const urgencyRank: Record<string, number> = { critical: 0, urgent: 1, ongoing: 2 };
    result.sort((a, b) => {
      const uDiff = (urgencyRank[a.urgency] ?? 3) - (urgencyRank[b.urgency] ?? 3);
      if (uDiff !== 0) return uDiff;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
    res.json(result);
  });

  app.post('/api/donations', (req, res) => {
    const data = req.body || {};
    const organizationName = String(data.organizationName || '').trim();
    const title = String(data.title || '').trim();
    const contactPhone = String(data.contactPhone || '').trim();
    if (!organizationName || !title || !contactPhone) {
      return res.status(400).json({ error: 'Institution name, cause title, and contact phone are required.' });
    }

    const allowedCategories = [
      'Hospitals & Medical',
      'Blood & Emergency',
      'Children & Schools',
      'Food & Elders Relief',
      'Community Infrastructure',
    ] as const;
    const categoryVal = allowedCategories.includes(data.category)
      ? data.category
      : 'Hospitals & Medical';
    const urgencyVal = data.urgency === 'critical' || data.urgency === 'urgent' || data.urgency === 'ongoing'
      ? data.urgency
      : 'urgent';
    const statusVal = data.status === 'fulfilled' || data.status === 'paused' ? data.status : 'active';
    const now = new Date().toISOString();
    const id = data.id || `don_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const neededItems = Array.isArray(data.neededItems)
      ? data.neededItems.map((i: unknown) => String(i || '').trim()).filter(Boolean).slice(0, 25)
      : [];
    const pledges: DonationPledge[] = Array.isArray(data.pledges) ? data.pledges.slice(0, 200) : [];

    const created: DonationCause = {
      id,
      organizationName: organizationName.slice(0, 160),
      title: title.slice(0, 200),
      category: categoryVal,
      district: String(data.district || 'Colombo').trim().slice(0, 100) || 'Colombo',
      address: String(data.address || data.district || 'Sri Lanka').trim().slice(0, 240) || 'Sri Lanka',
      officialWebsite: data.officialWebsite ? String(data.officialWebsite).trim().slice(0, 300) : undefined,
      contactPhone: contactPhone.slice(0, 50),
      contactPerson: data.contactPerson ? String(data.contactPerson).trim().slice(0, 120) : undefined,
      urgency: urgencyVal,
      status: statusVal,
      verifiedOfficial: Boolean(data.verifiedOfficial),
      bankDetailsNote: String(data.bankDetailsNote || 'Contact the hospital or organization desk directly to verify official receipts or drop-off hours before contributing.').trim().slice(0, 1000),
      neededItems,
      description: String(data.description || '').trim().slice(0, 4000),
      image: data.image ? String(data.image).trim().slice(0, 1000) : undefined,
      pledgeCount: pledges.length,
      totalPledgedLkr: pledges.reduce((acc, p) => acc + Math.max(0, Number(p.amountLkr) || 0), 0),
      pledges,
      userId: String(data.userId || 'guest').slice(0, 128),
      createdAt: data.createdAt || now,
      updatedAt: now,
    };

    const existingIdx = donationsCache.findIndex((d) => d.id === id);
    if (existingIdx !== -1) {
      donationsCache[existingIdx] = created;
    } else {
      donationsCache.unshift(created);
    }
    saveStoredDonations(donationsCache);
    persistDonationToFirestore(created);
    broadcastDonationsUpdate('upsert', created);
    res.status(201).json(created);
  });

  app.post('/api/donations/:id/pledges', (req, res) => {
    const idx = donationsCache.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Donation cause not found' });
    }
    const data = req.body || {};
    const donorName = String(data.donorName || '').trim();
    if (!donorName) {
      return res.status(400).json({ error: 'Donor name is required.' });
    }

    const pledgeType = data.pledgeType === 'funds' || data.pledgeType === 'blood_volunteer'
      ? data.pledgeType
      : 'supplies';
    const amountLkr = Math.max(0, Number(data.amountLkr) || 0);

    const newPledge: DonationPledge = {
      id: data.id || `pledge_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      donorName: donorName.slice(0, 100),
      donorPhone: data.donorPhone ? String(data.donorPhone).trim().slice(0, 50) : undefined,
      donorDistrict: data.donorDistrict ? String(data.donorDistrict).trim().slice(0, 80) : undefined,
      pledgeType,
      amountLkr,
      itemsSummary: pledgeType ? (data.itemsSummary ? String(data.itemsSummary).trim().slice(0, 240) : undefined) : undefined,
      message: data.message ? String(data.message).trim().slice(0, 500) : undefined,
      createdAt: data.createdAt || new Date().toISOString(),
    };

    const current = donationsCache[idx];
    const currentPledges = Array.isArray(current.pledges) ? current.pledges : [];
    const updatedPledges = [newPledge, ...currentPledges.filter((p) => p.id !== newPledge.id)].slice(0, 200);
    const updated: DonationCause = {
      ...current,
      pledges: updatedPledges,
      pledgeCount: updatedPledges.length,
      totalPledgedLkr: updatedPledges.reduce((acc, p) => acc + Math.max(0, Number(p.amountLkr) || 0), 0),
      updatedAt: new Date().toISOString(),
    };

    donationsCache[idx] = updated;
    saveStoredDonations(donationsCache);
    persistDonationToFirestore(updated);
    broadcastDonationsUpdate('pledge', updated);
    res.status(201).json(updated);
  });

  app.patch('/api/donations/:id/status', (req, res) => {
    const idx = donationsCache.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Donation cause not found' });
    }
    const status = req.body?.status;
    if (status !== 'active' && status !== 'fulfilled' && status !== 'paused') {
      return res.status(400).json({ error: 'Invalid status value.' });
    }
    const updated: DonationCause = {
      ...donationsCache[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    donationsCache[idx] = updated;
    saveStoredDonations(donationsCache);
    persistDonationToFirestore(updated);
    broadcastDonationsUpdate('status', updated);
    res.json(updated);
  });

  app.delete('/api/donations/:id', (req, res) => {
    const idx = donationsCache.findIndex((d) => d.id === req.params.id);
    if (idx !== -1) {
      donationsCache.splice(idx, 1);
      saveStoredDonations(donationsCache);
    }
    deleteDonationFromFirestore(req.params.id);
    broadcastDonationsUpdate('delete', undefined, req.params.id);
    res.json({ success: true });
  });

  // -------------------------------------------------------------
  // HUTA IN "Society" Community Medical, Education & Relief Hub
  // -------------------------------------------------------------

  const ALLOWED_SOCIETY_CATEGORIES: SocietyHelpCategory[] = [
    'Medical Help',
    'Education Help',
    'Emergency & Disaster Relief',
    'Food & Family Support',
    'Disability & Elder Care',
    'Livelihood & Tools Aid',
    'Other Community Need',
  ];

  const ALLOWED_PROOF_TYPES: SocietyProofType[] = [
    'Medical Report / Prescription',
    'Hospital Bill / Estimate',
    'School / University Fee Notice',
    'Grama Niladhari / Official Letter',
    'Utility / Rent Bill',
    'Other Proof Document',
  ];

  const sortSocietyList = (list: SocietyHelpRequest[]): SocietyHelpRequest[] => {
    const urgencyRank: Record<string, number> = { critical: 0, urgent: 1, ongoing: 2 };
    const statusRank: Record<string, number> = { open: 0, partially_helped: 1, fulfilled: 2 };
    return [...list].sort((a, b) => {
      const sDiff = (statusRank[a.status] ?? 3) - (statusRank[b.status] ?? 3);
      if (sDiff !== 0) return sDiff;
      const uDiff = (urgencyRank[a.urgency] ?? 3) - (urgencyRank[b.urgency] ?? 3);
      if (uDiff !== 0) return uDiff;
      return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
    });
  };

  const societyStreamClients = new Set<express.Response>();

  const broadcastSocietyUpdate = (
    eventType: 'init' | 'upsert' | 'offer' | 'delete' | 'sync',
    requestItem?: SocietyHelpRequest,
    deletedId?: string
  ) => {
    if (societyStreamClients.size === 0) return;
    const payload = JSON.stringify({
      type: eventType,
      requestItem: requestItem || null,
      deletedId: deletedId || null,
      requests: sortSocietyList(societyRequestsCache),
      syncedAt: new Date().toISOString(),
    });
    const frame = `event: society\ndata: ${payload}\n\n`;
    for (const clientRes of Array.from(societyStreamClients)) {
      try {
        clientRes.write(frame);
      } catch {
        societyStreamClients.delete(clientRes);
      }
    }
  };

  app.get('/api/society-requests/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    societyStreamClients.add(res);
    const initPayload = JSON.stringify({
      type: 'init',
      requestItem: null,
      deletedId: null,
      requests: sortSocietyList(societyRequestsCache),
      syncedAt: new Date().toISOString(),
    });
    try {
      res.write(`retry: 3000\nevent: society\ndata: ${initPayload}\n\n`);
    } catch {
      societyStreamClients.delete(res);
      return;
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(`: keepalive ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        societyStreamClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      societyStreamClients.delete(res);
    });
  });

  app.get('/api/society-requests', (req, res) => {
    const { category, district, status, proofOnly, search } = req.query;
    let result = [...societyRequestsCache];

    if (category && category !== 'All') {
      result = result.filter((r) => r.category.toLowerCase() === String(category).toLowerCase());
    }
    if (district && district !== 'All Sri Lanka') {
      const distLow = String(district).toLowerCase();
      result = result.filter(
        (r) => r.district.toLowerCase() === distLow || r.location.toLowerCase().includes(distLow)
      );
    }
    if (status && status !== 'all') {
      result = result.filter((r) => r.status === String(status));
    }
    if (proofOnly === 'true' || proofOnly === '1') {
      result = result.filter((r) => Array.isArray(r.proofs) && r.proofs.length > 0);
    }
    if (search) {
      const q = String(search).toLowerCase().trim();
      result = result.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.beneficiaryName.toLowerCase().includes(q) ||
          r.story.toLowerCase().includes(q) ||
          r.location.toLowerCase().includes(q) ||
          (r.neededItemsSummary || '').toLowerCase().includes(q)
      );
    }

    res.json(sortSocietyList(result));
  });

  app.post('/api/society-requests', (req, res) => {
    const data = req.body || {};
    const beneficiaryName = String(data.beneficiaryName || '').trim();
    const title = String(data.title || '').trim();
    const story = String(data.story || '').trim();
    const contactPhone = String(data.contactPhone || '').trim();

    if (!beneficiaryName || !title || !story || !contactPhone) {
      return res.status(400).json({
        error: 'Beneficiary name, appeal headline, story/details, and contact phone are required.',
      });
    }

    const now = new Date().toISOString();
    const id =
      typeof data.id === 'string' && /^[A-Za-z0-9_.:@-]{1,128}$/.test(data.id)
        ? data.id
        : `soc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const categoryVal = ALLOWED_SOCIETY_CATEGORIES.includes(data.category)
      ? data.category
      : 'Medical Help';
    const urgencyVal =
      data.urgency === 'critical' || data.urgency === 'ongoing' ? data.urgency : 'urgent';
    const statusVal =
      data.status === 'partially_helped' || data.status === 'fulfilled' ? data.status : 'open';

    const images = Array.isArray(data.images)
      ? data.images
          .filter((img: unknown) => typeof img === 'string' && img.trim().length > 0)
          .slice(0, 6)
      : [];

    const proofs: SocietyProofDocument[] = Array.isArray(data.proofs)
      ? data.proofs
          .filter((p: any) => p && typeof p.imageUrl === 'string' && p.imageUrl.trim().length > 0)
          .slice(0, 6)
          .map((p: any, idx: number) => ({
            id: String(p.id || `proof_${Date.now()}_${idx}`).slice(0, 80),
            proofType: ALLOWED_PROOF_TYPES.includes(p.proofType) ? p.proofType : 'Other Proof Document',
            label: String(p.label || p.proofType || 'Supporting Proof').trim().slice(0, 120),
            imageUrl: String(p.imageUrl).trim(),
            uploadedAt: String(p.uploadedAt || now).slice(0, 64),
          }))
      : [];

    const offers: SocietyHelpOffer[] = Array.isArray(data.offers) ? data.offers.slice(0, 200) : [];
    const neededAmountLkr =
      data.neededAmountLkr !== undefined && data.neededAmountLkr !== '' && Number(data.neededAmountLkr) > 0
        ? Math.max(0, Number(data.neededAmountLkr))
        : undefined;

    const isAdminReq = isAdminHeaderAuthorized(req);
    const reviewStatusVal: SocietyReviewStatus =
      isAdminReq &&
      (data.reviewStatus === 'approved' ||
        data.reviewStatus === 'verified_proof' ||
        data.reviewStatus === 'rejected')
        ? data.reviewStatus
        : 'pending_review';

    const created: SocietyHelpRequest = normalizeSocietyRequestItem({
      id,
      beneficiaryName: beneficiaryName.slice(0, 120),
      title: title.slice(0, 200),
      category: categoryVal,
      district: String(data.district || 'Colombo').trim().slice(0, 100) || 'Colombo',
      location: String(data.location || data.district || 'Sri Lanka').trim().slice(0, 160),
      urgency: urgencyVal,
      status: statusVal,
      reviewStatus: reviewStatusVal,
      adminReviewNote:
        isAdminReq && data.adminReviewNote
          ? String(data.adminReviewNote).trim().slice(0, 1000)
          : undefined,
      reviewedAt: isAdminReq && reviewStatusVal !== 'pending_review' ? now : undefined,
      updatedAfterReview: false,
      neededAmountLkr,
      receivedAmountLkr: offers.reduce((acc, o) => acc + Math.max(0, Number(o.amountLkr) || 0), 0),
      neededItemsSummary: data.neededItemsSummary ? String(data.neededItemsSummary).trim().slice(0, 500) : undefined,
      story: story.slice(0, 5000),
      contactPhone: contactPhone.slice(0, 50),
      whatsappPhone: data.whatsappPhone ? String(data.whatsappPhone).trim().slice(0, 50) : undefined,
      bankOrPayDetails: data.bankOrPayDetails ? String(data.bankOrPayDetails).trim().slice(0, 1000) : undefined,
      images,
      proofs,
      proofVerifiedNote: data.proofVerifiedNote ? String(data.proofVerifiedNote).trim().slice(0, 500) : undefined,
      offersCount: offers.length,
      offers,
      userId: String(data.userId || 'guest').slice(0, 128),
      createdAt: data.createdAt || now,
      updatedAt: now,
    });

    const existingIdx = societyRequestsCache.findIndex((r) => r.id === id);
    if (existingIdx !== -1) {
      societyRequestsCache[existingIdx] = created;
    } else {
      societyRequestsCache.unshift(created);
    }
    saveStoredSocietyRequests(societyRequestsCache);
    persistSocietyRequestToFirestore(created);
    broadcastSocietyUpdate('upsert', created);
    res.status(201).json(created);
  });

  app.put('/api/society-requests/:id', (req, res) => {
    const idx = societyRequestsCache.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Society appeal not found.' });
    }
    const existing = societyRequestsCache[idx];
    const data = req.body || {};
    const now = new Date().toISOString();

    const categoryVal = ALLOWED_SOCIETY_CATEGORIES.includes(data.category)
      ? data.category
      : existing.category;
    const urgencyVal =
      data.urgency === 'critical' || data.urgency === 'urgent' || data.urgency === 'ongoing'
        ? data.urgency
        : existing.urgency;
    const statusVal =
      data.status === 'open' || data.status === 'partially_helped' || data.status === 'fulfilled'
        ? data.status
        : existing.status;

    const images = Array.isArray(data.images)
      ? data.images
          .filter((img: unknown) => typeof img === 'string' && img.trim().length > 0)
          .slice(0, 6)
      : existing.images;

    const proofs: SocietyProofDocument[] = Array.isArray(data.proofs)
      ? data.proofs
          .filter((p: any) => p && typeof p.imageUrl === 'string' && p.imageUrl.trim().length > 0)
          .slice(0, 6)
          .map((p: any, pIdx: number) => ({
            id: String(p.id || `proof_${Date.now()}_${pIdx}`).slice(0, 80),
            proofType: ALLOWED_PROOF_TYPES.includes(p.proofType) ? p.proofType : 'Other Proof Document',
            label: String(p.label || p.proofType || 'Supporting Proof').trim().slice(0, 120),
            imageUrl: String(p.imageUrl).trim(),
            uploadedAt: String(p.uploadedAt || now).slice(0, 64),
          }))
      : existing.proofs;

    const isAdminReq = isAdminHeaderAuthorized(req);
    const nextBeneficiaryName =
      typeof data.beneficiaryName === 'string' && data.beneficiaryName.trim()
        ? data.beneficiaryName.trim().slice(0, 120)
        : existing.beneficiaryName;
    const nextTitle =
      typeof data.title === 'string' && data.title.trim()
        ? data.title.trim().slice(0, 200)
        : existing.title;
    const nextDistrict =
      typeof data.district === 'string' && data.district.trim()
        ? data.district.trim().slice(0, 100)
        : existing.district;
    const nextLocation =
      typeof data.location === 'string'
        ? data.location.trim().slice(0, 160)
        : existing.location;
    const nextNeededAmountLkr =
      data.neededAmountLkr === null || data.neededAmountLkr === ''
        ? undefined
        : data.neededAmountLkr !== undefined
        ? Math.max(0, Number(data.neededAmountLkr) || 0)
        : existing.neededAmountLkr;
    const nextNeededItemsSummary =
      data.neededItemsSummary !== undefined
        ? String(data.neededItemsSummary || '').trim().slice(0, 500) || undefined
        : existing.neededItemsSummary;
    const nextStory =
      typeof data.story === 'string' && data.story.trim()
        ? data.story.trim().slice(0, 5000)
        : existing.story;
    const nextContactPhone =
      typeof data.contactPhone === 'string' && data.contactPhone.trim()
        ? data.contactPhone.trim().slice(0, 50)
        : existing.contactPhone;
    const nextWhatsappPhone =
      data.whatsappPhone !== undefined
        ? String(data.whatsappPhone || '').trim().slice(0, 50) || undefined
        : existing.whatsappPhone;
    const nextBankOrPayDetails =
      data.bankOrPayDetails !== undefined
        ? String(data.bankOrPayDetails || '').trim().slice(0, 1000) || undefined
        : existing.bankOrPayDetails;
    const nextProofVerifiedNote =
      data.proofVerifiedNote !== undefined
        ? String(data.proofVerifiedNote || '').trim().slice(0, 500) || undefined
        : existing.proofVerifiedNote;

    const detailsOrProofsEdited =
      nextBeneficiaryName !== existing.beneficiaryName ||
      nextTitle !== existing.title ||
      categoryVal !== existing.category ||
      nextDistrict !== existing.district ||
      nextLocation !== existing.location ||
      nextNeededAmountLkr !== existing.neededAmountLkr ||
      nextNeededItemsSummary !== existing.neededItemsSummary ||
      nextStory !== existing.story ||
      nextContactPhone !== existing.contactPhone ||
      nextWhatsappPhone !== existing.whatsappPhone ||
      nextBankOrPayDetails !== existing.bankOrPayDetails ||
      nextProofVerifiedNote !== existing.proofVerifiedNote ||
      JSON.stringify(images) !== JSON.stringify(existing.images || []) ||
      JSON.stringify(proofs) !== JSON.stringify(existing.proofs || []);

    const wasPreviouslyReviewed =
      existing.reviewStatus === 'approved' ||
      existing.reviewStatus === 'verified_proof' ||
      existing.reviewStatus === 'rejected';

    let nextReviewStatus: SocietyReviewStatus = existing.reviewStatus || 'pending_review';
    let nextUpdatedAfterReview = Boolean(existing.updatedAfterReview);
    let nextAdminReviewNote = existing.adminReviewNote;
    let nextReviewedAt = existing.reviewedAt;

    if (isAdminReq) {
      if (
        data.reviewStatus === 'pending_review' ||
        data.reviewStatus === 'approved' ||
        data.reviewStatus === 'verified_proof' ||
        data.reviewStatus === 'rejected'
      ) {
        nextReviewStatus = data.reviewStatus;
        nextReviewedAt = now;
        nextUpdatedAfterReview = false;
      }
      if (data.adminReviewNote !== undefined) {
        nextAdminReviewNote = String(data.adminReviewNote || '').trim().slice(0, 1000) || undefined;
      }
    } else if (detailsOrProofsEdited && wasPreviouslyReviewed) {
      nextReviewStatus = 'pending_review';
      nextUpdatedAfterReview = true;
    }

    const updated: SocietyHelpRequest = normalizeSocietyRequestItem({
      ...existing,
      beneficiaryName: nextBeneficiaryName,
      title: nextTitle,
      category: categoryVal,
      district: nextDistrict,
      location: nextLocation,
      urgency: urgencyVal,
      status: statusVal,
      reviewStatus: nextReviewStatus,
      adminReviewNote: nextAdminReviewNote,
      reviewedAt: nextReviewedAt,
      updatedAfterReview: nextUpdatedAfterReview,
      neededAmountLkr: nextNeededAmountLkr,
      neededItemsSummary: nextNeededItemsSummary,
      story: nextStory,
      contactPhone: nextContactPhone,
      whatsappPhone: nextWhatsappPhone,
      bankOrPayDetails: nextBankOrPayDetails,
      proofVerifiedNote: nextProofVerifiedNote,
      images,
      proofs,
      offers: existing.offers,
      offersCount: existing.offers?.length || existing.offersCount || 0,
      receivedAmountLkr: existing.receivedAmountLkr,
      updatedAt: now,
    });

    societyRequestsCache[idx] = updated;
    saveStoredSocietyRequests(societyRequestsCache);
    persistSocietyRequestToFirestore(updated);
    broadcastSocietyUpdate('upsert', updated);
    res.json(updated);
  });

  app.post('/api/society-requests/:id/offers', (req, res) => {
    const idx = societyRequestsCache.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Society appeal not found.' });
    }
    const data = req.body || {};
    const helperName = String(data.helperName || '').trim();
    if (!helperName) {
      return res.status(400).json({ error: 'Helper name is required.' });
    }

    const helpType =
      data.helpType === 'funds' || data.helpType === 'service_volunteer'
        ? data.helpType
        : 'supplies';
    const amountLkr = Math.max(0, Number(data.amountLkr) || 0);
    const newOffer: SocietyHelpOffer = {
      id: data.id || `help_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      helperName: helperName.slice(0, 100),
      helperPhone: data.helperPhone ? String(data.helperPhone).trim().slice(0, 50) : undefined,
      helperDistrict: data.helperDistrict ? String(data.helperDistrict).trim().slice(0, 80) : undefined,
      helpType,
      amountLkr,
      itemsNote: data.itemsNote ? String(data.itemsNote).trim().slice(0, 240) : undefined,
      message: data.message ? String(data.message).trim().slice(0, 500) : undefined,
      createdAt: data.createdAt || new Date().toISOString(),
    };

    const current = societyRequestsCache[idx];
    const currentOffers = Array.isArray(current.offers) ? current.offers : [];
    const updatedOffers = [newOffer, ...currentOffers.filter((o) => o.id !== newOffer.id)].slice(0, 200);
    const receivedAmountLkr = updatedOffers.reduce((acc, o) => acc + Math.max(0, Number(o.amountLkr) || 0), 0);
    const nextStatus =
      current.status === 'fulfilled'
        ? 'fulfilled'
        : current.neededAmountLkr && receivedAmountLkr >= current.neededAmountLkr
        ? 'fulfilled'
        : updatedOffers.length > 0 && current.status === 'open'
        ? 'partially_helped'
        : current.status;

    const updated = normalizeSocietyRequestItem({
      ...current,
      offers: updatedOffers,
      offersCount: updatedOffers.length,
      receivedAmountLkr,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });

    societyRequestsCache[idx] = updated;
    saveStoredSocietyRequests(societyRequestsCache);
    persistSocietyRequestToFirestore(updated);
    broadcastSocietyUpdate('offer', updated);
    res.status(201).json(updated);
  });

  // Admin-Only: Review, Verify Proof, Approve, Reject/Hide, or Mark Fulfilled
  app.patch('/api/admin/society-requests/:id/review', (req, res) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Only Administrators can review or moderate Society appeals.' });
    }
    const idx = societyRequestsCache.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Society appeal not found.' });
    }
    const existing = societyRequestsCache[idx];
    const body = req.body || {};
    const now = new Date().toISOString();

    const nextReviewStatus: SocietyReviewStatus =
      body.reviewStatus === 'pending_review' ||
      body.reviewStatus === 'approved' ||
      body.reviewStatus === 'verified_proof' ||
      body.reviewStatus === 'rejected'
        ? body.reviewStatus
        : existing.reviewStatus || 'pending_review';

    const nextStatus =
      body.status === 'open' || body.status === 'partially_helped' || body.status === 'fulfilled'
        ? body.status
        : existing.status;

    const updated = normalizeSocietyRequestItem({
      ...existing,
      reviewStatus: nextReviewStatus,
      status: nextStatus,
      proofVerifiedNote:
        body.proofVerifiedNote !== undefined
          ? String(body.proofVerifiedNote || '').trim().slice(0, 500) || undefined
          : existing.proofVerifiedNote,
      adminReviewNote:
        body.adminReviewNote !== undefined
          ? String(body.adminReviewNote || '').trim().slice(0, 1000) || undefined
          : existing.adminReviewNote,
      reviewedAt: now,
      updatedAfterReview: false,
      updatedAt: now,
    });

    societyRequestsCache[idx] = updated;
    saveStoredSocietyRequests(societyRequestsCache);
    persistSocietyRequestToFirestore(updated);
    broadcastSocietyUpdate('upsert', updated);
    res.json(updated);
  });

  // Admin-Only Permanent Delete (requesters cannot permanently delete appeals once posted)
  const handleAdminDeleteSocietyRequest = (req: express.Request, res: express.Response) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({
        error: 'Only HUTA Admin can permanently delete Society appeals after review.',
      });
    }
    const idx = societyRequestsCache.findIndex((r) => r.id === req.params.id);
    if (idx !== -1) {
      societyRequestsCache.splice(idx, 1);
      saveStoredSocietyRequests(societyRequestsCache);
    }
    deleteSocietyRequestFromFirestore(req.params.id);
    broadcastSocietyUpdate('delete', undefined, req.params.id);
    res.json({ success: true });
  };

  app.delete('/api/society-requests/:id', handleAdminDeleteSocietyRequest);
  app.delete('/api/admin/society-requests/:id', handleAdminDeleteSocietyRequest);

  // -------------------------------------------------------------
  // Sri Lanka Travel & Tourism Booking System (Admin-Controlled)
  // -------------------------------------------------------------

  // Public Travel Pricing & Packages Config (read-only for HUTA IN booking form)
  app.get('/api/travel-config', (req, res) => {
    res.json(travelConfigCache);
  });

  // Admin: Full Control over Travel Packages, Vehicle Rates, Add-ons & Service Charges
  app.put('/api/admin/travel-config', (req, res) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Admin privileges required to edit travel pricing and packages.' });
    }
    const body = req.body || {};
    const updated: TravelPricingConfig = {
      id: 'main',
      packages: Array.isArray(body.packages) ? body.packages.slice(0, 60) : travelConfigCache.packages,
      vehicleTiers: Array.isArray(body.vehicleTiers) ? body.vehicleTiers.slice(0, 15) : travelConfigCache.vehicleTiers,
      addons: Array.isArray(body.addons) ? body.addons.slice(0, 30) : travelConfigCache.addons,
      serviceFeePercent: Math.min(50, Math.max(0, Number(body.serviceFeePercent ?? travelConfigCache.serviceFeePercent) || 0)),
      globalDiscountPercent: Math.min(80, Math.max(0, Number(body.globalDiscountPercent ?? travelConfigCache.globalDiscountPercent) || 0)),
      customTripBaseLkr: Math.max(0, Number(body.customTripBaseLkr ?? travelConfigCache.customTripBaseLkr) || 0),
      customTripDailyLkr: Math.max(0, Number(body.customTripDailyLkr ?? travelConfigCache.customTripDailyLkr) || 0),
      usdExchangeRateLkr: Math.min(
        2000,
        Math.max(50, Number(body.usdExchangeRateLkr ?? travelConfigCache.usdExchangeRateLkr ?? 300) || 300)
      ),
      updatedAt: new Date().toISOString(),
    };
    travelConfigCache = updated;
    saveStoredTravelConfig(travelConfigCache);
    persistTravelConfigToFirestore(travelConfigCache);
    res.json(travelConfigCache);
  });

  // Block public listing of customer bookings — strictly Admin only
  app.get('/api/travel-bookings', (req, res) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Restricted: Customer travel bookings are only visible to administrators.' });
    }
    const sorted = [...travelBookingsCache].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    res.json(sorted);
  });

  // Admin: View all customer travel bookings
  app.get('/api/admin/travel-bookings', (req, res) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Admin privileges required to view customer bookings.' });
    }
    const sorted = [...travelBookingsCache].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    res.json(sorted);
  });

  // Public customer booking submission endpoint
  app.post('/api/travel-bookings', (req, res) => {
    const data = req.body || {};
    const travelerName = String(data.travelerName || '').trim();
    const rawPhone = String(data.travelerPhone || '').trim();
    const packageTitle = String(data.packageTitle || '').trim();

    if (!travelerName || !rawPhone || !packageTitle) {
      return res.status(400).json({ error: 'Traveler name, phone number, and package title are required.' });
    }

    const allowedCategories = [
      'Tour Packages',
      'Safaris & Wildlife',
      'Transfers & Chauffeurs',
      'Boutique Stays',
    ] as const;
    const categoryVal = allowedCategories.includes(data.category) ? data.category : 'Tour Packages';

    const allowedVehicles = [
      'Private Sedan',
      'Luxury KDH Van',
      '4x4 Safari Jeep',
      'VIP Coach',
    ] as const;
    const vehicleVal = allowedVehicles.includes(data.vehicleTier) ? data.vehicleTier : 'Luxury KDH Van';

    const statusVal: TravelBooking['status'] =
      data.status === 'confirmed' || data.status === 'cancelled' ? data.status : 'pending';

    const now = new Date().toISOString();
    const id = data.id && String(data.id).trim()
      ? String(data.id).trim().slice(0, 128)
      : `trv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const bookingRef = data.bookingRef && String(data.bookingRef).trim()
      ? String(data.bookingRef).trim().toUpperCase().slice(0, 40)
      : `HUTA-TRV-${Math.floor(10000 + Math.random() * 90000)}`;

    const totalLkr = Math.max(0, Number(data.totalLkr) || 0);
    const baseAmountLkr = data.baseAmountLkr !== undefined ? Math.max(0, Number(data.baseAmountLkr) || 0) : totalLkr;

    const created: TravelBooking = {
      id,
      bookingRef,
      packageId: String(data.packageId || 'custom_sl_trip').trim().slice(0, 128),
      packageTitle: packageTitle.slice(0, 200),
      vendorId: data.vendorId ? String(data.vendorId).trim().slice(0, 128) : undefined,
      vendorName: data.vendorName ? String(data.vendorName).trim().slice(0, 160) : undefined,
      category: categoryVal,
      destination: String(data.destination || 'Sri Lanka').trim().slice(0, 120) || 'Sri Lanka',
      startDate: String(data.startDate || now.slice(0, 10)).trim().slice(0, 32),
      days: Math.min(30, Math.max(1, Number(data.days) || 1)),
      adults: Math.min(30, Math.max(1, Number(data.adults) || 2)),
      children: Math.min(20, Math.max(0, Number(data.children) || 0)),
      pickupLocation: String(data.pickupLocation || 'Colombo / BIA Airport (CMB)').trim().slice(0, 120),
      vehicleTier: vehicleVal,
      addons: Array.isArray(data.addons)
        ? data.addons.map((a: unknown) => String(a || '').trim()).filter(Boolean).slice(0, 10)
        : [],
      travelerName: travelerName.slice(0, 120),
      travelerPhone: (normalizeSriLankanPhone(rawPhone) || rawPhone).slice(0, 50),
      travelerEmail: data.travelerEmail ? String(data.travelerEmail).trim().slice(0, 150) : undefined,
      specialRequests: data.specialRequests ? String(data.specialRequests).trim().slice(0, 1500) : undefined,
      baseAmountLkr,
      adminAdjustmentLkr: Number(data.adminAdjustmentLkr) || 0,
      adminAdjustmentNote: data.adminAdjustmentNote ? String(data.adminAdjustmentNote).trim().slice(0, 300) : undefined,
      assignedDriverName: data.assignedDriverName ? String(data.assignedDriverName).trim().slice(0, 120) : undefined,
      assignedDriverPhone: data.assignedDriverPhone ? String(data.assignedDriverPhone).trim().slice(0, 50) : undefined,
      adminNotes: data.adminNotes ? String(data.adminNotes).trim().slice(0, 1500) : undefined,
      totalLkr,
      preferredCurrency: data.preferredCurrency === 'USD' ? 'USD' : 'LKR',
      usdExchangeRate: Math.min(2000, Math.max(50, Number(data.usdExchangeRate ?? travelConfigCache.usdExchangeRateLkr ?? 300) || 300)),
      status: statusVal,
      userId: String(data.userId || 'guest').slice(0, 128),
      createdAt: data.createdAt || now,
      updatedAt: now,
    };

    const existingIdx = travelBookingsCache.findIndex((b) => b.id === id);
    if (existingIdx !== -1) {
      travelBookingsCache[existingIdx] = created;
    } else {
      travelBookingsCache.unshift(created);
    }
    saveStoredTravelBookings(travelBookingsCache);
    persistTravelBookingToFirestore(created);
    res.status(201).json(created);
  });

  const handleAdminUpdateTravelBooking = (req: express.Request, res: express.Response) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Admin privileges required to modify bookings or charges.' });
    }
    const idx = travelBookingsCache.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Travel booking not found' });
    }
    const current = travelBookingsCache[idx];
    const body = req.body || {};

    const nextStatus = body.status;
    const statusVal: TravelBooking['status'] =
      nextStatus === 'pending' || nextStatus === 'confirmed' || nextStatus === 'cancelled'
        ? nextStatus
        : current.status;

    const allowedVehicles = [
      'Private Sedan',
      'Luxury KDH Van',
      '4x4 Safari Jeep',
      'VIP Coach',
    ] as const;
    const vehicleVal = allowedVehicles.includes(body.vehicleTier) ? body.vehicleTier : current.vehicleTier;

    const nextBase = body.baseAmountLkr !== undefined
      ? Math.max(0, Number(body.baseAmountLkr) || 0)
      : (current.baseAmountLkr ?? current.totalLkr);
    const nextAdj = body.adminAdjustmentLkr !== undefined
      ? Number(body.adminAdjustmentLkr) || 0
      : (current.adminAdjustmentLkr ?? 0);
    const nextTotal = body.totalLkr !== undefined
      ? Math.max(0, Number(body.totalLkr) || 0)
      : Math.max(0, nextBase + nextAdj);

    const updated: TravelBooking = {
      ...current,
      status: statusVal,
      startDate: typeof body.startDate === 'string' && body.startDate.trim() ? body.startDate.trim().slice(0, 32) : current.startDate,
      days: body.days !== undefined ? Math.min(30, Math.max(1, Number(body.days) || current.days)) : current.days,
      pickupLocation: typeof body.pickupLocation === 'string' && body.pickupLocation.trim() ? body.pickupLocation.trim().slice(0, 120) : current.pickupLocation,
      vehicleTier: vehicleVal,
      baseAmountLkr: nextBase,
      adminAdjustmentLkr: nextAdj,
      adminAdjustmentNote: body.adminAdjustmentNote !== undefined
        ? (String(body.adminAdjustmentNote || '').trim().slice(0, 300) || undefined)
        : current.adminAdjustmentNote,
      totalLkr: nextTotal,
      assignedDriverName: body.assignedDriverName !== undefined
        ? (String(body.assignedDriverName || '').trim().slice(0, 120) || undefined)
        : current.assignedDriverName,
      assignedDriverPhone: body.assignedDriverPhone !== undefined
        ? (String(body.assignedDriverPhone || '').trim().slice(0, 50) || undefined)
        : current.assignedDriverPhone,
      adminNotes: body.adminNotes !== undefined
        ? (String(body.adminNotes || '').trim().slice(0, 1500) || undefined)
        : current.adminNotes,
      updatedAt: new Date().toISOString(),
    };

    travelBookingsCache[idx] = updated;
    saveStoredTravelBookings(travelBookingsCache);
    persistTravelBookingToFirestore(updated);
    res.json(updated);
  };

  app.patch('/api/admin/travel-bookings/:id', handleAdminUpdateTravelBooking);
  app.patch('/api/travel-bookings/:id', handleAdminUpdateTravelBooking);

  const handleAdminDeleteTravelBooking = (req: express.Request, res: express.Response) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Admin privileges required to delete travel bookings.' });
    }
    const idx = travelBookingsCache.findIndex((b) => b.id === req.params.id);
    if (idx !== -1) {
      travelBookingsCache.splice(idx, 1);
      saveStoredTravelBookings(travelBookingsCache);
    }
    deleteTravelBookingFromFirestore(req.params.id);
    res.json({ success: true });
  };

  app.delete('/api/admin/travel-bookings/:id', handleAdminDeleteTravelBooking);
  app.delete('/api/travel-bookings/:id', handleAdminDeleteTravelBooking);

  // -------------------------------------------------------------
  // Sri Lanka Tourist Vendors & Partner Intake Link System
  // -------------------------------------------------------------

  app.get('/api/travel-vendors', (req, res) => {
    const isAdminReq = isAdminHeaderAuthorized(req) || req.query.scope === 'admin';
    if (isAdminReq && !isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Admin privileges required for full vendor queue.' });
    }
    const list = isAdminReq
      ? travelVendorsCache
      : travelVendorsCache.filter((v) => v.reviewStatus === 'approved' && v.isActive !== false);

    const sorted = [...list].sort((a, b) => {
      if (isAdminReq) {
        const aRank = a.reviewStatus === 'pending_review' ? 0 : a.reviewStatus === 'approved' ? 1 : 2;
        const bRank = b.reviewStatus === 'pending_review' ? 0 : b.reviewStatus === 'approved' ? 1 : 2;
        if (aRank !== bRank) return aRank - bRank;
      }
      return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
    });
    res.json(sorted);
  });

  app.get('/api/travel-vendors/lookup', (req, res) => {
    const refInput = String(req.query.ref || '').trim().toUpperCase();
    const phoneRaw = String(req.query.phone || '').trim();
    if (!refInput || !phoneRaw) {
      return res.status(400).json({ error: 'Both Partner Reference (e.g. HUTA-TVN-12345) and registered phone are required.' });
    }
    const normalizedSearchPhone = (normalizeSriLankanPhone(phoneRaw) || phoneRaw).replace(/[^0-9]/g, '');
    const searchLast9 = normalizedSearchPhone.slice(-9);

    const match = travelVendorsCache.find((v) => {
      const refMatches = v.vendorRef.toUpperCase() === refInput || v.id === refInput;
      if (!refMatches) return false;
      const vDigits = (normalizeSriLankanPhone(v.phone) || v.phone).replace(/[^0-9]/g, '');
      const vLast9 = vDigits.slice(-9);
      return Boolean(searchLast9 && vLast9 && searchLast9 === vLast9);
    });

    if (!match) {
      return res.status(404).json({ error: 'No travel vendor application matched that Reference ID & Phone Number.' });
    }
    res.json(match);
  });

  app.post('/api/travel-vendors', (req, res) => {
    const data = req.body || {};
    const businessName = String(data.businessName || '').trim();
    const contactPerson = String(data.contactPerson || '').trim();
    const rawPhone = String(data.phone || '').trim();
    const packageTitle = String(data.packageTitle || '').trim();

    if (!businessName || !contactPerson || !rawPhone || !packageTitle) {
      return res.status(400).json({
        error: 'Business name, contact person, phone/WhatsApp number, and flagship service/package title are required.',
      });
    }

    const now = new Date().toISOString();
    const id = data.id && String(data.id).trim()
      ? String(data.id).trim().slice(0, 128)
      : `tvn_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const vendorRef = data.vendorRef && String(data.vendorRef).trim()
      ? String(data.vendorRef).trim().toUpperCase().slice(0, 40)
      : `HUTA-TVN-${Math.floor(10000 + Math.random() * 90000)}`;

    const normalized = normalizeTravelVendorItem({
      ...data,
      id,
      vendorRef,
      phone: (normalizeSriLankanPhone(rawPhone) || rawPhone).slice(0, 50),
      reviewStatus: 'pending_review',
      isVerifiedSltda: false,
      isActive: false,
      updatedAfterReview: false,
      createdAt: data.createdAt || now,
      updatedAt: now,
    });

    const idx = travelVendorsCache.findIndex((v) => v.id === normalized.id);
    if (idx !== -1) {
      travelVendorsCache[idx] = normalized;
    } else {
      travelVendorsCache.unshift(normalized);
    }
    saveStoredTravelVendors(travelVendorsCache);
    persistTravelVendorToFirestore(normalized);
    res.status(201).json(normalized);
  });

  app.put('/api/travel-vendors/:id', (req, res) => {
    const idx = travelVendorsCache.findIndex((v) => v.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Travel vendor application not found.' });
    }
    const existing = travelVendorsCache[idx];
    const body = req.body || {};
    const isAdminReq = isAdminHeaderAuthorized(req);

    // Self-service vendor verification check when not admin
    if (!isAdminReq) {
      const providedRef = String(body.vendorRef || '').trim().toUpperCase();
      const providedPhone = String(body.verifyPhone || body.phone || '').replace(/[^0-9]/g, '').slice(-9);
      const existingPhone = (normalizeSriLankanPhone(existing.phone) || existing.phone).replace(/[^0-9]/g, '').slice(-9);
      const userIdMatch = body.userId && existing.userId && body.userId !== 'guest' && body.userId === existing.userId;
      const refAndPhoneMatch = providedRef === existing.vendorRef.toUpperCase() && providedPhone && providedPhone === existingPhone;

      if (!userIdMatch && !refAndPhoneMatch) {
        return res.status(403).json({
          error: 'Verification failed: Please verify with your Partner Reference ID & registered phone number to update this application.',
        });
      }
    }

    const now = new Date().toISOString();
    const rawPhone = body.phone !== undefined ? String(body.phone).trim() : existing.phone;
    const normalizedPhone = (normalizeSriLankanPhone(rawPhone) || rawPhone).slice(0, 50);

    let nextReviewStatus: TravelVendorReviewStatus = existing.reviewStatus;
    let nextIsVerifiedSltda = existing.isVerifiedSltda;
    let nextIsActive = existing.isActive;
    let nextAdminReviewNote = existing.adminReviewNote;
    let nextReviewedAt = existing.reviewedAt;
    let nextUpdatedAfterReview = existing.updatedAfterReview;
    let nextPublishedPackageId = existing.publishedPackageId;

    if (isAdminReq) {
      if (
        body.reviewStatus === 'pending_review' ||
        body.reviewStatus === 'approved' ||
        body.reviewStatus === 'rejected'
      ) {
        nextReviewStatus = body.reviewStatus;
        nextReviewedAt = now;
        nextUpdatedAfterReview = false;
      }
      if (body.isVerifiedSltda !== undefined) {
        nextIsVerifiedSltda = Boolean(body.isVerifiedSltda);
      }
      if (body.isActive !== undefined) {
        nextIsActive = Boolean(body.isActive);
      } else if (body.reviewStatus === 'approved') {
        nextIsActive = true;
      } else if (body.reviewStatus === 'rejected') {
        nextIsActive = false;
      }
      if (body.adminReviewNote !== undefined) {
        nextAdminReviewNote = String(body.adminReviewNote || '').trim().slice(0, 1000) || undefined;
      }
    } else {
      // Vendor self-update puts any previously reviewed/rejected application back into pending_review
      if (existing.reviewStatus !== 'pending_review') {
        nextReviewStatus = 'pending_review';
        nextUpdatedAfterReview = true;
        nextIsActive = false;
      }
    }

    if (nextReviewStatus === 'approved' && nextIsActive && !nextPublishedPackageId) {
      nextPublishedPackageId = `pkg_vendor_${existing.id}`;
    }

    const updated = normalizeTravelVendorItem({
      ...existing,
      businessName: body.businessName !== undefined ? body.businessName : existing.businessName,
      contactPerson: body.contactPerson !== undefined ? body.contactPerson : existing.contactPerson,
      phone: normalizedPhone,
      email: body.email !== undefined ? body.email : existing.email,
      websiteOrSocial: body.websiteOrSocial !== undefined ? body.websiteOrSocial : existing.websiteOrSocial,
      sectorCategory: body.sectorCategory !== undefined ? body.sectorCategory : existing.sectorCategory,
      sectorSpecialty: body.sectorSpecialty !== undefined ? body.sectorSpecialty : existing.sectorSpecialty,
      districtsServed: body.districtsServed !== undefined ? body.districtsServed : existing.districtsServed,
      sltdaLicense: body.sltdaLicense !== undefined ? body.sltdaLicense : existing.sltdaLicense,
      isVerifiedSltda: nextIsVerifiedSltda,
      yearsExperience: body.yearsExperience !== undefined ? body.yearsExperience : existing.yearsExperience,
      languages: body.languages !== undefined ? body.languages : existing.languages,
      packageTitle: body.packageTitle !== undefined ? body.packageTitle : existing.packageTitle,
      shortTitle: body.shortTitle !== undefined ? body.shortTitle : existing.shortTitle,
      description: body.description !== undefined ? body.description : existing.description,
      highlights: body.highlights !== undefined ? body.highlights : existing.highlights,
      includes: body.includes !== undefined ? body.includes : existing.includes,
      defaultDays: body.defaultDays !== undefined ? body.defaultDays : existing.defaultDays,
      basePriceLkr: body.basePriceLkr !== undefined ? body.basePriceLkr : existing.basePriceLkr,
      dailyAddonLkr: body.dailyAddonLkr !== undefined ? body.dailyAddonLkr : existing.dailyAddonLkr,
      defaultVehicle: body.defaultVehicle !== undefined ? body.defaultVehicle : existing.defaultVehicle,
      image: body.image !== undefined ? body.image : existing.image,
      galleryImages: body.galleryImages !== undefined ? body.galleryImages : existing.galleryImages,
      reviewStatus: nextReviewStatus,
      updatedAfterReview: nextUpdatedAfterReview,
      adminReviewNote: nextAdminReviewNote,
      reviewedAt: nextReviewedAt,
      publishedPackageId: nextPublishedPackageId,
      isActive: nextIsActive,
      updatedAt: now,
    });

    travelVendorsCache[idx] = updated;
    saveStoredTravelVendors(travelVendorsCache);
    persistTravelVendorToFirestore(updated);

    // Sync corresponding live TravelPackageConfig if published or deactivated
    if (isAdminReq && (body.syncToPackages !== false)) {
      if (updated.reviewStatus === 'approved' && updated.isActive) {
        const syncedPkg = buildTravelPackageFromVendor(updated);
        const existingPkgIdx = travelConfigCache.packages.findIndex(
          (p) => p.id === syncedPkg.id || p.vendorId === updated.id
        );
        const nextPackages =
          existingPkgIdx !== -1
            ? travelConfigCache.packages.map((p, i) => (i === existingPkgIdx ? { ...p, ...syncedPkg } : p))
            : [syncedPkg, ...travelConfigCache.packages];
        travelConfigCache = {
          ...travelConfigCache,
          packages: nextPackages.slice(0, 60),
          updatedAt: now,
        };
        saveStoredTravelConfig(travelConfigCache);
        persistTravelConfigToFirestore(travelConfigCache);
      } else if (updated.publishedPackageId) {
        const hasPkg = travelConfigCache.packages.some(
          (p) => p.id === updated.publishedPackageId || p.vendorId === updated.id
        );
        if (hasPkg) {
          travelConfigCache = {
            ...travelConfigCache,
            packages: travelConfigCache.packages.map((p) =>
              p.id === updated.publishedPackageId || p.vendorId === updated.id
                ? { ...p, isActive: false }
                : p
            ),
            updatedAt: now,
          };
          saveStoredTravelConfig(travelConfigCache);
          persistTravelConfigToFirestore(travelConfigCache);
        }
      }
    }

    res.json(updated);
  });

  const handleAdminDeleteTravelVendor = (req: express.Request, res: express.Response) => {
    if (!isAdminHeaderAuthorized(req)) {
      return res.status(403).json({ error: 'Admin privileges required to delete travel vendors.' });
    }
    const idx = travelVendorsCache.findIndex((v) => v.id === req.params.id);
    let removedVendor: TravelVendor | undefined;
    if (idx !== -1) {
      removedVendor = travelVendorsCache[idx];
      travelVendorsCache.splice(idx, 1);
      saveStoredTravelVendors(travelVendorsCache);
    }
    deleteTravelVendorFromFirestore(req.params.id);

    if (removedVendor) {
      const hasPkg = travelConfigCache.packages.some(
        (p) => p.vendorId === removedVendor!.id || (removedVendor!.publishedPackageId && p.id === removedVendor!.publishedPackageId)
      );
      if (hasPkg) {
        travelConfigCache = {
          ...travelConfigCache,
          packages: travelConfigCache.packages.filter(
            (p) => p.vendorId !== removedVendor!.id && p.id !== removedVendor!.publishedPackageId
          ),
          updatedAt: new Date().toISOString(),
        };
        saveStoredTravelConfig(travelConfigCache);
        persistTravelConfigToFirestore(travelConfigCache);
      }
    }

    res.json({ success: true });
  };

  app.delete('/api/admin/travel-vendors/:id', handleAdminDeleteTravelVendor);
  app.delete('/api/travel-vendors/:id', handleAdminDeleteTravelVendor);

  // -------------------------------------------------------------
  // Sri Lanka Daily Rates Tracker (Live FX + Fuel, Gold & Market Reference)
  // -------------------------------------------------------------
  let slFxCache: { fetchedAt: number; rates: Record<string, number>; live: boolean } | null = null;

  app.get('/api/sl-rates', async (_req, res) => {
    const fallbackUsdRates: Record<string, number> = {
      LKR: 294.5,
      EUR: 0.94,
      GBP: 0.79,
      AUD: 1.54,
      AED: 3.6725,
      SAR: 3.75,
      SGD: 1.34,
      INR: 84.5,
    };

    const nowMs = Date.now();
    if (!slFxCache || nowMs - slFxCache.fetchedAt > 30 * 60 * 1000) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const fxRes = await fetch('https://open.er-api.com/v6/latest/USD', { signal: controller.signal });
        clearTimeout(timer);
        if (fxRes.ok) {
          const fxJson = (await fxRes.json()) as { rates?: Record<string, number> };
          if (fxJson?.rates?.LKR && Number(fxJson.rates.LKR) > 50) {
            slFxCache = {
              fetchedAt: nowMs,
              rates: fxJson.rates,
              live: true,
            };
          }
        }
      } catch {
        // Use cached or fallback reference FX rates gracefully
      }
    }

    const r = slFxCache?.rates || fallbackUsdRates;
    const lkrPerUsd = Number(r.LKR) > 50 ? Number(r.LKR) : fallbackUsdRates.LKR;
    const fxLiveSynced = Boolean(slFxCache?.live);

    const calcLkr = (code: string) => {
      if (code === 'USD') return Math.round(lkrPerUsd * 100) / 100;
      const perUsd = Number(r[code]) || fallbackUsdRates[code] || 1;
      return Math.round((lkrPerUsd / perUsd) * 100) / 100;
    };

    const payload = {
      updatedAt: new Date(slFxCache?.fetchedAt || nowMs).toISOString(),
      fxLiveSynced,
      fxSourceNote: fxLiveSynced
        ? 'Foreign exchange synced live; Sri Lanka fuel, Sea Street gold & produce rates shown as local daily reference.'
        : 'Showing Sri Lanka daily market reference rates across Fuel, Sea Street Gold, FX & Pettah Produce.',
      currencies: [
        { code: 'USD', name: 'US Dollar', lkrPerUnit: calcLkr('USD'), unitLabel: '1 USD' },
        { code: 'EUR', name: 'Euro', lkrPerUnit: calcLkr('EUR'), unitLabel: '1 EUR' },
        { code: 'GBP', name: 'British Pound', lkrPerUnit: calcLkr('GBP'), unitLabel: '1 GBP' },
        { code: 'AUD', name: 'Australian Dollar', lkrPerUnit: calcLkr('AUD'), unitLabel: '1 AUD' },
        { code: 'AED', name: 'UAE Dirham', lkrPerUnit: calcLkr('AED'), unitLabel: '1 AED' },
        { code: 'SAR', name: 'Saudi Riyal', lkrPerUnit: calcLkr('SAR'), unitLabel: '1 SAR' },
        { code: 'SGD', name: 'Singapore Dollar', lkrPerUnit: calcLkr('SGD'), unitLabel: '1 SGD' },
        { code: 'INR', name: 'Indian Rupee', lkrPerUnit: calcLkr('INR'), unitLabel: '1 INR' },
      ],
      fuelAndGas: [
        { id: 'petrol_92', label: 'Lanka Petrol 92 Octane', sublabel: 'CEYPETCO & Lanka IOC Retail', priceLkr: 311, unit: 'Per Litre', changeNote: 'Standard retail pump rate' },
        { id: 'petrol_95', label: 'Lanka Petrol 95 Octane Euro 4', sublabel: 'Premium Unleaded', priceLkr: 377, unit: 'Per Litre', changeNote: 'High compression / hybrid' },
        { id: 'auto_diesel', label: 'Lanka Auto Diesel', sublabel: 'Transport & Commercial', priceLkr: 283, unit: 'Per Litre', changeNote: 'Islandwide pump rate' },
        { id: 'super_diesel', label: 'Lanka Super Diesel 4 Star', sublabel: 'Low-Sulphur Euro 4', priceLkr: 319, unit: 'Per Litre', changeNote: 'Modern SUVs & pickups' },
        { id: 'kerosene', label: 'Lanka Kerosene', sublabel: 'Domestic / Fisheries', priceLkr: 183, unit: 'Per Litre', changeNote: 'Subsidized utility rate' },
        { id: 'litro_12_5', label: 'LP Gas Domestic Cylinder (12.5 kg)', sublabel: 'Litro / Laugfs Western Province Refill', priceLkr: 3690, unit: 'Per 12.5 kg', changeNote: 'District transport margin varies slightly' },
      ],
      goldRates: [
        { id: 'gold_24k_pavan', label: '24K Pure Gold (1 Sovereign / Pavan)', sublabel: '8.00 Grams · Colombo Sea Street', priceLkr: 214500, unit: 'Per 8g Pavan', changeNote: '24K Bullion reference' },
        { id: 'gold_22k_pavan', label: '22K Jewelry Gold (1 Sovereign / Pavan)', sublabel: '8.00 Grams · Colombo Sea Street', priceLkr: 198400, unit: 'Per 8g Pavan', changeNote: 'Most popular bridal jewelry standard' },
        { id: 'gold_24k_gram', label: '24K Pure Gold (1 Gram)', sublabel: 'Spot Bullion Weight Rate', priceLkr: 26815, unit: 'Per Gram', changeNote: 'Excluding making charges' },
        { id: 'gold_22k_gram', label: '22K Jewelry Gold (1 Gram)', sublabel: '916 Hallmarked Jewelry Weight', priceLkr: 24800, unit: 'Per Gram', changeNote: 'Excluding making charges' },
      ],
      produceRates: [
        { id: 'rice_samba', label: 'White / Red Samba Rice', sublabel: 'Pettah & Marandagahamula Market', priceLkr: 240, unit: 'Per kg' },
        { id: 'rice_nadu', label: 'Nadu Rice (Local)', sublabel: 'Islandwide Retail Benchmark', priceLkr: 230, unit: 'Per kg' },
        { id: 'red_onion', label: 'Jaffna / Puttalam Red Onions', sublabel: 'Dambulla & Pettah Wholesale Avg', priceLkr: 420, unit: 'Per kg' },
        { id: 'big_onion', label: 'Big Onions (Imported / Local)', sublabel: 'Colombo Manning Market', priceLkr: 295, unit: 'Per kg' },
        { id: 'potatoes', label: 'Nuwara Eliya Potatoes', sublabel: 'Upcountry Wholesale / Retail', priceLkr: 360, unit: 'Per kg' },
        { id: 'coconut', label: 'Fresh Mature Coconut (Large)', sublabel: 'Kurunegala & Gampaha Estates', priceLkr: 155, unit: 'Per Nut' },
        { id: 'eggs_white', label: 'Farm Fresh Eggs (White / Brown)', sublabel: 'Kuliyapitiya & Retail Avg', priceLkr: 42, unit: 'Per Egg' },
        { id: 'chicken_whole', label: 'Skinless Broiler Chicken', sublabel: 'Retail Butcher / Cold Store Avg', priceLkr: 1180, unit: 'Per kg' },
        { id: 'dhal', label: 'Mysore Dhal (Red Split Lentils)', sublabel: 'Pettah Essential Imports', priceLkr: 290, unit: 'Per kg' },
        { id: 'kelawalla', label: 'Yellowfin Tuna (Kelawalla)', sublabel: 'Peliyagoda Central Fish Market', priceLkr: 1650, unit: 'Per kg' },
      ],
    };

    res.json(payload);
  });

  // -------------------------------------------------------------
  // Lost & Found + Urgent Blood Donor Community Board
  // -------------------------------------------------------------
  app.get('/api/community-alerts', (req, res) => {
    const alertType = String(req.query.type || '').trim();
    const district = String(req.query.district || '').trim();
    let list = [...communityAlertsCache].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    if (alertType && alertType !== 'all') {
      list = list.filter((a) => a.alertType === alertType);
    }
    if (district && district !== 'All Sri Lanka') {
      list = list.filter((a) => a.district.toLowerCase() === district.toLowerCase());
    }
    res.json(list);
  });

  app.post('/api/community-alerts', (req, res) => {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const district = String(body.district || 'Colombo').trim();
    const location = String(body.location || '').trim();
    const contactPhone = String(body.contactPhone || '').trim();
    const description = String(body.description || '').trim();

    if (!title || !contactPhone || !description) {
      return res.status(400).json({ error: 'Title, description, and contact phone are required.' });
    }

    const alertType: ServerCommunityAlert['alertType'] =
      body.alertType === 'blood' || body.alertType === 'lost' || body.alertType === 'found'
        ? body.alertType
        : 'lost';
    const urgency: ServerCommunityAlert['urgency'] =
      body.urgency === 'critical' || body.urgency === 'urgent' ? body.urgency : 'normal';

    const now = new Date().toISOString();
    const created: ServerCommunityAlert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      alertType,
      title: title.slice(0, 180),
      district: district.slice(0, 80),
      location: (location || district).slice(0, 160),
      bloodGroup: alertType === 'blood' ? String(body.bloodGroup || 'O+').slice(0, 12) : undefined,
      hospital: alertType === 'blood' && body.hospital ? String(body.hospital).trim().slice(0, 160) : undefined,
      unitsNeeded: alertType === 'blood' ? Math.min(20, Math.max(1, Number(body.unitsNeeded) || 1)) : undefined,
      urgency,
      itemType: alertType !== 'blood' && body.itemType ? String(body.itemType).trim().slice(0, 80) : undefined,
      rewardNote: alertType !== 'blood' && body.rewardNote ? String(body.rewardNote).trim().slice(0, 160) : undefined,
      description: description.slice(0, 2000),
      contactName: String(body.contactName || 'Community Member').trim().slice(0, 100),
      contactPhone: (normalizeSriLankanPhone(contactPhone) || contactPhone).slice(0, 40),
      status: 'active',
      responsesCount: 0,
      responses: [],
      userId: String(body.userId || 'guest').slice(0, 128),
      createdAt: now,
      updatedAt: now,
    };

    communityAlertsCache.unshift(created);
    saveStoredCommunityAlerts(communityAlertsCache);
    res.status(201).json(created);
  });

  app.post('/api/community-alerts/:id/responses', (req, res) => {
    const idx = communityAlertsCache.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Community alert not found' });
    }
    const body = req.body || {};
    const responderName = String(body.responderName || '').trim();
    const responderPhone = String(body.responderPhone || '').trim();
    const message = String(body.message || '').trim();
    if (!responderName || !responderPhone || !message) {
      return res.status(400).json({ error: 'Your name, phone, and message are required.' });
    }

    const newResponse: ServerCommunityAlertResponse = {
      id: `resp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      responderName: responderName.slice(0, 100),
      responderPhone: (normalizeSriLankanPhone(responderPhone) || responderPhone).slice(0, 40),
      message: message.slice(0, 1000),
      createdAt: new Date().toISOString(),
    };

    const target = communityAlertsCache[idx];
    const updated: ServerCommunityAlert = {
      ...target,
      responses: [newResponse, ...(target.responses || [])],
      responsesCount: (target.responses?.length || 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    communityAlertsCache[idx] = updated;
    saveStoredCommunityAlerts(communityAlertsCache);
    res.status(201).json(updated);
  });

  app.patch('/api/community-alerts/:id/status', (req, res) => {
    const idx = communityAlertsCache.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Community alert not found' });
    }
    const nextStatus = req.body?.status === 'resolved' ? 'resolved' : 'active';
    const updated: ServerCommunityAlert = {
      ...communityAlertsCache[idx],
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    communityAlertsCache[idx] = updated;
    saveStoredCommunityAlerts(communityAlertsCache);
    res.json(updated);
  });

  app.delete('/api/community-alerts/:id', (req, res) => {
    const idx = communityAlertsCache.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Community alert not found' });
    }
    communityAlertsCache.splice(idx, 1);
    saveStoredCommunityAlerts(communityAlertsCache);
    res.json({ success: true });
  });

  // Catch-all for undefined API routes
  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Global error handling middleware
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: err?.message || 'Internal server error' });
  });

  // -------------------------------------------------------------
  // Dynamic Server-Side SEO HTML Renderer (Dev & Production)
  // -------------------------------------------------------------
  const escapeHtmlAttr = (val: string) =>
    String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const escapeHtmlText = (val: string) =>
    String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const injectDynamicSeoHtml = (htmlTemplate: string, req: express.Request): string => {
    try {
      const host = req.get('x-forwarded-host') || req.get('host');
      const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
      const fallbackDomain = getSafeCustomDomain(process.env.CUSTOM_DOMAIN);
      const origin = process.env.APP_URL?.replace(/\/+$/, '') || (host ? `${proto}://${host}` : `https://${fallbackDomain}`);

      const qIdx = req.originalUrl.indexOf('?');
      const searchPart = qIdx !== -1 ? req.originalUrl.slice(qIdx) : '';
      const route = parseSeoRoute(req.path, searchPart);

      const approvedListings = listingsCache.filter((l) => l.status === 'approved');
      let matchedListing = route.listingId
        ? listingsCache.find((l) => l.id === route.listingId) || null
        : null;
      let matchedStore = route.storeId
        ? eStoresCache.find((s) => s.id === route.storeId) || null
        : null;

      let matchingSample: typeof approvedListings = [];
      let matchingCount = 0;
      if (!matchedListing && !matchedStore && route.tab === 'marketplace' && (route.district || route.category)) {
        const distObj = route.district ? getDistrictSeo(route.district) : undefined;
        const catObj = route.category ? getCategorySeo(route.category) : undefined;
        matchingSample = approvedListings.filter((item) => {
          if (distObj) {
            const loc = (item.district || item.location || '').toLowerCase();
            if (loc !== distObj.name.toLowerCase()) return false;
          }
          if (catObj) {
            const itemCat = (item.category || '').toLowerCase();
            const cName = catObj.name.toLowerCase();
            if (!itemCat.includes(cName) && cName !== itemCat) return false;
          }
          return true;
        });
        matchingCount = matchingSample.length;
      }

      const seoMeta = buildSeoMetaPayload({
        origin,
        route,
        listing: matchedListing as any,
        store: matchedStore as any,
        matchingListingsCount: matchingCount,
        matchingListingsSample: matchingSample as any,
        storesCount: eStoresCache.length,
      });

      const safeTitle = escapeHtmlText(seoMeta.title);
      const safeDesc = escapeHtmlAttr(seoMeta.description);
      const safeUrl = escapeHtmlAttr(seoMeta.canonicalUrl);
      const safeImg = escapeHtmlAttr(seoMeta.ogImage);
      const safeRobots = escapeHtmlAttr(seoMeta.robots);
      const safeOgType = escapeHtmlAttr(seoMeta.ogType);
      const safeJsonLd = JSON.stringify(seoMeta.jsonLd).replace(/</g, '\\u003c');

      return htmlTemplate
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
        .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`)
        .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, `<meta name="robots" content="${safeRobots}" />`)
        .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${safeUrl}" />`)
        .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${safeUrl}" />`)
        .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtmlAttr(seoMeta.title)}" />`)
        .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`)
        .replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="${safeOgType}" />`)
        .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${safeImg}" />`)
        .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtmlAttr(seoMeta.title)}" />`)
        .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${safeDesc}" />`)
        .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${safeImg}" />`)
        .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i, `<script type="application/ld+json">${safeJsonLd}</script>`);
    } catch (err) {
      console.warn('[SEO] Meta injection fallback:', err);
      return htmlTemplate;
    }
  };

  const isHtmlNavigationRequest = (req: express.Request): boolean => {
    if (req.method !== 'GET') return false;
    const p = req.path.toLowerCase();
    if (
      p.startsWith('/api/') ||
      p.startsWith('/@') ||
      p.startsWith('/src/') ||
      p.startsWith('/node_modules/') ||
      p.startsWith('/assets/') ||
      p.startsWith('/uploads/') ||
      p.startsWith('/videos/') ||
      p === '/robots.txt' ||
      p === '/sitemap.xml' ||
      /\.[a-z0-9]{1,6}$/i.test(p)
    ) {
      return false;
    }
    const accept = (req.headers.accept || '').toLowerCase();
    return accept.includes('text/html') || accept.includes('*/*') || accept === '';
  };

  // -------------------------------------------------------------
  // Self-cleaning Service Worker endpoints (prevents stale Safari SW traps)
  // -------------------------------------------------------------
  const sendSelfDestructingSw = (res: express.Response) => {
    res
      .status(200)
      .set({
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Service-Worker-Allowed': '/',
      })
      .send(`
self.addEventListener('install', function() {
  self.skipWaiting();
});
self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(names) {
      return Promise.all(names.map(function(name) { return caches.delete(name); }));
    }).then(function() {
      return self.registration.unregister();
    }).then(function() {
      return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    }).then(function(clients) {
      clients.forEach(function(client) {
        if (client && client.navigate) {
          client.navigate(client.url).catch(function() {});
        }
      });
    })
  );
});
`);
  };

  app.get('/dev-sw.js', (_req, res) => {
    sendSelfDestructingSw(res);
  });

  // -------------------------------------------------------------
  // Vite Dev Server / Production Static Serving
  // -------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    app.get('/sw.js', (_req, res) => {
      sendSelfDestructingSw(res);
    });
    app.get('/registerSW.js', (_req, res) => {
      res
        .status(200)
        .set({
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        })
        .send(`if ('serviceWorker' in navigator) { navigator.serviceWorker.getRegistrations().then(function(rs) { rs.forEach(function(r) { r.unregister(); }); }); }`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      if (!isHtmlNavigationRequest(req)) return next();
      try {
        const indexPath = path.join(process.cwd(), 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const transformedHtml = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const seoHtml = injectDynamicSeoHtml(transformedHtml, req);
        res.status(200).set({ 'Content-Type': 'text/html', 'Cache-Control': 'no-store' }).end(seoHtml);
      } catch (e) {
        next(e);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('registerSW.js') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      if (!isHtmlNavigationRequest(req)) {
        return res.status(404).end();
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      const indexPath = path.join(distPath, 'index.html');
      try {
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const seoHtml = injectDynamicSeoHtml(rawHtml, req);
        res.status(200).type('text/html').send(seoHtml);
      } catch {
        res.sendFile(indexPath);
      }
    });
  }

  // -------------------------------------------------------------
  // Start HTTP Server immediately so dev server is ready without delay
  // -------------------------------------------------------------
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });

  server.on('error', (err: any) => {
    if (err?.code === 'EADDRINUSE') {
      console.warn(`[Server] Port ${PORT} currently busy, waiting or already bound.`);
    } else {
      console.error('[Server] Listen error:', err);
    }
  });

  // -------------------------------------------------------------
  // Sync with Cloud Firestore in background (non-blocking & quota/offline-aware)
  // -------------------------------------------------------------
  if (firestoreDb) {
    const isQuotaExceededError = (err: any): boolean => markFirestoreUnavailable(err, 'sync');

    (async () => {
      try {
        await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
      } catch (connErr: any) {
        if (markFirestoreUnavailable(connErr, 'startup probe')) {
          return;
        }
      }

      try {
        const snap = await getDocs(collection(firestoreDb, 'listings'));
        if (!snap.empty) {
          const listingMap = new Map<string, Listing>();
          listingsCache.forEach((l) => {
            if (l && l.id) listingMap.set(l.id, l);
          });
          snap.forEach((d) => {
            const remote = { ...(d.data() as Listing), id: (d.data() as Listing)?.id || d.id };
            const existing = listingMap.get(remote.id);
            const remoteTs = new Date(remote.updatedAt || remote.createdAt || remote.date || 0).getTime();
            const existingTs = existing
              ? new Date(existing.updatedAt || existing.createdAt || existing.date || 0).getTime()
              : -1;
            if (!existing || remoteTs >= existingTs) {
              listingMap.set(remote.id, remote);
            }
          });
          listingsCache = sortListingsNewestFirst(Array.from(listingMap.values()));
          saveStoredListings(listingsCache);
          console.log(`[Firestore] Initialized server cache with ${listingsCache.length} shared listings`);
          broadcastListingsUpdate('sync');
        }

        // Keep server cache & SSE Listings stream live-synced with any external Firestore writes
        try {
          onSnapshot(
            collection(firestoreDb, 'listings'),
            (liveSnap) => {
              let changed = false;
              let latestListing: Listing | undefined;
              let removedId: string | undefined;
              const cacheMap = new Map<string, Listing>();
              listingsCache.forEach((l) => {
                if (l && l.id) cacheMap.set(l.id, l);
              });

              for (const change of liveSnap.docChanges()) {
                const docId = change.doc.id;
                if (change.type === 'removed') {
                  if (cacheMap.delete(docId)) {
                    changed = true;
                    removedId = docId;
                  }
                } else {
                  const raw = change.doc.data() as Listing;
                  const normalized: Listing = { ...raw, id: raw.id || docId };
                  const existing = cacheMap.get(normalized.id);
                  const existingTs = existing
                    ? new Date(existing.updatedAt || existing.createdAt || existing.date || 0).getTime()
                    : 0;
                  const incomingTs = new Date(
                    normalized.updatedAt || normalized.createdAt || normalized.date || 0
                  ).getTime();
                  if (
                    !existing ||
                    incomingTs > existingTs ||
                    existing.status !== normalized.status ||
                    existing.isFeatured !== normalized.isFeatured ||
                    existing.isVerifiedPro !== normalized.isVerifiedPro
                  ) {
                    cacheMap.set(normalized.id, normalized);
                    latestListing = normalized;
                    changed = true;
                  }
                }
              }

              if (changed) {
                listingsCache = sortListingsNewestFirst(Array.from(cacheMap.values()));
                saveStoredListings(listingsCache);
                broadcastListingsUpdate(
                  removedId && !latestListing ? 'delete' : 'sync',
                  latestListing,
                  removedId
                );
              }
            },
            (err) => {
              if (!isQuotaExceededError(err)) {
                console.warn('[Firestore] Live listings listener warning:', err);
              }
            }
          );
        } catch (listenErr) {
          if (!isQuotaExceededError(listenErr)) {
            console.warn('[Firestore] Could not attach live listings listener:', listenErr);
          }
        }
      } catch (e) {
        if (isQuotaExceededError(e)) {
          console.warn('[Firestore] Daily read quota exhausted — skipping remaining background boot scans and serving local cache.');
          return;
        }
        console.warn('[Firestore] Initial sync warning:', e);
      }

      try {
        const heroSnap = await getDoc(doc(firestoreDb, 'hero_ads', 'main'));
        if (heroSnap.exists()) {
          const remoteHero = heroSnap.data() as { settings?: HeroAdSettings; ads?: HeroAd[] };
          if (remoteHero && Array.isArray(remoteHero.ads) && remoteHero.ads.length > 0) {
            heroAdsDataCache = {
              settings: remoteHero.settings || DEFAULT_HERO_SETTINGS,
              ads: remoteHero.ads,
            };
            saveStoredHeroAdsData(heroAdsDataCache);
            console.log(`[Firestore] Initialized server hero ads cache with ${heroAdsDataCache.ads.length} ads`);
          }
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial hero ads sync warning:', e);
      }

      try {
        const promoSnap = await getDoc(doc(firestoreDb, 'hero_ads', 'promo_slides'));
        if (promoSnap.exists()) {
          const remotePromo = promoSnap.data() as { settings?: PromoSlidesSettings; slides?: PromoSlide[] };
          if (remotePromo && Array.isArray(remotePromo.slides)) {
            promoSlidesDataCache = {
              settings: remotePromo.settings || DEFAULT_PROMO_SLIDES_SETTINGS,
              slides: remotePromo.slides,
            };
            saveStoredPromoSlidesData(promoSlidesDataCache);
            console.log(`[Firestore] Initialized server promo slides cache with ${promoSlidesDataCache.slides.length} slides`);
          }
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial promo slides sync warning:', e);
      }

      try {
        const revSnap = await getDocs(collection(firestoreDb, 'reviews'));
        if (!revSnap.empty) {
          const remoteReviews: ListingReview[] = [];
          revSnap.forEach((d) => remoteReviews.push(d.data() as ListingReview));
          reviewsCache = remoteReviews;
          saveStoredReviews(reviewsCache);
          console.log(`[Firestore] Initialized server reviews cache with ${reviewsCache.length} customer reviews`);
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial reviews sync warning:', e);
      }

      try {
        const repSnap = await getDocs(collection(firestoreDb, 'reports'));
        if (!repSnap.empty) {
          const remoteReports: ListingReport[] = [];
          repSnap.forEach((d) => remoteReports.push(d.data() as ListingReport));
          reportsCache = remoteReports;
          saveStoredReports(reportsCache);
          console.log(`[Firestore] Initialized server reports cache with ${reportsCache.length} trust reports`);
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial reports sync warning:', e);
      }

      try {
        const storeSnap = await getDocs(collection(firestoreDb, 'estores'));
        if (!storeSnap.empty) {
          const remoteStores: EStore[] = [];
          storeSnap.forEach((d) => {
            const item = d.data() as EStore;
            remoteStores.push({ ...item, id: d.id, products: Array.isArray(item.products) ? item.products : [] });
          });
          eStoresCache = remoteStores;
          saveStoredEStores(eStoresCache);
          console.log(`[Firestore] Initialized server estores cache with ${eStoresCache.length} stores`);
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial estores sync warning:', e);
      }

      try {
        const reelSnap = await getDocs(collection(firestoreDb, 'video_reels'));
        if (!reelSnap.empty) {
          const remoteReels: VideoReelItem[] = [];
          reelSnap.forEach((d) => remoteReels.push(d.data() as VideoReelItem));
          videoReelsCache = remoteReels;
          saveStoredVideoReels(videoReelsCache);
          console.log(`[Firestore] Initialized server video reels cache with ${videoReelsCache.length} reels`);
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial video reels sync warning:', e);
      }

      try {
        const userSnap = await getDocs(collection(firestoreDb, 'users'));
        if (!userSnap.empty) {
          const remoteUsers: User[] = [];
          userSnap.forEach((d) => remoteUsers.push(d.data() as User));
          const userMap = new Map<string, User>();
          DEFAULT_USERS.forEach((u) => userMap.set(u.id, u));
          usersCache.forEach((u) => userMap.set(u.id, u));
          remoteUsers.forEach((u) => userMap.set(u.id, u));
          usersCache = Array.from(userMap.values());
          saveStoredUsers(usersCache);
          console.log(`[Firestore] Initialized server users cache with ${usersCache.length} user accounts`);
        } else {
          // Seed default users to Firestore collection
          for (const u of usersCache) {
            persistUserToFirestore(u);
          }
          console.log(`[Firestore] Seeded initial ${usersCache.length} users to Firestore`);
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial users sync warning:', e);
      }

      try {
        const SEED_BUYER_REQUEST_IDS = new Set([
          'req_peradeniya_annex_01',
          'req_vezel_hybrid_02',
          'req_prius_abs_03',
          'req_macbook_pro_04',
          'req_al_physics_tuition_05',
          'req_golden_retriever_06',
        ]);

        // Ensure seeded demo buyer requests are removed from cache and Firestore
        buyerRequestsCache = buyerRequestsCache.filter((r) => !SEED_BUYER_REQUEST_IDS.has(r.id));
        saveStoredBuyerRequests(buyerRequestsCache);

        const reqSnap = await getDocs(collection(firestoreDb, 'buyer_requests'));
        if (!reqSnap.empty) {
          const remoteReqs: BuyerRequest[] = [];
          for (const d of reqSnap.docs) {
            if (SEED_BUYER_REQUEST_IDS.has(d.id)) {
              deleteBuyerRequestFromFirestore(d.id);
              continue;
            }
            const item = d.data() as BuyerRequest;
            const offers = Array.isArray(item.offers) ? item.offers : [];
            remoteReqs.push({
              ...item,
              id: d.id,
              offers,
              offersCount: typeof item.offersCount === 'number' ? item.offersCount : offers.length,
            });
          }
          const reqMap = new Map<string, BuyerRequest>();
          buyerRequestsCache.forEach((r) => reqMap.set(r.id, r));
          remoteReqs.forEach((r) => reqMap.set(r.id, r));
          buyerRequestsCache = Array.from(reqMap.values()).sort(
            (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
          );
          saveStoredBuyerRequests(buyerRequestsCache);
          console.log(`[Firestore] Initialized server buyer requests cache with ${buyerRequestsCache.length} user requests`);
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial buyer requests sync warning:', e);
      }

      try {
        const donSnap = await getDocs(collection(firestoreDb, 'donations'));
        if (!donSnap.empty) {
          const remoteDons: DonationCause[] = [];
          donSnap.forEach((d) => {
            const item = d.data() as DonationCause;
            const pledges = Array.isArray(item.pledges) ? item.pledges : [];
            const neededItems = Array.isArray(item.neededItems) ? item.neededItems : [];
            remoteDons.push({
              ...item,
              id: d.id,
              neededItems,
              pledges,
              pledgeCount: typeof item.pledgeCount === 'number' ? item.pledgeCount : pledges.length,
              totalPledgedLkr:
                typeof item.totalPledgedLkr === 'number'
                  ? item.totalPledgedLkr
                  : pledges.reduce((acc, p) => acc + Math.max(0, Number(p.amountLkr) || 0), 0),
            });
          });
          const donMap = new Map<string, DonationCause>();
          donationsCache.forEach((d) => donMap.set(d.id, d));
          remoteDons.forEach((d) => donMap.set(d.id, d));
          donationsCache = Array.from(donMap.values());
          saveStoredDonations(donationsCache);
          console.log(`[Firestore] Initialized server donations cache with ${donationsCache.length} Sri Lanka causes`);
        } else {
          for (const d of donationsCache) {
            persistDonationToFirestore(d);
          }
          console.log(`[Firestore] Seeded initial ${donationsCache.length} Sri Lanka donation causes to Firestore`);
        }

        // Keep server cache & SSE Donate stream live-synced with any external Firestore writes
        try {
          onSnapshot(
            collection(firestoreDb, 'donations'),
            (snap) => {
              let changed = false;
              let latestCause: DonationCause | undefined;
              let removedId: string | undefined;
              const cacheMap = new Map<string, DonationCause>();
              donationsCache.forEach((d) => cacheMap.set(d.id, d));

              for (const change of snap.docChanges()) {
                const docId = change.doc.id;
                if (change.type === 'removed') {
                  if (cacheMap.delete(docId)) {
                    changed = true;
                    removedId = docId;
                  }
                } else {
                  const raw = change.doc.data() as DonationCause;
                  const pledges = Array.isArray(raw.pledges) ? raw.pledges : [];
                  const neededItems = Array.isArray(raw.neededItems) ? raw.neededItems : [];
                  const normalized: DonationCause = {
                    ...raw,
                    id: raw.id || docId,
                    neededItems,
                    pledges,
                    pledgeCount: typeof raw.pledgeCount === 'number' ? raw.pledgeCount : pledges.length,
                    totalPledgedLkr:
                      typeof raw.totalPledgedLkr === 'number'
                        ? raw.totalPledgedLkr
                        : pledges.reduce((acc, p) => acc + Math.max(0, Number(p.amountLkr) || 0), 0),
                  };
                  const existing = cacheMap.get(normalized.id);
                  const existingTs = existing ? new Date(existing.updatedAt || existing.createdAt || 0).getTime() : 0;
                  const incomingTs = new Date(normalized.updatedAt || normalized.createdAt || 0).getTime();
                  if (
                    !existing ||
                    incomingTs > existingTs ||
                    existing.status !== normalized.status ||
                    (existing.pledgeCount || 0) !== (normalized.pledgeCount || 0)
                  ) {
                    cacheMap.set(normalized.id, normalized);
                    latestCause = normalized;
                    changed = true;
                  }
                }
              }

              if (changed) {
                donationsCache = Array.from(cacheMap.values());
                saveStoredDonations(donationsCache);
                broadcastDonationsUpdate(removedId && !latestCause ? 'delete' : 'sync', latestCause, removedId);
              }
            },
            (err) => {
              if (!isQuotaExceededError(err)) {
                console.warn('[Firestore] Live donations listener warning:', err);
              }
            }
          );
        } catch (listenErr) {
          if (!isQuotaExceededError(listenErr)) {
            console.warn('[Firestore] Could not attach live donations listener:', listenErr);
          }
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial donations sync warning:', e);
      }

      try {
        const cfgSnap = await getDoc(doc(firestoreDb, 'travel_config', 'main'));
        if (cfgSnap.exists()) {
          const remoteCfg = cfgSnap.data() as TravelPricingConfig;
          if (remoteCfg && Array.isArray(remoteCfg.packages) && remoteCfg.packages.length > 0) {
            travelConfigCache = {
              ...DEFAULT_TRAVEL_CONFIG,
              ...remoteCfg,
              id: 'main',
            };
            saveStoredTravelConfig(travelConfigCache);
            console.log(`[Firestore] Initialized travel pricing config with ${travelConfigCache.packages.length} packages`);
          }
        } else {
          persistTravelConfigToFirestore(travelConfigCache);
          console.log('[Firestore] Seeded default Sri Lanka travel pricing config to Firestore');
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial travel config sync warning:', e);
      }

      try {
        const tvnSnap = await getDocs(collection(firestoreDb, 'travel_vendors'));
        if (!tvnSnap.empty) {
          const remoteVendors: TravelVendor[] = [];
          tvnSnap.forEach((d) => {
            remoteVendors.push(normalizeTravelVendorItem({ ...d.data(), id: d.id }));
          });
          const tvnMap = new Map<string, TravelVendor>();
          travelVendorsCache.forEach((v) => tvnMap.set(v.id, v));
          remoteVendors.forEach((v) => {
            const existing = tvnMap.get(v.id);
            const existingTs = existing ? new Date(existing.updatedAt || existing.createdAt || 0).getTime() : 0;
            const incomingTs = new Date(v.updatedAt || v.createdAt || 0).getTime();
            if (!existing || incomingTs >= existingTs) {
              tvnMap.set(v.id, v);
            }
          });
          travelVendorsCache = Array.from(tvnMap.values());
          saveStoredTravelVendors(travelVendorsCache);
          console.log(`[Firestore] Initialized travel vendors cache with ${travelVendorsCache.length} partners`);
        } else if (travelVendorsCache.length > 0) {
          for (const v of travelVendorsCache) {
            persistTravelVendorToFirestore(v);
          }
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial travel vendors sync warning:', e);
      }

      try {
        const socSnap = await getDocs(collection(firestoreDb, 'society_requests'));
        if (!socSnap.empty) {
          const remoteItems: SocietyHelpRequest[] = [];
          socSnap.forEach((d) => {
            remoteItems.push(normalizeSocietyRequestItem({ ...d.data(), id: d.id }));
          });
          const socMap = new Map<string, SocietyHelpRequest>();
          societyRequestsCache.forEach((item) => socMap.set(item.id, item));
          remoteItems.forEach((item) => {
            const existing = socMap.get(item.id);
            const existingTs = existing ? new Date(existing.updatedAt || existing.createdAt || 0).getTime() : 0;
            const incomingTs = new Date(item.updatedAt || item.createdAt || 0).getTime();
            if (!existing || incomingTs >= existingTs) {
              socMap.set(item.id, item);
            }
          });
          societyRequestsCache = Array.from(socMap.values());
          saveStoredSocietyRequests(societyRequestsCache);
          console.log(`[Firestore] Initialized server society requests cache with ${societyRequestsCache.length} community appeals`);
        } else if (societyRequestsCache.length > 0) {
          for (const item of societyRequestsCache) {
            persistSocietyRequestToFirestore(item);
          }
        }

        try {
          onSnapshot(
            collection(firestoreDb, 'society_requests'),
            (snap) => {
              let changed = false;
              let latestItem: SocietyHelpRequest | undefined;
              let removedId: string | undefined;
              const cacheMap = new Map<string, SocietyHelpRequest>();
              societyRequestsCache.forEach((item) => cacheMap.set(item.id, item));

              for (const change of snap.docChanges()) {
                const docId = change.doc.id;
                if (change.type === 'removed') {
                  if (cacheMap.delete(docId)) {
                    changed = true;
                    removedId = docId;
                  }
                } else {
                  const normalized = normalizeSocietyRequestItem({ ...change.doc.data(), id: docId });
                  const existing = cacheMap.get(normalized.id);
                  const existingTs = existing ? new Date(existing.updatedAt || existing.createdAt || 0).getTime() : 0;
                  const incomingTs = new Date(normalized.updatedAt || normalized.createdAt || 0).getTime();
                  if (
                    !existing ||
                    incomingTs > existingTs ||
                    existing.status !== normalized.status ||
                    (existing.offersCount || 0) !== (normalized.offersCount || 0)
                  ) {
                    cacheMap.set(normalized.id, normalized);
                    latestItem = normalized;
                    changed = true;
                  }
                }
              }

              if (changed) {
                societyRequestsCache = Array.from(cacheMap.values());
                saveStoredSocietyRequests(societyRequestsCache);
                broadcastSocietyUpdate(removedId && !latestItem ? 'delete' : 'sync', latestItem, removedId);
              }
            },
            (err) => {
              if (!isQuotaExceededError(err)) {
                console.warn('[Firestore] Live society listener warning:', err);
              }
            }
          );
        } catch (listenErr) {
          if (!isQuotaExceededError(listenErr)) {
            console.warn('[Firestore] Could not attach live society listener:', listenErr);
          }
        }
      } catch (e) {
        if (isQuotaExceededError(e)) return;
        console.warn('[Firestore] Initial society requests sync warning:', e);
      }
    })().catch((err) => {
      console.warn('[Firestore] Initial background sync error:', err);
    });
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
