import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  X,
  Briefcase,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  Copy,
  Check,
  UploadCloud,
  RefreshCw,
  ShieldCheck,
  MapPin,
  Phone,
  Globe,
  Compass,
  Link2,
  Edit3,
  Trash2,
} from 'lucide-react';
import {
  TravelPackageCategory,
  TravelVehicleTier,
  TravelVendor,
  TravelVendorSpecialty,
} from '../types';
import { api } from '../services/api';
import {
  TRAVEL_IMAGE_PRESETS,
  formatUsdFromLkr,
  getEffectiveUsdRate,
  resolveTravelImage,
} from '../utils/travelPricing';

const SECTOR_CATEGORIES: TravelPackageCategory[] = [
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

const VEHICLE_TIERS: TravelVehicleTier[] = [
  'Private Sedan',
  'Luxury KDH Van',
  '4x4 Safari Jeep',
  'VIP Coach',
];

const LANGUAGE_OPTIONS = [
  'English',
  'Sinhala',
  'Tamil',
  'German',
  'French',
  'Spanish',
  'Russian',
  'Chinese',
  'Arabic',
];

function mapSectorParamToCategory(sector?: string): TravelPackageCategory {
  const s = (sector || '').toLowerCase();
  if (s.includes('safari') || s.includes('wildlife') || s.includes('jeep')) return 'Safaris & Wildlife';
  if (s.includes('transfer') || s.includes('chauffeur') || s.includes('van') || s.includes('driver')) {
    return 'Transfers & Chauffeurs';
  }
  if (s.includes('stay') || s.includes('hotel') || s.includes('villa') || s.includes('resort')) {
    return 'Boutique Stays';
  }
  return 'Tour Packages';
}

interface TravelVendorPortalModalProps {
  isOpen: boolean;
  initialMode?: 'apply' | 'lookup';
  initialSector?: string;
  initialRef?: string;
  usdRate?: number;
  onClose: () => void;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onVendorUpdated?: () => void;
}

export const TravelVendorPortalModal: React.FC<TravelVendorPortalModalProps> = ({
  isOpen,
  initialMode = 'apply',
  initialSector,
  initialRef,
  usdRate,
  onClose,
  onToast,
  onVendorUpdated,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const effectiveUsdRate = getEffectiveUsdRate(usdRate);

  const [mode, setMode] = useState<'apply' | 'lookup'>(initialRef ? 'lookup' : initialMode);
  const [savedGuestRefs, setSavedGuestRefs] = useState<
    Array<{ id: string; vendorRef: string; phone: string; businessName: string }>
  >([]);

  // New Registration Form State
  const [businessName, setBusinessName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [websiteOrSocial, setWebsiteOrSocial] = useState('');
  const [sectorCategory, setSectorCategory] = useState<TravelPackageCategory>(() =>
    mapSectorParamToCategory(initialSector)
  );
  const [sectorSpecialty, setSectorSpecialty] = useState<TravelVendorSpecialty>('Tour Operator & DMC');
  const [districtsServed, setDistrictsServed] = useState('Sigiriya, Kandy & Ella');
  const [sltdaLicense, setSltdaLicense] = useState('');
  const [yearsExperience, setYearsExperience] = useState('5');
  const [languages, setLanguages] = useState<string[]>(['English', 'Sinhala']);
  const [packageTitle, setPackageTitle] = useState('');
  const [shortTitle, setShortTitle] = useState('');
  const [description, setDescription] = useState('');
  const [highlightsText, setHighlightsText] = useState('Private A/C Transport, Flexible Stops, Hotel Pickup');
  const [includes, setIncludes] = useState('Dedicated vehicle, highway tolls & local driver-guide');
  const [defaultDays, setDefaultDays] = useState(2);
  const [basePriceLkr, setBasePriceLkr] = useState(35000);
  const [dailyAddonLkr, setDailyAddonLkr] = useState(14000);
  const [defaultVehicle, setDefaultVehicle] = useState<TravelVehicleTier>('Luxury KDH Van');
  const [coverImage, setCoverImage] = useState('heritageSigiriya');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<TravelVendor | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  // Lookup & Vendor Self-Update State
  const [lookupRef, setLookupRef] = useState(initialRef || '');
  const [lookupPhone, setLookupPhone] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [loadedVendor, setLoadedVendor] = useState<TravelVendor | null>(null);
  const [isUpdatingVendor, setIsUpdatingVendor] = useState(false);
  const [updateSuccessBanner, setUpdateSuccessBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSavedGuestRefs(api.getGuestTravelVendorRefs());
    setMode(initialRef ? 'lookup' : initialMode);
    if (initialSector) {
      const cat = mapSectorParamToCategory(initialSector);
      setSectorCategory(cat);
      if (cat === 'Safaris & Wildlife') {
        setSectorSpecialty('4x4 Wildlife Safari Jeep');
        setDefaultVehicle('4x4 Safari Jeep');
        setCoverImage('natureElephants');
      } else if (cat === 'Transfers & Chauffeurs') {
        setSectorSpecialty('Tourist Chauffeur & Fleet');
        setDefaultVehicle('Luxury KDH Van');
        setCoverImage('colomboCity');
      } else if (cat === 'Boutique Stays') {
        setSectorSpecialty('Boutique Hotel / Villa / Stay');
        setDefaultVehicle('Private Sedan');
        setCoverImage('beachesNilaveli');
      }
    }
    if (initialRef) {
      setLookupRef(initialRef.toUpperCase());
    }
  }, [isOpen, initialMode, initialSector, initialRef]);

  const populateFormFromVendor = (v: TravelVendor) => {
    setBusinessName(v.businessName || '');
    setContactPerson(v.contactPerson || '');
    setPhone(v.phone || '');
    setEmail(v.email || '');
    setWebsiteOrSocial(v.websiteOrSocial || '');
    setSectorCategory(v.sectorCategory || 'Tour Packages');
    setSectorSpecialty(v.sectorSpecialty || 'Tour Operator & DMC');
    setDistrictsServed(v.districtsServed || 'All Island');
    setSltdaLicense(v.sltdaLicense || '');
    setYearsExperience(v.yearsExperience !== undefined ? String(v.yearsExperience) : '5');
    setLanguages(v.languages && v.languages.length > 0 ? v.languages : ['English']);
    setPackageTitle(v.packageTitle || '');
    setShortTitle(v.shortTitle || '');
    setDescription(v.description || '');
    setHighlightsText((v.highlights || []).join(', '));
    setIncludes(v.includes || '');
    setDefaultDays(v.defaultDays || 1);
    setBasePriceLkr(v.basePriceLkr || 0);
    setDailyAddonLkr(v.dailyAddonLkr || 0);
    setDefaultVehicle(v.defaultVehicle || 'Luxury KDH Van');
    setCoverImage(v.image || 'heritageSigiriya');
    setGalleryImages(Array.isArray(v.galleryImages) ? v.galleryImages : []);
  };

  const toggleLanguage = (lang: string) => {
    setLanguages((prev) =>
      prev.includes(lang)
        ? prev.length > 1
          ? prev.filter((l) => l !== lang)
          : prev
        : [...prev, lang]
    );
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'cover' | 'gallery') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const uploaded = await api.uploadImage(dataUrl, file.name);
      if (uploaded?.url) {
        if (target === 'cover') {
          setCoverImage(uploaded.url);
        } else {
          setGalleryImages((prev) => [...prev.slice(0, 4), uploaded.url]);
        }
        onToast?.('Photo uploaded cleanly!', 'success');
      }
    } catch (err: any) {
      onToast?.(err?.message || 'Could not upload photo', 'error');
    } finally {
      setIsUploadingImage(false);
      e.target.value = '';
    }
  };

  const shareableUpdateLink = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://huta.lk';
    const ref = submittedReceipt?.vendorRef || loadedVendor?.vendorRef;
    return ref ? `${origin}/travel-partner-apply?ref=${encodeURIComponent(ref)}` : `${origin}/travel-partner-apply`;
  }, [submittedReceipt?.vendorRef, loadedVendor?.vendorRef]);

  const handleSubmitNewVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!businessName.trim() || !contactPerson.trim() || !packageTitle.trim()) {
      setFormError('Business Name, Contact Person, and Flagship Tour/Service Title are required.');
      return;
    }
    if (phone.replace(/[^0-9]/g, '').length < 9) {
      setFormError('Please enter a valid Sri Lankan mobile or WhatsApp contact number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const highlights = highlightsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);

      const created = await api.submitTravelVendorApplication({
        businessName: businessName.trim(),
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        websiteOrSocial: websiteOrSocial.trim() || undefined,
        sectorCategory,
        sectorSpecialty,
        districtsServed: districtsServed.trim() || 'All Island',
        sltdaLicense: sltdaLicense.trim() || undefined,
        yearsExperience: yearsExperience ? Number(yearsExperience) : undefined,
        languages,
        packageTitle: packageTitle.trim(),
        shortTitle: shortTitle.trim() || packageTitle.trim().slice(0, 38),
        description:
          description.trim() ||
          `${businessName.trim()} provides ${sectorSpecialty.toLowerCase()} across ${districtsServed.trim() || 'Sri Lanka'}.`,
        highlights: highlights.length > 0 ? highlights : ['Direct Partner Service', 'Custom Pickup'],
        includes: includes.trim() || 'Dedicated tourist service with local Sri Lanka support',
        defaultDays: Math.max(1, Math.min(30, Number(defaultDays) || 1)),
        basePriceLkr: Math.max(0, Number(basePriceLkr) || 0),
        dailyAddonLkr: Math.max(0, Number(dailyAddonLkr) || 0),
        defaultVehicle,
        image: coverImage || 'heritageSigiriya',
        galleryImages,
      });

      setSubmittedReceipt(created);
      setSavedGuestRefs(api.getGuestTravelVendorRefs());
      onToast?.(`Application submitted! Partner Ref: ${created.vendorRef}`, 'success');
      onVendorUpdated?.();
    } catch (err: any) {
      setFormError(err?.message || 'Could not submit application right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLookupVendor = async (refArg?: string, phoneArg?: string) => {
    const r = (refArg ?? lookupRef).trim().toUpperCase();
    const p = (phoneArg ?? lookupPhone).trim();
    setLookupError(null);
    setUpdateSuccessBanner(null);

    if (!r || !p) {
      setLookupError('Enter both your Partner Reference (HUTA-TVN-XXXXX) and registered phone number.');
      return;
    }

    setIsLookingUp(true);
    try {
      const found = await api.lookupTravelVendorByRef(r, p);
      if (!found) {
        setLookupError('No matching travel vendor submission found for that Reference ID & Phone Number.');
        return;
      }
      setLoadedVendor(found);
      populateFormFromVendor(found);
      setLookupRef(found.vendorRef);
      setLookupPhone(found.phone);
    } catch (err: any) {
      setLookupError(err?.message || 'Lookup failed. Please double-check your Reference & Phone.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleSubmitVendorUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loadedVendor) return;
    setLookupError(null);
    setUpdateSuccessBanner(null);

    if (!businessName.trim() || !contactPerson.trim() || !packageTitle.trim()) {
      setLookupError('Business Name, Contact Person, and Package Title are required.');
      return;
    }

    setIsUpdatingVendor(true);
    try {
      const highlights = highlightsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);

      const updated = await api.updateTravelVendorAsVendor(
        loadedVendor,
        {
          businessName: businessName.trim(),
          contactPerson: contactPerson.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          websiteOrSocial: websiteOrSocial.trim() || undefined,
          sectorCategory,
          sectorSpecialty,
          districtsServed: districtsServed.trim() || 'All Island',
          sltdaLicense: sltdaLicense.trim() || undefined,
          yearsExperience: yearsExperience ? Number(yearsExperience) : undefined,
          languages,
          packageTitle: packageTitle.trim(),
          shortTitle: shortTitle.trim() || packageTitle.trim().slice(0, 38),
          description: description.trim(),
          highlights: highlights.length > 0 ? highlights : ['Direct Partner Service'],
          includes: includes.trim(),
          defaultDays: Math.max(1, Math.min(30, Number(defaultDays) || 1)),
          basePriceLkr: Math.max(0, Number(basePriceLkr) || 0),
          dailyAddonLkr: Math.max(0, Number(dailyAddonLkr) || 0),
          defaultVehicle,
          image: coverImage,
          galleryImages,
        },
        lookupPhone || loadedVendor.phone
      );

      setLoadedVendor(updated);
      setUpdateSuccessBanner(
        updated.reviewStatus === 'pending_review'
          ? 'Updates saved and sent to HUTA Travel Admin for review & re-publishing.'
          : 'Your partner details have been updated.'
      );
      onToast?.('Partner details updated for HUTA Admin review!', 'success');
      onVendorUpdated?.();
    } catch (err: any) {
      setLookupError(err?.message || 'Could not update application.');
    } finally {
      setIsUpdatingVendor(false);
    }
  };

  const handleCopyText = (text: string, msg = 'Copied to clipboard!') => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
    onToast?.(msg, 'info');
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={onClose}
      >
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#151822] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-gray-200 dark:border-[#282C3D]"
        >
          {/* Modal Top Banner */}
          <div className="bg-gradient-to-r from-[#0A2540] via-[#102B48] to-[#0B1F36] px-5 sm:px-6 py-4 sm:py-5 text-white sticky top-0 z-20 border-b border-slate-800/80">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-[10px] sm:text-xs font-black uppercase tracking-widest text-cyan-300">
                  <Briefcase className="w-3.5 h-3.5 text-[#FF5A36]" />
                  <span>Sri Lanka Tourism & Travel Partner Portal</span>
                </div>
                <h3 className="text-lg sm:text-xl font-black mt-0.5 tracking-tight">
                  Add Your Travel Service or Update Submitted Details
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5">
                  Tour operators, 4x4 safari jeeps, chauffeurs, villas & guides submit once — HUTA Admin reviews & publishes live in USD/LKR.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close travel partner portal"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="flex items-center gap-2 mt-4">
              <button
                type="button"
                onClick={() => {
                  setMode('apply');
                  setSubmittedReceipt(null);
                  setFormError(null);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  mode === 'apply'
                    ? 'bg-[#FF5A36] text-white shadow-md shadow-[#FF5A36]/25'
                    : 'bg-white/10 hover:bg-white/20 text-slate-200'
                }`}
              >
                Register New Travel Vendor
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('lookup');
                  setLookupError(null);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  mode === 'lookup'
                    ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/25'
                    : 'bg-white/10 hover:bg-white/20 text-slate-200'
                }`}
              >
                Check Status & Update Submission
              </button>
            </div>
          </div>

          {/* Body Content */}
          <div className="p-4 sm:p-6">
            {mode === 'apply' ? (
              submittedReceipt ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        Submitted for HUTA Travel Admin Review
                      </div>
                      <h4 className="text-base sm:text-lg font-black text-gray-900 dark:text-white mt-0.5 tabular-nums">
                        Partner Ref: {submittedReceipt.vendorRef}
                      </h4>
                      <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">
                        Thank you, {submittedReceipt.contactPerson}! HUTA Admin will review{' '}
                        <strong>{submittedReceipt.businessName}</strong>, verify your details/SLTDA number, and publish your package live on the Visit Sri Lanka Booking page.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-[#1B1E2B] border border-gray-200 dark:border-[#2A2F42] space-y-2 text-xs">
                    <div className="font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-[#FF5A36]" />
                      <span>Direct Status & Update Link (Save This)</span>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={shareableUpdateLink}
                        className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] font-mono text-[11px] text-gray-700 dark:text-gray-200"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            `Partner Ref: ${submittedReceipt.vendorRef}\nPhone: ${submittedReceipt.phone}\nUpdate Link: ${shareableUpdateLink}`,
                            'Partner Reference & update link copied!'
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A2540] text-white text-xs font-extrabold cursor-pointer shrink-0"
                      >
                        {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedRef ? 'Copied' : 'Copy Reference'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLoadedVendor(submittedReceipt);
                        populateFormFromVendor(submittedReceipt);
                        setLookupRef(submittedReceipt.vendorRef);
                        setLookupPhone(submittedReceipt.phone);
                        setMode('lookup');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-[#23283A] text-gray-900 dark:text-white text-xs font-extrabold cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Review or Update My Submission</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FF5A36] text-white text-xs font-extrabold cursor-pointer"
                    >
                      <span>Done</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitNewVendor} className="space-y-4">
                  <VendorFieldsForm
                    businessName={businessName}
                    setBusinessName={setBusinessName}
                    contactPerson={contactPerson}
                    setContactPerson={setContactPerson}
                    phone={phone}
                    setPhone={setPhone}
                    email={email}
                    setEmail={setEmail}
                    websiteOrSocial={websiteOrSocial}
                    setWebsiteOrSocial={setWebsiteOrSocial}
                    sectorCategory={sectorCategory}
                    setSectorCategory={setSectorCategory}
                    sectorSpecialty={sectorSpecialty}
                    setSectorSpecialty={setSectorSpecialty}
                    districtsServed={districtsServed}
                    setDistrictsServed={setDistrictsServed}
                    sltdaLicense={sltdaLicense}
                    setSltdaLicense={setSltdaLicense}
                    yearsExperience={yearsExperience}
                    setYearsExperience={setYearsExperience}
                    languages={languages}
                    toggleLanguage={toggleLanguage}
                    packageTitle={packageTitle}
                    setPackageTitle={setPackageTitle}
                    shortTitle={shortTitle}
                    setShortTitle={setShortTitle}
                    description={description}
                    setDescription={setDescription}
                    highlightsText={highlightsText}
                    setHighlightsText={setHighlightsText}
                    includes={includes}
                    setIncludes={setIncludes}
                    defaultDays={defaultDays}
                    setDefaultDays={setDefaultDays}
                    basePriceLkr={basePriceLkr}
                    setBasePriceLkr={setBasePriceLkr}
                    dailyAddonLkr={dailyAddonLkr}
                    setDailyAddonLkr={setDailyAddonLkr}
                    defaultVehicle={defaultVehicle}
                    setDefaultVehicle={setDefaultVehicle}
                    coverImage={coverImage}
                    setCoverImage={setCoverImage}
                    galleryImages={galleryImages}
                    setGalleryImages={setGalleryImages}
                    isUploadingImage={isUploadingImage}
                    onUploadImage={handleImageUpload}
                    effectiveUsdRate={effectiveUsdRate}
                  />

                  {formError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#262B3D]">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-[#23283A] text-gray-700 dark:text-gray-200 text-xs font-extrabold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#ff431a] disabled:opacity-60 text-white text-xs font-extrabold shadow-md shadow-[#FF5A36]/25 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isSubmitting ? 'Submitting...' : 'Submit for Admin Review'}</span>
                    </button>
                  </div>
                </form>
              )
            ) : (
              /* MODE 2: LOOKUP, CHECK REVIEW STATUS & SELF-UPDATE */
              <div className="space-y-4">
                <div className="p-3.5 sm:p-4 rounded-2xl bg-gray-50 dark:bg-[#1B1E2B] border border-gray-200 dark:border-[#2A2F42] space-y-3">
                  <div className="text-xs font-black text-gray-900 dark:text-white flex items-center gap-1.5">
                    <Search className="w-4 h-4 text-[#FF5A36]" />
                    <span>Load Your Travel Vendor Submission</span>
                  </div>

                  {savedGuestRefs.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400">
                        Recent on this device:
                      </span>
                      {savedGuestRefs.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleLookupVendor(item.vendorRef, item.phone)}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#24293B] border border-gray-200 dark:border-[#31384F] text-[11px] font-bold text-gray-800 dark:text-gray-200 hover:border-[#FF5A36] cursor-pointer"
                        >
                          {item.businessName} · <span className="font-mono text-[#FF5A36]">{item.vendorRef}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={lookupRef}
                      onChange={(e) => setLookupRef(e.target.value.toUpperCase())}
                      placeholder="Partner Ref (e.g. HUTA-TVN-12345)"
                      className="px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-bold font-mono text-gray-900 dark:text-white"
                    />
                    <input
                      type="tel"
                      value={lookupPhone}
                      onChange={(e) => setLookupPhone(e.target.value)}
                      placeholder="Registered Phone (077...)"
                      className="px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={isLookingUp}
                      onClick={() => handleLookupVendor()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A2540] hover:bg-[#14375c] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLookingUp ? 'animate-spin' : ''}`} />
                      <span>{isLookingUp ? 'Finding...' : 'Load & Update'}</span>
                    </button>
                  </div>

                  {lookupError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{lookupError}</span>
                    </div>
                  )}
                </div>

                {loadedVendor && (
                  <form onSubmit={handleSubmitVendorUpdate} className="space-y-4">
                    {/* Current Admin Review Status Strip */}
                    <div
                      className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        loadedVendor.reviewStatus === 'approved'
                          ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
                          : loadedVendor.reviewStatus === 'rejected'
                          ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30'
                          : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 text-xs font-black text-gray-900 dark:text-white">
                          {loadedVendor.reviewStatus === 'approved' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : loadedVendor.reviewStatus === 'rejected' ? (
                            <AlertCircle className="w-4 h-4 text-rose-600" />
                          ) : (
                            <Clock className="w-4 h-4 text-amber-600" />
                          )}
                          <span>
                            Status:{' '}
                            {loadedVendor.reviewStatus === 'approved'
                              ? loadedVendor.isActive
                                ? 'Approved & Published Live'
                                : 'Approved (Paused by Admin)'
                              : loadedVendor.reviewStatus === 'rejected'
                              ? 'Update Requested / Declined'
                              : 'Pending HUTA Admin Review'}
                          </span>
                          {loadedVendor.isVerifiedSltda && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              SLTDA Verified
                            </span>
                          )}
                        </div>
                        {loadedVendor.adminReviewNote && (
                          <p className="text-xs text-gray-700 dark:text-gray-200">
                            <strong>Admin Note:</strong> {loadedVendor.adminReviewNote}
                          </p>
                        )}
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          Editing below sends your updated details directly to HUTA Travel Admin for re-verification.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            `${window.location.origin}/travel-partner-apply?ref=${loadedVendor.vendorRef}`,
                            'Direct partner update link copied!'
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-[#23283A] border border-gray-200 dark:border-[#323850] text-[11px] font-bold text-gray-800 dark:text-gray-200 cursor-pointer shrink-0"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy Update Link</span>
                      </button>
                    </div>

                    {updateSuccessBanner && (
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{updateSuccessBanner}</span>
                      </div>
                    )}

                    <VendorFieldsForm
                      businessName={businessName}
                      setBusinessName={setBusinessName}
                      contactPerson={contactPerson}
                      setContactPerson={setContactPerson}
                      phone={phone}
                      setPhone={setPhone}
                      email={email}
                      setEmail={setEmail}
                      websiteOrSocial={websiteOrSocial}
                      setWebsiteOrSocial={setWebsiteOrSocial}
                      sectorCategory={sectorCategory}
                      setSectorCategory={setSectorCategory}
                      sectorSpecialty={sectorSpecialty}
                      setSectorSpecialty={setSectorSpecialty}
                      districtsServed={districtsServed}
                      setDistrictsServed={setDistrictsServed}
                      sltdaLicense={sltdaLicense}
                      setSltdaLicense={setSltdaLicense}
                      yearsExperience={yearsExperience}
                      setYearsExperience={setYearsExperience}
                      languages={languages}
                      toggleLanguage={toggleLanguage}
                      packageTitle={packageTitle}
                      setPackageTitle={setPackageTitle}
                      shortTitle={shortTitle}
                      setShortTitle={setShortTitle}
                      description={description}
                      setDescription={setDescription}
                      highlightsText={highlightsText}
                      setHighlightsText={setHighlightsText}
                      includes={includes}
                      setIncludes={setIncludes}
                      defaultDays={defaultDays}
                      setDefaultDays={setDefaultDays}
                      basePriceLkr={basePriceLkr}
                      setBasePriceLkr={setBasePriceLkr}
                      dailyAddonLkr={dailyAddonLkr}
                      setDailyAddonLkr={setDailyAddonLkr}
                      defaultVehicle={defaultVehicle}
                      setDefaultVehicle={setDefaultVehicle}
                      coverImage={coverImage}
                      setCoverImage={setCoverImage}
                      galleryImages={galleryImages}
                      setGalleryImages={setGalleryImages}
                      isUploadingImage={isUploadingImage}
                      onUploadImage={handleImageUpload}
                      effectiveUsdRate={effectiveUsdRate}
                    />

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-[#262B3D]">
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-[#23283A] text-gray-700 dark:text-gray-200 text-xs font-extrabold cursor-pointer"
                      >
                        Close
                      </button>
                      <button
                        type="submit"
                        disabled={isUpdatingVendor}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#ff431a] disabled:opacity-60 text-white text-xs font-extrabold shadow-md shadow-[#FF5A36]/25 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{isUpdatingVendor ? 'Saving Updates...' : 'Save & Submit Updates for Review'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

interface VendorFieldsFormProps {
  businessName: string;
  setBusinessName: (v: string) => void;
  contactPerson: string;
  setContactPerson: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  websiteOrSocial: string;
  setWebsiteOrSocial: (v: string) => void;
  sectorCategory: TravelPackageCategory;
  setSectorCategory: (v: TravelPackageCategory) => void;
  sectorSpecialty: TravelVendorSpecialty;
  setSectorSpecialty: (v: TravelVendorSpecialty) => void;
  districtsServed: string;
  setDistrictsServed: (v: string) => void;
  sltdaLicense: string;
  setSltdaLicense: (v: string) => void;
  yearsExperience: string;
  setYearsExperience: (v: string) => void;
  languages: string[];
  toggleLanguage: (l: string) => void;
  packageTitle: string;
  setPackageTitle: (v: string) => void;
  shortTitle: string;
  setShortTitle: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  highlightsText: string;
  setHighlightsText: (v: string) => void;
  includes: string;
  setIncludes: (v: string) => void;
  defaultDays: number;
  setDefaultDays: (v: number) => void;
  basePriceLkr: number;
  setBasePriceLkr: (v: number) => void;
  dailyAddonLkr: number;
  setDailyAddonLkr: (v: number) => void;
  defaultVehicle: TravelVehicleTier;
  setDefaultVehicle: (v: TravelVehicleTier) => void;
  coverImage: string;
  setCoverImage: (v: string) => void;
  galleryImages: string[];
  setGalleryImages: React.Dispatch<React.SetStateAction<string[]>>;
  isUploadingImage: boolean;
  onUploadImage: (e: React.ChangeEvent<HTMLInputElement>, target: 'cover' | 'gallery') => void;
  effectiveUsdRate: number;
}

const VendorFieldsForm: React.FC<VendorFieldsFormProps> = ({
  businessName,
  setBusinessName,
  contactPerson,
  setContactPerson,
  phone,
  setPhone,
  email,
  setEmail,
  websiteOrSocial,
  setWebsiteOrSocial,
  sectorCategory,
  setSectorCategory,
  sectorSpecialty,
  setSectorSpecialty,
  districtsServed,
  setDistrictsServed,
  sltdaLicense,
  setSltdaLicense,
  yearsExperience,
  setYearsExperience,
  languages,
  toggleLanguage,
  packageTitle,
  setPackageTitle,
  shortTitle,
  setShortTitle,
  description,
  setDescription,
  highlightsText,
  setHighlightsText,
  includes,
  setIncludes,
  defaultDays,
  setDefaultDays,
  basePriceLkr,
  setBasePriceLkr,
  dailyAddonLkr,
  setDailyAddonLkr,
  defaultVehicle,
  setDefaultVehicle,
  coverImage,
  setCoverImage,
  galleryImages,
  setGalleryImages,
  isUploadingImage,
  onUploadImage,
  effectiveUsdRate,
}) => {
  return (
    <div className="space-y-4">
      {/* 1. Business & Contact */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            Business / Operator Name *
          </label>
          <input
            type="text"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="e.g., Serendib Wild Safari & Tours"
            className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#1B1E2A] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            Owner / Contact Person *
          </label>
          <input
            type="text"
            required
            value={contactPerson}
            onChange={(e) => setContactPerson(e.target.value)}
            placeholder="e.g., Ruwan Bandara"
            className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#1B1E2A] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            WhatsApp / Phone Number *
          </label>
          <div className="relative">
            <Phone className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="077 123 4567"
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-[#1B1E2A] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
            />
          </div>
        </div>
        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            Email (Optional)
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="bookings@company.lk"
            className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#1B1E2A] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
          />
        </div>
      </div>

      {/* 2. Tourism Sector & Credentials */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            Booking Section *
          </label>
          <select
            value={sectorCategory}
            onChange={(e) => setSectorCategory(e.target.value as TravelPackageCategory)}
            className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#1B1E2A] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
          >
            {SECTOR_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            Travel Sector Specialty *
          </label>
          <select
            value={sectorSpecialty}
            onChange={(e) => setSectorSpecialty(e.target.value as TravelVendorSpecialty)}
            className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#1B1E2A] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
          >
            {SPECIALTIES.map((sp) => (
              <option key={sp} value={sp}>
                {sp}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            Districts / Destinations *
          </label>
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              required
              value={districtsServed}
              onChange={(e) => setDistrictsServed(e.target.value)}
              placeholder="e.g. Yala, Ella & Mirissa"
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-[#1B1E2A] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            SLTDA / Guide License No.
          </label>
          <input
            type="text"
            value={sltdaLicense}
            onChange={(e) => setSltdaLicense(e.target.value)}
            placeholder="e.g. SLTDA/TA/2025/..."
            className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#1B1E2A] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            Years Experience
          </label>
          <input
            type="number"
            min={0}
            max={60}
            value={yearsExperience}
            onChange={(e) => setYearsExperience(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#1B1E2A] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white tabular-nums"
          />
        </div>
        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            Website / TripAdvisor / Social
          </label>
          <div className="relative">
            <Globe className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={websiteOrSocial}
              onChange={(e) => setWebsiteOrSocial(e.target.value)}
              placeholder="https://..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-[#1B1E2A] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Spoken Languages */}
      <div>
        <span className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
          Languages Spoken
        </span>
        <div className="flex flex-wrap gap-1.5">
          {LANGUAGE_OPTIONS.map((lang) => {
            const active = languages.includes(lang);
            return (
              <button
                key={lang}
                type="button"
                onClick={() => toggleLanguage(lang)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border transition-all ${
                  active
                    ? 'bg-[#0A2540] dark:bg-[#FF5A36] text-white border-transparent'
                    : 'bg-gray-50 dark:bg-[#1B1E2A] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-[#2C3144]'
                }`}
              >
                {lang}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Flagship Package & Live Pricing */}
      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#1A1E2B] border border-gray-200 dark:border-[#2A2F42] space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-black text-gray-900 dark:text-white">
          <Compass className="w-4 h-4 text-[#FF5A36]" />
          <span>Flagship Tour / Vehicle / Stay Offer Details</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
              Full Package / Service Title *
            </label>
            <input
              type="text"
              required
              value={packageTitle}
              onChange={(e) => setPackageTitle(e.target.value)}
              placeholder="e.g., Yala Block 1 Full-Day Leopard 4x4 Jeep Safari"
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
              Short Card Label
            </label>
            <input
              type="text"
              value={shortTitle}
              onChange={(e) => setShortTitle(e.target.value)}
              placeholder="e.g., Yala 4x4 Safari"
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
              Base Price (LKR)
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={basePriceLkr}
              onChange={(e) => setBasePriceLkr(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-black text-gray-900 dark:text-white tabular-nums"
            />
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              ≈ {formatUsdFromLkr(basePriceLkr, effectiveUsdRate)} USD
            </span>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
              Extra Day (LKR)
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={dailyAddonLkr}
              onChange={(e) => setDailyAddonLkr(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-black text-gray-900 dark:text-white tabular-nums"
            />
            <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 tabular-nums">
              ≈ {formatUsdFromLkr(dailyAddonLkr, effectiveUsdRate)}/day
            </span>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
              Default Days
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={defaultDays}
              onChange={(e) => setDefaultDays(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-black text-gray-900 dark:text-white tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
              Default Vehicle
            </label>
            <select
              value={defaultVehicle}
              onChange={(e) => setDefaultVehicle(e.target.value as TravelVehicleTier)}
              className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-bold text-gray-900 dark:text-white"
            >
              {VEHICLE_TIERS.map((vt) => (
                <option key={vt} value={vt}>
                  {vt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
              Key Highlights (comma-separated)
            </label>
            <input
              type="text"
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              placeholder="Leopard Trails, Picnic Breakfast, A/C Transfers"
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-semibold text-gray-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
              What&apos;s Included
            </label>
            <input
              type="text"
              value={includes}
              onChange={(e) => setIncludes(e.target.value)}
              placeholder="Private 4x4 Jeep, tracker, refreshments & gate coordination"
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-semibold text-gray-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
            Detailed Service Description & Fleet / Property Info
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe vehicle model/year, safari timing, room amenities, cancellation terms, and pickup zones..."
            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#151822] border border-gray-200 dark:border-[#2C3144] text-xs font-medium text-gray-900 dark:text-white"
          />
        </div>
      </div>

      {/* 4. Cover Image & Gallery / Proof Photos */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Cover Photo Preset or Custom Upload
          </span>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-[#23283A] hover:bg-gray-200 dark:hover:bg-[#2D334A] text-xs font-bold text-gray-800 dark:text-white cursor-pointer">
              <UploadCloud className="w-3.5 h-3.5 text-[#FF5A36]" />
              <span>{isUploadingImage ? 'Uploading...' : 'Upload Cover Photo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={isUploadingImage}
                onChange={(e) => onUploadImage(e, 'cover')}
              />
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-[#23283A] hover:bg-gray-200 dark:hover:bg-[#2D334A] text-xs font-bold text-gray-800 dark:text-white cursor-pointer">
              <UploadCloud className="w-3.5 h-3.5 text-cyan-500" />
              <span>Add Fleet / License Photo</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={isUploadingImage}
                onChange={(e) => onUploadImage(e, 'gallery')}
              />
            </label>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {Object.keys(TRAVEL_IMAGE_PRESETS).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setCoverImage(key)}
              className={`relative w-16 h-12 rounded-xl overflow-hidden shrink-0 border-2 cursor-pointer transition-all ${
                coverImage === key
                  ? 'border-[#FF5A36] ring-2 ring-[#FF5A36]/30'
                  : 'border-gray-200 dark:border-[#2C3144] opacity-75 hover:opacity-100'
              }`}
            >
              <img
                src={resolveTravelImage(key)}
                alt={key}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          ))}
          {!TRAVEL_IMAGE_PRESETS[coverImage] && coverImage && (
            <div className="relative w-16 h-12 rounded-xl overflow-hidden shrink-0 border-2 border-[#FF5A36]">
              <img
                src={resolveTravelImage(coverImage)}
                alt="Uploaded cover"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>

        {galleryImages.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {galleryImages.map((imgUrl, idx) => (
              <div
                key={`${imgUrl}-${idx}`}
                className="relative w-16 h-12 rounded-xl overflow-hidden border border-gray-200 dark:border-[#2C3144]"
              >
                <img
                  src={resolveTravelImage(imgUrl)}
                  alt={`Partner gallery ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setGalleryImages((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Remove gallery image"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
