import { Listing, User } from '../types';

const RESERVED_USER_IDS = new Set([
  'guest',
  'system',
  'admin',
  'official_sl',
  'seed_community',
  'admin_portal_session',
]);

export function normalizeListingPhone(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.startsWith('94') && digits.length >= 11) return '0' + digits.substring(2);
  if (digits.length === 9) return '0' + digits;
  return digits;
}

function isValidPhoneDigits(normalized: string): boolean {
  return normalized.length >= 9 && normalized.length <= 12;
}

export function isLegacyUnownedListing(listing: Pick<Listing, 'userId'>): boolean {
  const uid = (listing.userId || '').trim();
  return !uid || uid === 'guest' || uid === 'system';
}

/**
 * Checks whether the currently authenticated customer account owns a listing.
 * - Matches `listing.userId` directly when the ad belongs to a registered user ID.
 * - Only falls back to validated Sri Lankan phone matching for legacy ads without an account userId.
 * - Never grants ownership based on browser localStorage alone.
 */
export function isListingOwnedByUser(
  listing: Pick<Listing, 'userId' | 'phone'> | null | undefined,
  user: User | null | undefined
): boolean {
  if (!listing || !user || !user.id) return false;

  const listingUserId = (listing.userId || '').trim();
  if (listingUserId && !RESERVED_USER_IDS.has(listingUserId)) {
    return listingUserId === user.id;
  }

  // Legacy ads posted before account login was required (no real userId)
  if (!isLegacyUnownedListing(listing)) {
    return false;
  }

  const adPhone = normalizeListingPhone(listing.phone);
  if (!isValidPhoneDigits(adPhone)) return false;

  const userPhone = normalizeListingPhone(user.phone);
  if (isValidPhoneDigits(userPhone) && userPhone === adPhone) return true;

  const rawUsername = (user.username || '').trim();
  if (/^[+0-9\s\-()]+$/.test(rawUsername)) {
    const userUsernamePhone = normalizeListingPhone(rawUsername);
    if (isValidPhoneDigits(userUsernamePhone) && userUsernamePhone === adPhone) return true;
  }

  return false;
}
