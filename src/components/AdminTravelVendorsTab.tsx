import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ExternalLink,
  Link2,
  MapPin,
  Pencil,
  Phone,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
  Save,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import {
  TravelPackageCategory,
  TravelVehicleTier,
  TravelVendor,
  TravelVendorReviewStatus,
  TravelVendorSpecialty,
} from '../types';
import { api } from '../services/api';
import {
  TRAVEL_IMAGE_PRESETS,
  formatUsdFromLkr,
  getEffectiveUsdRate,
  lkrToUsd,
  resolveTravelImage,
  usdToLkr,
} from '../utils/travelPricing';

const CATEGORIES: TravelPackageCategory[] = [
  'Tour Packages',
  'Safaris & Wildlife',
  'Transfers & Chauffeurs',
  'Boutique Stays',
];

const SPECIALTIES: TravelVendorSpecialty[] = [
  'Tour Operator & DMC',
  '4x4 Wildlife Safari Jeep',
  'Tourist Chauffeur & Fleet',
  'Boutique Hotel / Villa / Stay',
  'Adventure & Water Sports',
  'Ayurveda & Wellness Retreat',
  'Licensed National / Chauffeur Guide',
];

const VEHICLES: TravelVehicleTier[] = [
  'Private Sedan',
  'Luxury KDH Van',
  '4x4 Safari Jeep',
  'VIP Coach',
];

interface AdminTravelVendorsTabProps {
  vendors: TravelVendor[];
  isLoading: boolean;
  usdRate?: number;
  onVendorsChange: React.Dispatch<React.SetStateAction<TravelVendor[]>>;
  onSyncConfigRefresh: () => void;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminTravelVendorsTab: React.FC<AdminTravelVendorsTabProps> = ({
  vendors,
  isLoading,
  usdRate,
  onVendorsChange,
  onSyncConfigRefresh,
  onToast,
}) => {
  const effectiveUsdRate = getEffectiveUsdRate(usdRate);

  // Shareable Intake Link Builder
  const [linkSectorPreset, setLinkSectorPreset] = useState<'all' | 'tours' | 'safari' | 'transfers' | 'stays'>('all');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedWhatsapp, setCopiedWhatsapp] = useState(false);

  // Filter & Search
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_review' | 'updated' | 'approved' | 'rejected'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Full Review & Edit Modal State
  const [editingVendor, setEditingVendor] = useState<TravelVendor | null>(null);
  const [editBusinessName, setEditBusinessName] = useState('');
  const [editContactPerson, setEditContactPerson] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [editCategory, setEditCategory] = useState<TravelPackageCategory>('Tour Packages');
  const [editSpecialty, setEditSpecialty] = useState<TravelVendorSpecialty>('Tour Operator & DMC');
  const [editDistricts, setEditDistricts] = useState('');
  const [editSltdaLicense, setEditSltdaLicense] = useState('');
  const [editVerifiedSltda, setEditVerifiedSltda] = useState(false);
  const [editPackageTitle, setEditPackageTitle] = useState('');
  const [editShortTitle, setEditShortTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editHighlightsText, setEditHighlightsText] = useState('');
  const [editIncludes, setEditIncludes] = useState('');
  const [editDays, setEditDays] = useState(2);
  const [editBasePriceLkr, setEditBasePriceLkr] = useState(35000);
  const [editDailyAddonLkr, setEditDailyAddonLkr] = useState(14000);
  const [editVehicle, setEditVehicle] = useState<TravelVehicleTier>('Luxury KDH Van');
  const [editImage, setEditImage] = useState('heritageSigiriya');
  const [editReviewStatus, setEditReviewStatus] = useState<TravelVendorReviewStatus>('pending_review');
  const [editIsActive, setEditIsActive] = useState(false);
  const [editAdminNote, setEditAdminNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const shareableUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://huta.lk';
    return linkSectorPreset === 'all'
      ? `${origin}/travel-partner-apply`
      : `${origin}/travel-partner-apply?sector=${linkSectorPreset}`;
  }, [linkSectorPreset]);

  const counts = useMemo(() => {
    const pending = vendors.filter((v) => v.reviewStatus === 'pending_review').length;
    const updated = vendors.filter((v) => Boolean(v.updatedAfterReview)).length;
    const approved = vendors.filter((v) => v.reviewStatus === 'approved').length;
    const rejected = vendors.filter((v) => v.reviewStatus === 'rejected').length;
    return { all: vendors.length, pending, updated, approved, rejected };
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vendors.filter((v) => {
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'updated'
          ? Boolean(v.updatedAfterReview)
          : v.reviewStatus === statusFilter;
      const matchesQ =
        !q ||
        v.businessName.toLowerCase().includes(q) ||
        v.vendorRef.toLowerCase().includes(q) ||
        v.contactPerson.toLowerCase().includes(q) ||
        v.phone.toLowerCase().includes(q) ||
        v.districtsServed.toLowerCase().includes(q) ||
        v.packageTitle.toLowerCase().includes(q) ||
        (v.sltdaLicense || '').toLowerCase().includes(q);
      return matchesStatus && matchesQ;
    });
  }, [vendors, statusFilter, searchTerm]);

  const handleCopyInviteLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareableUrl).catch(() => {});
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    onToast?.('Publishable tourist vendor link copied!', 'success');
  };

  const handleCopyWhatsappMessage = () => {
    const sectorLabel =
      linkSectorPreset === 'all'
        ? 'Sri Lanka Travel & Tourism Partners'
        : linkSectorPreset === 'safari'
        ? '4x4 Wildlife Safari Operators'
        : linkSectorPreset === 'transfers'
        ? 'Tourist Chauffeurs & KDH Van Fleets'
        : linkSectorPreset === 'stays'
        ? 'Boutique Villas, Hotels & Eco Stays'
        : 'Sri Lanka Tour Operators & Guides';

    const message = [
      `Hello! We are inviting ${sectorLabel} to join HUTA.LK Visit Sri Lanka Travel Booking.`,
      `Submit your business profile, SLTDA details, and package rates in LKR/USD using this official partner link:`,
      shareableUrl,
      ``,
      `After HUTA Admin review, your packages go live for inbound tourists & locals. You can also update your submission anytime using your Partner Reference ID.`,
    ].join('\n');

    if (navigator.clipboard) {
      navigator.clipboard.writeText(message).catch(() => {});
    }
    setCopiedWhatsapp(true);
    setTimeout(() => setCopiedWhatsapp(false), 2000);
    onToast?.('WhatsApp partner invitation message copied!', 'success');
  };

  const openEditModal = (v: TravelVendor) => {
    setEditingVendor(v);
    setEditBusinessName(v.businessName);
    setEditContactPerson(v.contactPerson);
    setEditPhone(v.phone);
    setEditEmail(v.email || '');
    setEditWebsite(v.websiteOrSocial || '');
    setEditCategory(v.sectorCategory);
    setEditSpecialty(v.sectorSpecialty);
    setEditDistricts(v.districtsServed);
    setEditSltdaLicense(v.sltdaLicense || '');
    setEditVerifiedSltda(Boolean(v.isVerifiedSltda));
    setEditPackageTitle(v.packageTitle);
    setEditShortTitle(v.shortTitle || '');
    setEditDescription(v.description || '');
    setEditHighlightsText((v.highlights || []).join(', '));
    setEditIncludes(v.includes || '');
    setEditDays(v.defaultDays || 1);
    setEditBasePriceLkr(v.basePriceLkr || 0);
    setEditDailyAddonLkr(v.dailyAddonLkr || 0);
    setEditVehicle(v.defaultVehicle || 'Luxury KDH Van');
    setEditImage(v.image || 'heritageSigiriya');
    setEditReviewStatus(v.reviewStatus);
    setEditIsActive(Boolean(v.isActive));
    setEditAdminNote(v.adminReviewNote || '');
  };

  const handleSaveVendorReview = async (
    overrideStatus?: TravelVendorReviewStatus,
    overrideActive?: boolean
  ) => {
    if (!editingVendor) return;
    setIsSaving(true);
    try {
      const nextStatus = overrideStatus ?? editReviewStatus;
      const nextActive =
        overrideActive !== undefined
          ? overrideActive
          : nextStatus === 'rejected'
          ? false
          : editIsActive;

      const highlights = editHighlightsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);

      const updated = await api.adminReviewUpdateTravelVendor(
        editingVendor,
        {
          businessName: editBusinessName.trim() || editingVendor.businessName,
          contactPerson: editContactPerson.trim() || editingVendor.contactPerson,
          phone: editPhone.trim() || editingVendor.phone,
          email: editEmail.trim() || undefined,
          websiteOrSocial: editWebsite.trim() || undefined,
          sectorCategory: editCategory,
          sectorSpecialty: editSpecialty,
          districtsServed: editDistricts.trim() || 'All Island',
          sltdaLicense: editSltdaLicense.trim() || undefined,
          isVerifiedSltda: editVerifiedSltda,
          packageTitle: editPackageTitle.trim() || editingVendor.packageTitle,
          shortTitle: editShortTitle.trim() || editPackageTitle.trim().slice(0, 36),
          description: editDescription.trim(),
          highlights: highlights.length > 0 ? highlights : editingVendor.highlights,
          includes: editIncludes.trim(),
          defaultDays: Math.max(1, Math.min(30, Number(editDays) || 1)),
          basePriceLkr: Math.max(0, Number(editBasePriceLkr) || 0),
          dailyAddonLkr: Math.max(0, Number(editDailyAddonLkr) || 0),
          defaultVehicle: editVehicle,
          image: editImage,
          reviewStatus: nextStatus,
          isActive: nextActive,
          adminReviewNote: editAdminNote.trim() || undefined,
        },
        true
      );

      onVendorsChange((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      onSyncConfigRefresh();
      setEditingVendor(null);
      onToast?.(
        nextStatus === 'approved' && nextActive
          ? `${updated.businessName} approved & published live!`
          : `Updated ${updated.businessName} (${nextStatus.replace('_', ' ')})`,
        'success'
      );
    } catch (err: any) {
      onToast?.(err?.message || 'Failed to update travel vendor', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickApprove = async (v: TravelVendor) => {
    try {
      const updated = await api.adminReviewUpdateTravelVendor(
        v,
        {
          reviewStatus: 'approved',
          isActive: true,
          isVerifiedSltda: Boolean(v.sltdaLicense?.trim()) || v.isVerifiedSltda,
        },
        true
      );
      onVendorsChange((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      onSyncConfigRefresh();
      onToast?.(`${updated.businessName} approved & published live!`, 'success');
    } catch (err: any) {
      onToast?.(err?.message || 'Quick approve failed', 'error');
    }
  };

  const handleDeleteVendor = async (v: TravelVendor) => {
    try {
      await api.adminDeleteTravelVendor(v.id);
      onVendorsChange((prev) => prev.filter((item) => item.id !== v.id));
      onSyncConfigRefresh();
      onToast?.(`Deleted partner ${v.businessName}`, 'info');
    } catch (err: any) {
      onToast?.(err?.message || 'Could not delete vendor', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Publish & Share Tourist Vendor Intake Link Builder */}
      <div className="bg-gradient-to-br from-slate-900 to-[#0A2540] rounded-2xl p-4 sm:p-5 text-white border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-cyan-300 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-[#FF5A36]" />
              <span>Publishable Tourist Vendor Link Setup</span>
            </div>
            <h4 className="text-base sm:text-lg font-black mt-0.5">
              Share Intake Link to Collect &amp; Review Travel Sector Vendors
            </h4>
            <p className="text-xs text-slate-300 mt-0.5">
              Copy this link and publish on WhatsApp groups, social posts, or emails. Vendors submit their rates &amp; package info directly into your review queue and can return via the same link to submit updates.
            </p>
          </div>
          <select
            value={linkSectorPreset}
            onChange={(e) => setLinkSectorPreset(e.target.value as typeof linkSectorPreset)}
            className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white shrink-0"
          >
            <option value="all" className="text-gray-900">All Travel Sectors Link</option>
            <option value="tours" className="text-gray-900">Preset: Tour Packages &amp; Guides</option>
            <option value="safari" className="text-gray-900">Preset: 4x4 Safaris &amp; Wildlife</option>
            <option value="transfers" className="text-gray-900">Preset: Transfers &amp; Chauffeurs</option>
            <option value="stays" className="text-gray-900">Preset: Boutique Hotels &amp; Stays</option>
          </select>
        </div>

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareableUrl}
            className="flex-1 px-3 py-2.5 rounded-xl bg-black/30 border border-white/15 font-mono text-xs text-cyan-200"
          />
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#ff431a] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied URL' : 'Copy Publish Link'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyWhatsappMessage}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
            >
              {copiedWhatsapp ? <Check className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
              <span>{copiedWhatsapp ? 'Invite Copied' : 'Copy WhatsApp Invite'}</span>
            </button>
            <a
              href={shareableUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview Form</span>
            </a>
          </div>
        </div>
      </div>

      {/* 2. Vendor Queue Filter Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50 p-3.5 rounded-2xl border border-gray-200">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'pending_review', label: `Pending Review (${counts.pending})` },
            { id: 'updated', label: `Updated (${counts.updated})` },
            { id: 'approved', label: `Approved & Live (${counts.approved})` },
            { id: 'rejected', label: `Rejected (${counts.rejected})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
                statusFilter === tab.id
                  ? 'bg-[#0A2540] text-white shadow-xs'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search business, ref, district, SLTDA..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-medium text-gray-900 focus:outline-none focus:border-[#FF5A36]"
          />
        </div>
      </div>

      {/* 3. Vendors List */}
      {isLoading ? (
        <div className="py-12 text-center text-xs font-bold text-gray-500">
          Loading travel sector vendor submissions...
        </div>
      ) : filteredVendors.length === 0 ? (
        <div className="py-12 px-4 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">
          <Briefcase className="w-9 h-9 text-gray-400 mx-auto mb-2" />
          <p className="text-sm font-black text-gray-900">No travel vendor applications match this filter</p>
          <p className="text-xs text-gray-500 mt-1">
            Share the publishable link above so tour operators, safari drivers, chauffeurs, and hotels can submit their details.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredVendors.map((v) => {
            const statusClasses =
              v.reviewStatus === 'approved'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : v.reviewStatus === 'rejected'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-amber-50 text-amber-700 border-amber-200';

            return (
              <div
                key={v.id}
                className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-[#0A2540] text-white">
                        {v.vendorRef}
                      </span>
                      {v.updatedAfterReview && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-800 border border-cyan-200">
                          Updated by Vendor
                        </span>
                      )}
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${statusClasses}`}>
                      {v.reviewStatus === 'approved'
                        ? v.isActive
                          ? 'Approved & Live'
                          : 'Approved (Paused)'
                        : v.reviewStatus === 'rejected'
                        ? 'Rejected'
                        : 'Pending Review'}
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <img
                      src={resolveTravelImage(v.image)}
                      alt={v.businessName}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-900"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-sm font-black text-gray-900 truncate">
                        {v.isVerifiedSltda && <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />}
                        <span className="truncate">{v.businessName}</span>
                      </div>
                      <div className="text-xs font-semibold text-gray-600 mt-0.5">
                        {v.sectorCategory} · {v.sectorSpecialty}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-gray-500 mt-1 flex-wrap">
                        <span className="inline-flex items-center gap-1 font-bold text-[#FF5A36]">
                          <Phone className="w-3 h-3" />
                          {v.contactPerson} ({v.phone})
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-emerald-600" />
                          {v.districtsServed}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                    <div className="text-xs font-extrabold text-gray-900">{v.packageTitle}</div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-gray-600">
                      <span>
                        {v.defaultDays}D · {v.defaultVehicle}
                        {v.sltdaLicense ? ` · Lic: ${v.sltdaLicense}` : ''}
                      </span>
                      <span className="font-black text-[#0A2540] tabular-nums">
                        Rs. {Number(v.basePriceLkr || 0).toLocaleString()} ({formatUsdFromLkr(v.basePriceLkr || 0, effectiveUsdRate)})
                      </span>
                    </div>
                  </div>

                  {v.adminReviewNote && (
                    <div className="text-[11px] text-gray-700 bg-amber-50 border border-amber-200/80 px-2.5 py-1.5 rounded-lg">
                      <strong>Admin Note:</strong> {v.adminReviewNote}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openEditModal(v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0A2540] hover:bg-[#13355b] text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Review &amp; Edit Details</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {(v.reviewStatus !== 'approved' || !v.isActive) && (
                      <button
                        type="button"
                        onClick={() => handleQuickApprove(v)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve &amp; Publish</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteVendor(v)}
                      className="p-1.5 rounded-xl bg-gray-100 hover:bg-rose-100 text-gray-600 hover:text-rose-700 cursor-pointer"
                      title="Delete travel vendor"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Admin Full Review, Edit/Update & Publish Modal */}
      {editingVendor && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setEditingVendor(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-gray-200 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-[#FF5A36]">
                  Review, Edit &amp; Publish Travel Vendor · {editingVendor.vendorRef}
                </div>
                <h4 className="text-lg font-black text-gray-900">{editingVendor.businessName}</h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingVendor(null)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editingVendor.updatedAfterReview && (
              <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200 text-xs font-bold text-cyan-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-cyan-700" />
                <span>Vendor submitted updated details after previous review. Please verify changes before publishing.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Business Name</label>
                <input
                  type="text"
                  value={editBusinessName}
                  onChange={(e) => setEditBusinessName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-900"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Contact Person</label>
                <input
                  type="text"
                  value={editContactPerson}
                  onChange={(e) => setEditContactPerson(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-900"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Phone / WhatsApp</label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as TravelPackageCategory)}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-900"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Specialty</label>
                <select
                  value={editSpecialty}
                  onChange={(e) => setEditSpecialty(e.target.value as TravelVendorSpecialty)}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-900"
                >
                  {SPECIALTIES.map((sp) => (
                    <option key={sp} value={sp}>{sp}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Districts Served</label>
                <input
                  type="text"
                  value={editDistricts}
                  onChange={(e) => setEditDistricts(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">SLTDA License No.</label>
                <input
                  type="text"
                  value={editSltdaLicense}
                  onChange={(e) => setEditSltdaLicense(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-900"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Email / Website</label>
                <input
                  type="text"
                  value={editWebsite || editEmail}
                  onChange={(e) => setEditWebsite(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-900"
                />
              </div>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editVerifiedSltda}
                  onChange={(e) => setEditVerifiedSltda(e.target.checked)}
                />
                <span>SLTDA Verified Badge</span>
              </label>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-gray-200 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Package Title</label>
                  <input
                    type="text"
                    value={editPackageTitle}
                    onChange={(e) => setEditPackageTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Short Label</label>
                  <input
                    type="text"
                    value={editShortTitle}
                    onChange={(e) => setEditShortTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="flex justify-between text-[10px] font-black uppercase text-gray-500 mb-1">
                    <span>Base LKR</span>
                    <span className="text-emerald-700">{formatUsdFromLkr(editBasePriceLkr, effectiveUsdRate)}</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editBasePriceLkr}
                    onChange={(e) => setEditBasePriceLkr(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-black text-gray-900 tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={lkrToUsd(editBasePriceLkr, effectiveUsdRate)}
                    onChange={(e) => setEditBasePriceLkr(Math.max(0, usdToLkr(Number(e.target.value) || 0, effectiveUsdRate)))}
                    className="w-full mt-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-black text-emerald-800 tabular-nums"
                    title="Edit Base Price in $ USD"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Extra Day LKR</label>
                  <input
                    type="number"
                    min={0}
                    value={editDailyAddonLkr}
                    onChange={(e) => setEditDailyAddonLkr(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-black text-gray-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Default Days</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={editDays}
                    onChange={(e) => setEditDays(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-black text-gray-900 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Vehicle</label>
                  <select
                    value={editVehicle}
                    onChange={(e) => setEditVehicle(e.target.value as TravelVehicleTier)}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-900"
                  >
                    {VEHICLES.map((vt) => (
                      <option key={vt} value={vt}>{vt}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Highlights</label>
                  <input
                    type="text"
                    value={editHighlightsText}
                    onChange={(e) => setEditHighlightsText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Includes</label>
                  <input
                    type="text"
                    value={editIncludes}
                    onChange={(e) => setEditIncludes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-gray-500 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-medium text-gray-900"
                />
              </div>
            </div>

            {editingVendor.galleryImages && editingVendor.galleryImages.length > 0 && (
              <div>
                <span className="block text-[10px] font-black uppercase text-gray-500 mb-1.5">
                  Vendor Submitted Fleet / Property / License Photos
                </span>
                <div className="flex flex-wrap gap-2">
                  {editingVendor.galleryImages.map((g, i) => (
                    <img
                      key={`${g}-${i}`}
                      src={resolveTravelImage(g)}
                      alt={`Vendor photo ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-20 h-14 rounded-xl object-cover border border-gray-200"
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Cover preset selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {TRAVEL_IMAGE_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => setEditImage(preset.key)}
                  className={`h-10 w-14 rounded-lg overflow-hidden shrink-0 border-2 cursor-pointer ${
                    editImage === preset.key ? 'border-[#FF5A36]' : 'border-transparent opacity-75'
                  }`}
                >
                  <img src={preset.src} alt={preset.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>

            {/* Admin Decision & Feedback Note */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center bg-amber-50/70 p-3 rounded-2xl border border-amber-200">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-black uppercase text-gray-600 mb-1">
                  Admin Review Note (Visible to Vendor on Update Lookup)
                </label>
                <input
                  type="text"
                  value={editAdminNote}
                  onChange={(e) => setEditAdminNote(e.target.value)}
                  placeholder="e.g., Approved & verified SLTDA #2025, or Please add child seat pricing..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-amber-200 text-xs font-semibold text-gray-900"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-black text-gray-800 cursor-pointer pt-4 sm:pt-0">
                <input
                  type="checkbox"
                  checked={editIsActive}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                />
                <span>Live on Public Page</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSaveVendorReview('rejected', false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Request Update / Reject</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSaveVendorReview()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A2540] hover:bg-[#13355b] text-white text-xs font-extrabold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSaveVendorReview('approved', true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-md cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve &amp; Publish Live</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
