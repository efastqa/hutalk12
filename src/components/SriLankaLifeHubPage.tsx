import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  BedDouble,
  Wrench,
  Briefcase,
  TrendingUp,
  Droplets,
  CakeSlice,
  MapPin,
  Phone,
  MessageCircle,
  Search,
  Plus,
  ShieldCheck,
  RefreshCw,
  Fuel,
  Coins,
  Globe,
  ShoppingBasket,
  Star,
  Share2,
  Check,
  X,
  Send,
  Store,
  Utensils,
  Calculator,
} from 'lucide-react';
import {
  CommunityAlert,
  EStore,
  LifeHubSectionId,
  Listing,
  SriLankaDailyRatesPayload,
  User,
} from '../types';
import { api } from '../services/api';
import { SRI_LANKA_DISTRICTS_SEO, buildPublicListingUrl } from '../utils/seo';

import hubBoardingRoomImg from '../assets/images/hub_boarding_room_1796117419041.jpg';
import hubSkilledTradesImg from '../assets/images/hub_skilled_trades_1796117419405.jpg';
import hubJobsCareerImg from '../assets/images/hub_jobs_career_1796117419803.jpg';
import hubDailyRatesImg from '../assets/images/hub_daily_rates_1796117419704.jpg';
import hubBloodCommunityImg from '../assets/images/hub_blood_community_1796117421596.jpg';
import hubBakersCateringImg from '../assets/images/hub_bakers_catering_1796117421388.jpg';

export interface SriLankaLifeHubPageProps {
  activeSection: LifeHubSectionId;
  onChangeSection: (section: LifeHubSectionId) => void;
  listings: Listing[];
  eStores: EStore[];
  currentUser: User | null;
  isAdminLoggedIn: boolean;
  selectedDistrict?: string;
  onSelectListing: (listing: Listing) => void;
  onOpenPostAdWithCategory: (category: string) => void;
  onOpenEStore: (store?: EStore) => void;
  onOpenBuyerRequestBoard: () => void;
  onBackToHome: () => void;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const ALL_DISTRICTS = ['All Sri Lanka', ...SRI_LANKA_DISTRICTS_SEO.map((d) => d.name)];

interface HubTabMeta {
  id: LifeHubSectionId;
  label: string;
  shortTitle: string;
  headline: string;
  subtitle: string;
  image: string;
  icon: React.ComponentType<{ className?: string }>;
}

const HUB_TABS: HubTabMeta[] = [
  {
    id: 'boardings',
    label: 'Boardings & Roommates',
    shortTitle: 'Boarding & Hostels',
    headline: 'Sri Lanka Boarding, Hostels & Roommates Finder',
    subtitle: 'Search student rooms, girls/boys hostels, annexes, and shared roommates near major universities and work hubs.',
    image: hubBoardingRoomImg,
    icon: BedDouble,
  },
  {
    id: 'services',
    label: 'Skilled Services',
    shortTitle: 'Trades & Technicians',
    headline: 'Skilled Services & Local Trades Directory',
    subtitle: 'Connect directly with verified electricians, plumbers, AC technicians, auto mechanics, painters, and tutors by district.',
    image: hubSkilledTradesImg,
    icon: Wrench,
  },
  {
    id: 'jobs',
    label: 'SL & Foreign Jobs',
    shortTitle: 'Jobs Board',
    headline: 'Sri Lanka & Verified Foreign Jobs Board',
    subtitle: 'Local full-time, part-time, remote IT roles, and licensed overseas agency vacancies with clear LKR salary ranges.',
    image: hubJobsCareerImg,
    icon: Briefcase,
  },
  {
    id: 'rates',
    label: 'Daily SL Rates',
    shortTitle: 'Fuel, Gold & FX',
    headline: 'Daily Sri Lanka Rates Tracker',
    subtitle: 'Check Ceylon petrol & diesel prices, 22K/24K Sea Street gold per pavan, LKR exchange rates, and Pettah market prices.',
    image: hubDailyRatesImg,
    icon: TrendingUp,
  },
  {
    id: 'alerts',
    label: 'Lost & Found · Blood',
    shortTitle: 'Community Alerts',
    headline: 'Lost & Found + Urgent Blood Donor Board',
    subtitle: 'Post urgent hospital blood donor requests by blood group or report lost NICs, passports, wallets, and pets.',
    image: hubBloodCommunityImg,
    icon: Droplets,
  },
  {
    id: 'catering',
    label: 'Bakers & Catering',
    shortTitle: 'Food & Events',
    headline: 'Home Bakers, Catering & Event Vendors Hub',
    subtitle: 'Find Sri Lankan celebration cakes, wedding rice & curry caterers, traditional kavum/watalappan makers, and decor pros.',
    image: hubBakersCateringImg,
    icon: CakeSlice,
  },
];

// ---------------------------------------------------------------------------
// 1. Boarding & Campus Reference Data
// ---------------------------------------------------------------------------
interface CampusZone {
  id: string;
  label: string;
  district: string;
  keywords: string[];
  typicalMonthlyLkr: string;
  areaTips: string;
}

const CAMPUS_ZONES: CampusZone[] = [
  {
    id: 'all',
    label: 'All Campuses & Towns',
    district: 'All Sri Lanka',
    keywords: [],
    typicalMonthlyLkr: 'Rs. 9,500 – 45,000',
    areaTips: 'Filter by university or choose your preferred district across Sri Lanka.',
  },
  {
    id: 'uoc',
    label: 'Colombo / UoC & Reid Ave',
    district: 'Colombo',
    keywords: ['colombo', 'borella', 'kirulapone', 'narahenpita', 'thimbirigasyaya', 'bambalapitiya'],
    typicalMonthlyLkr: 'Rs. 16,000 – 42,000',
    areaTips: 'Borella, Narahenpita & Kirulapone offer direct 138/120 bus routes to Colombo 07.',
  },
  {
    id: 'uom',
    label: 'Moratuwa / Katubedda',
    district: 'Colombo',
    keywords: ['moratuwa', 'katubedda', 'ratmalana', 'rawathawatta', 'piliyandala'],
    typicalMonthlyLkr: 'Rs. 10,000 – 26,000',
    areaTips: 'Walkable lanes behind Katubedda campus and Galle Road offer student rooms with Wi-Fi.',
  },
  {
    id: 'uop',
    label: 'Peradeniya / Kandy',
    district: 'Kandy',
    keywords: ['peradeniya', 'kandy', 'gampola', 'getambe', 'mulgampola'],
    typicalMonthlyLkr: 'Rs. 9,000 – 24,000',
    areaTips: 'Getambe, Galaha Junction & Hindagala are top student pockets with cool hill climate.',
  },
  {
    id: 'sliit',
    label: 'SLIIT / Malabe & Kaduwela',
    district: 'Colombo',
    keywords: ['malabe', 'kaduwela', 'battaramulla', 'thalawathugoda', 'hokandara'],
    typicalMonthlyLkr: 'Rs. 12,000 – 32,000',
    areaTips: '177 route along New Kandy Road hosts single AC studios and shared student annexes.',
  },
  {
    id: 'usj',
    label: 'Jayewardenepura / Nugegoda',
    district: 'Colombo',
    keywords: ['nugegoda', 'wijerama', 'gangodawila', 'maharagama', 'nawinna'],
    typicalMonthlyLkr: 'Rs. 11,000 – 28,000',
    areaTips: 'Wijerama Junction and Soratha Mawatha have girls/boys hostels within 10 mins walk.',
  },
  {
    id: 'uok',
    label: 'Kelaniya / Dalugama',
    district: 'Gampaha',
    keywords: ['kelaniya', 'dalugama', 'kiribathgoda', 'kadawatha', 'wattala'],
    typicalMonthlyLkr: 'Rs. 9,500 – 22,000',
    areaTips: 'Kandy Road (Tyre Junction & Dalugama) has budget shared rooms and home-cooked meal options.',
  },
  {
    id: 'uoj',
    label: 'Jaffna / Thirunelveli',
    district: 'Jaffna',
    keywords: ['jaffna', 'thirunelveli', 'kokuvil', 'kondavil', 'nallur'],
    typicalMonthlyLkr: 'Rs. 8,500 – 20,000',
    areaTips: 'Thirunelveli & Kokuvil streets feature quiet single rooms with bicycle parking & meals.',
  },
];

// ---------------------------------------------------------------------------
// 2. Skilled Services Benchmark & Trade Filters
// ---------------------------------------------------------------------------
interface TradeBench {
  id: string;
  label: string;
  calloutRate: string;
  keywords: string[];
}

const TRADE_OPTIONS: TradeBench[] = [
  { id: 'all', label: 'All Trades', calloutRate: 'Rs. 2,000+', keywords: [] },
  { id: 'electrician', label: 'Electrician & Wiring', calloutRate: 'Rs. 2,500 / visit', keywords: ['electric', 'wiring', 'breaker', 'generator', 'solar'] },
  { id: 'plumber', label: 'Plumber & Water Tank', calloutRate: 'Rs. 2,500 / visit', keywords: ['plumb', 'pipe', 'pump', 'leak', 'bathroom', 'geyser'] },
  { id: 'ac', label: 'AC Service & Repair', calloutRate: 'Rs. 5,500 / service', keywords: ['ac', 'air condition', 'inverter', 'fridge', 'cooling'] },
  { id: 'mechanic', label: 'Auto Mechanic & Hybrid', calloutRate: 'Rs. 3,000 / check', keywords: ['mechanic', 'auto', 'hybrid', 'battery', 'car repair', 'garage'] },
  { id: 'mason', label: 'Painter, Mason & Roofing', calloutRate: 'Rs. 4,000 / day', keywords: ['paint', 'mason', 'tile', 'roof', 'ceiling', 'waterproof', 'construct'] },
  { id: 'tutor', label: 'Home Tutor & A/L Classes', calloutRate: 'Rs. 2,000 / hr', keywords: ['tutor', 'tuition', 'maths', 'english', 'science', 'class', 'ielts'] },
  { id: 'photo', label: 'Photography & Video', calloutRate: 'Rs. 18,000 / session', keywords: ['photo', 'video', 'drone', 'camera', 'bridal', 'wedding'] },
  { id: 'clean', label: 'Deep Clean & Pest Control', calloutRate: 'Rs. 6,500 / home', keywords: ['clean', 'sofa', 'pest', 'termite', 'garden'] },
];

// ---------------------------------------------------------------------------
// 3. Jobs Board Constants
// ---------------------------------------------------------------------------
const JOB_SCOPES = [
  { id: 'all', label: 'All Vacancies' },
  { id: 'local', label: 'Sri Lanka Local' },
  { id: 'overseas', label: 'Foreign / Overseas' },
  { id: 'remote', label: 'Remote & IT' },
] as const;

const JOB_INDUSTRIES = [
  'All Industries',
  'IT & Software',
  'Hospitality & Tourism',
  'Healthcare & Nursing',
  'Construction & Trades',
  'Drivers & Logistics',
  'Sales & Office Admin',
];

const BLOOD_GROUPS = ['All', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

const CATERING_SPECIALTIES = [
  { id: 'all', label: 'All Vendors' },
  { id: 'catering', label: 'Wedding & Event Catering' },
  { id: 'cakes', label: 'Home Bakers & Custom Cakes' },
  { id: 'sweetmeats', label: 'Kavum, Kokis & Watalappan' },
  { id: 'halal', label: 'Halal / Biryani & Sawan' },
  { id: 'decor', label: 'Poruwa, Florals & Decor' },
  { id: 'sound', label: 'Sound, DJ & Lighting' },
];

function cleanWhatsAppNumber(phone?: string): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('94')) return digits;
  if (digits.startsWith('0')) return `94${digits.slice(1)}`;
  return `94${digits}`;
}

function formatTimeAgo(iso?: string): string {
  if (!iso) return 'Recently';
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export const SriLankaLifeHubPage: React.FC<SriLankaLifeHubPageProps> = ({
  activeSection,
  onChangeSection,
  listings,
  eStores,
  currentUser,
  isAdminLoggedIn,
  selectedDistrict = 'All Sri Lanka',
  onSelectListing,
  onOpenPostAdWithCategory,
  onOpenEStore,
  onOpenBuyerRequestBoard,
  onBackToHome,
  onToast,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [heroImgFailed, setHeroImgFailed] = useState<Record<string, boolean>>({});
  const [districtFilter, setDistrictFilter] = useState<string>(selectedDistrict || 'All Sri Lanka');

  useEffect(() => {
    if (selectedDistrict) {
      setDistrictFilter(selectedDistrict);
    }
  }, [selectedDistrict]);

  const activeMeta = useMemo(
    () => HUB_TABS.find((t) => t.id === activeSection) || HUB_TABS[0],
    [activeSection]
  );

  // -------------------------------------------------------------------------
  // 1. Boarding & Roommates State
  // -------------------------------------------------------------------------
  const [campusId, setCampusId] = useState<string>('all');
  const [stayMode, setStayMode] = useState<'all' | 'single' | 'roommate' | 'girls' | 'boys' | 'annex'>('all');
  const [maxBoardingRent, setMaxBoardingRent] = useState<number>(60000);
  const [boardingSearch, setBoardingSearch] = useState<string>('');
  const [reqWifi, setReqWifi] = useState(false);
  const [reqAc, setReqAc] = useState(false);
  const [reqMeals, setReqMeals] = useState(false);

  const selectedCampus = useMemo(
    () => CAMPUS_ZONES.find((c) => c.id === campusId) || CAMPUS_ZONES[0],
    [campusId]
  );

  const boardingListings = useMemo(() => {
    return listings.filter((l) => {
      if (l.status !== 'approved') return false;
      const catLower = (l.category || '').toLowerCase();
      const propLower = (l.propertyType || '').toLowerCase();
      const titleDesc = `${l.title} ${l.description} ${l.location} ${(l.amenities || []).join(' ')}`.toLowerCase();
      const isBoarding =
        catLower.includes('boarding') ||
        catLower.includes('annex') ||
        propLower.includes('room') ||
        propLower.includes('annex') ||
        (catLower === 'property' && /(boarding|hostel|roommate|annex)/i.test(titleDesc));

      if (!isBoarding) return false;
      if (districtFilter !== 'All Sri Lanka') {
        const d = (l.district || l.location || '').toLowerCase();
        if (!d.includes(districtFilter.toLowerCase())) return false;
      }
      if (campusId !== 'all') {
        const campus = CAMPUS_ZONES.find((c) => c.id === campusId);
        if (campus) {
          const matchesLoc = campus.keywords.some((kw) => titleDesc.includes(kw));
          const matchesDist = (l.district || l.location || '').toLowerCase().includes(campus.district.toLowerCase());
          if (!matchesLoc && !matchesDist) return false;
        }
      }
      if (stayMode === 'roommate' && !/(roommate|share|shared)/i.test(titleDesc)) return false;
      if (stayMode === 'girls' && !/(girl|female|ladies|women)/i.test(titleDesc)) return false;
      if (stayMode === 'boys' && !/(boy|male|gents|men)/i.test(titleDesc)) return false;
      if (stayMode === 'annex' && !/(annex|studio|apartment)/i.test(titleDesc)) return false;
      if (stayMode === 'single' && !/(single|private)/i.test(titleDesc)) return false;
      if (maxBoardingRent < 60000 && Number(l.price) > 0 && Number(l.price) > maxBoardingRent) return false;
      if (reqWifi && !/(wi-fi|wifi|internet|fiber)/i.test(titleDesc)) return false;
      if (reqAc && !/(a\/c|air condition|\bac\b)/i.test(titleDesc)) return false;
      if (reqMeals && !/(meal|food|breakfast|dinner|cooking)/i.test(titleDesc)) return false;
      if (boardingSearch.trim() && !titleDesc.includes(boardingSearch.trim().toLowerCase())) return false;
      return true;
    });
  }, [listings, districtFilter, campusId, stayMode, maxBoardingRent, reqWifi, reqAc, reqMeals, boardingSearch]);

  // -------------------------------------------------------------------------
  // 2. Skilled Services Directory State
  // -------------------------------------------------------------------------
  const [selectedTrade, setSelectedTrade] = useState<string>('all');
  const [onlyVerifiedPros, setOnlyVerifiedPros] = useState(false);
  const [onlyEmergency247, setOnlyEmergency247] = useState(false);
  const [serviceSort, setServiceSort] = useState<'recommended' | 'price_asc' | 'rated'>('recommended');

  const serviceListings = useMemo(() => {
    const tradeObj = TRADE_OPTIONS.find((t) => t.id === selectedTrade);
    const filtered = listings.filter((l) => {
      if (l.status !== 'approved') return false;
      const catLower = (l.category || '').toLowerCase();
      if (!catLower.includes('service') && !catLower.includes('education')) return false;
      if (districtFilter !== 'All Sri Lanka') {
        const areaText = `${l.district || ''} ${l.location || ''} ${l.serviceArea || ''}`.toLowerCase();
        if (!areaText.includes(districtFilter.toLowerCase()) && !areaText.includes('islandwide')) return false;
      }
      if (onlyVerifiedPros && !l.isVerifiedPro) return false;
      if (onlyEmergency247 && !l.isEmergency247) return false;
      if (selectedTrade !== 'all' && tradeObj) {
        const blob = `${l.title} ${l.serviceTrade || ''} ${l.description} ${(l.serviceFeatures || []).join(' ')}`.toLowerCase();
        if (!tradeObj.keywords.some((kw) => blob.includes(kw))) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (serviceSort === 'price_asc') return (Number(a.price) || 0) - (Number(b.price) || 0);
      if (serviceSort === 'rated') return (Number(b.sellerRating) || 0) - (Number(a.sellerRating) || 0);
      return Number(Boolean(b.isVerifiedPro)) - Number(Boolean(a.isVerifiedPro));
    });
  }, [listings, districtFilter, selectedTrade, onlyVerifiedPros, onlyEmergency247, serviceSort]);

  // -------------------------------------------------------------------------
  // 3. Sri Lanka & Foreign Jobs Board State
  // -------------------------------------------------------------------------
  const [jobScope, setJobScope] = useState<'all' | 'local' | 'overseas' | 'remote'>('all');
  const [jobTypeFilter, setJobTypeFilter] = useState<string>('All');
  const [jobIndustry, setJobIndustry] = useState<string>('All Industries');
  const [jobSearch, setJobSearch] = useState<string>('');
  const [applyModalJob, setApplyModalJob] = useState<Listing | null>(null);
  const [applicantName, setApplicantName] = useState(currentUser?.fullname || '');
  const [applicantPhone, setApplicantPhone] = useState(currentUser?.phone || '');
  const [applicantExp, setApplicantExp] = useState('');
  const [applicantNote, setApplicantNote] = useState('');

  const jobListings = useMemo(() => {
    return listings.filter((l) => {
      if (l.status !== 'approved') return false;
      if ((l.category || '').toLowerCase() !== 'jobs') return false;
      const blob = `${l.title} ${l.description} ${l.location} ${l.district || ''} ${l.jobType || ''}`.toLowerCase();

      if (districtFilter !== 'All Sri Lanka') {
        const loc = `${l.district || ''} ${l.location || ''}`.toLowerCase();
        if (!loc.includes(districtFilter.toLowerCase()) && !loc.includes('remote') && !loc.includes('islandwide')) {
          return false;
        }
      }
      if (jobScope === 'overseas' && !/(dubai|uae|qatar|saudi|oman|kuwait|japan|korea|europe|uk|romania|poland|foreign|overseas|maldives)/i.test(blob)) {
        return false;
      }
      if (jobScope === 'remote' && !(l.jobType === 'Remote' || /(remote|work from home|wfh|online)/i.test(blob))) {
        return false;
      }
      if (jobScope === 'local' && /(dubai|uae|qatar|saudi|japan|korea|europe|overseas)/i.test(blob)) {
        return false;
      }
      if (jobTypeFilter !== 'All' && (l.jobType || '').toLowerCase() !== jobTypeFilter.toLowerCase()) {
        return false;
      }
      if (jobIndustry !== 'All Industries') {
        const indMap: Record<string, string[]> = {
          'IT & Software': ['software', 'developer', 'react', 'it', 'qa', 'designer', 'data'],
          'Hospitality & Tourism': ['hotel', 'chef', 'waiter', 'resort', 'tourism', 'barista', 'reception'],
          'Healthcare & Nursing': ['nurse', 'caregiver', 'pharmacy', 'hospital', 'medical', 'doctor'],
          'Construction & Trades': ['mason', 'welder', 'electrician', 'plumber', 'carpenter', 'ac ', 'site'],
          'Drivers & Logistics': ['driver', 'rider', 'delivery', 'forklift', 'logistics', 'courier'],
          'Sales & Office Admin': ['sales', 'accountant', 'clerk', 'admin', 'marketing', 'coordinator'],
        };
        const kws = indMap[jobIndustry] || [];
        if (kws.length > 0 && !kws.some((kw) => blob.includes(kw))) return false;
      }
      if (jobSearch.trim() && !blob.includes(jobSearch.trim().toLowerCase())) return false;
      return true;
    });
  }, [listings, districtFilter, jobScope, jobTypeFilter, jobIndustry, jobSearch]);

  const handleSubmitJobApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyModalJob) return;
    if (!applicantName.trim() || !applicantPhone.trim()) {
      onToast?.('Please enter your name and phone number to apply.', 'error');
      return;
    }
    const text = [
      `Job Application via HUTA.LK`,
      `Role: ${applyModalJob.title}`,
      `Name: ${applicantName.trim()}`,
      `Phone: ${applicantPhone.trim()}`,
      applicantExp.trim() ? `Experience: ${applicantExp.trim()}` : '',
      applicantNote.trim() ? `Note / CV Link: ${applicantNote.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const wa = cleanWhatsAppNumber(applyModalJob.phone);
    if (wa) {
      window.open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
      onToast?.('Opening WhatsApp with your application ready to send.', 'success');
    } else {
      await navigator.clipboard.writeText(text).catch(() => {});
      onToast?.('Application summary copied to clipboard.', 'success');
    }
    setApplyModalJob(null);
  };

  // -------------------------------------------------------------------------
  // 4. Daily Sri Lanka Rates Tracker State
  // -------------------------------------------------------------------------
  const [ratesData, setRatesData] = useState<SriLankaDailyRatesPayload | null>(null);
  const [isLoadingRates, setIsLoadingRates] = useState(false);
  const [ratesSubTab, setRatesSubTab] = useState<'all' | 'fuel' | 'gold' | 'fx' | 'produce'>('all');
  const [tripKm, setTripKm] = useState<string>('120');
  const [vehicleKmPerL, setVehicleKmPerL] = useState<string>('14');
  const [selectedFuelId, setSelectedFuelId] = useState<string>('petrol_92');
  const [goldWeightGrams, setGoldWeightGrams] = useState<string>('8');
  const [goldKarat, setGoldKarat] = useState<'22k' | '24k'>('22k');

  const loadDailyRates = async () => {
    setIsLoadingRates(true);
    try {
      const data = await api.getSriLankaDailyRates();
      setRatesData(data);
    } catch {
      onToast?.('Could not refresh live FX rates; showing Sri Lanka reference table.', 'info');
    } finally {
      setIsLoadingRates(false);
    }
  };

  useEffect(() => {
    if (activeSection === 'rates' && !ratesData && !isLoadingRates) {
      loadDailyRates();
    }
  }, [activeSection]);

  const fuelCalcResult = useMemo(() => {
    const km = Math.max(0, Number(tripKm) || 0);
    const kml = Math.max(1, Number(vehicleKmPerL) || 12);
    const fuelRow = ratesData?.fuelAndGas.find((f) => f.id === selectedFuelId);
    const unitPrice = fuelRow?.priceLkr || 311;
    const litres = km / kml;
    const costOneWay = Math.round(litres * unitPrice);
    return {
      litres: Math.round(litres * 10) / 10,
      costOneWay,
      costRoundTrip: costOneWay * 2,
      fuelName: fuelRow?.label || 'Lanka Petrol 92 Octane',
    };
  }, [tripKm, vehicleKmPerL, selectedFuelId, ratesData]);

  const goldCalcResult = useMemo(() => {
    const grams = Math.max(0, Number(goldWeightGrams) || 0);
    const rateRow = ratesData?.goldRates.find((g) =>
      goldKarat === '24k' ? g.id === 'gold_24k_gram' : g.id === 'gold_22k_gram'
    );
    const perGram = rateRow?.priceLkr || (goldKarat === '24k' ? 26815 : 24800);
    const pavans = grams / 8;
    return {
      totalLkr: Math.round(grams * perGram),
      pavans: Math.round(pavans * 100) / 100,
      perGram,
    };
  }, [goldWeightGrams, goldKarat, ratesData]);

  // -------------------------------------------------------------------------
  // 5. Lost & Found + Urgent Blood Donor Board State
  // -------------------------------------------------------------------------
  const [alerts, setAlerts] = useState<CommunityAlert[]>([]);
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(false);
  const [alertFilterType, setAlertFilterType] = useState<'all' | 'blood' | 'lost' | 'found'>('all');
  const [alertBloodFilter, setAlertBloodFilter] = useState<string>('All');
  const [alertStatusFilter, setAlertStatusFilter] = useState<'active' | 'resolved' | 'all'>('active');
  const [showPostAlertModal, setShowPostAlertModal] = useState(false);
  const [respondingAlert, setRespondingAlert] = useState<CommunityAlert | null>(null);
  const [copiedAlertId, setCopiedAlertId] = useState<string | null>(null);

  // Create Alert form
  const [newAlertType, setNewAlertType] = useState<'blood' | 'lost' | 'found'>('blood');
  const [newAlertTitle, setNewAlertTitle] = useState('');
  const [newAlertDistrict, setNewAlertDistrict] = useState(
    selectedDistrict !== 'All Sri Lanka' ? selectedDistrict : 'Colombo'
  );
  const [newAlertLocation, setNewAlertLocation] = useState('');
  const [newAlertBloodGroup, setNewAlertBloodGroup] = useState('O-');
  const [newAlertHospital, setNewAlertHospital] = useState('');
  const [newAlertUnits, setNewAlertUnits] = useState('2');
  const [newAlertUrgency, setNewAlertUrgency] = useState<'critical' | 'urgent' | 'normal'>('critical');
  const [newAlertItemType, setNewAlertItemType] = useState('NIC / Wallet / ID');
  const [newAlertReward, setNewAlertReward] = useState('');
  const [newAlertDesc, setNewAlertDesc] = useState('');
  const [newAlertContactName, setNewAlertContactName] = useState(currentUser?.fullname || '');
  const [newAlertPhone, setNewAlertPhone] = useState(currentUser?.phone || '');
  const [isSubmittingAlert, setIsSubmittingAlert] = useState(false);

  // Response form
  const [respName, setRespName] = useState(currentUser?.fullname || '');
  const [respPhone, setRespPhone] = useState(currentUser?.phone || '');
  const [respMsg, setRespMsg] = useState('');
  const [isSubmittingResp, setIsSubmittingResp] = useState(false);

  const loadCommunityAlerts = async () => {
    setIsLoadingAlerts(true);
    try {
      const list = await api.getCommunityAlerts();
      setAlerts(list);
    } catch {
      // ignore initial error
    } finally {
      setIsLoadingAlerts(false);
    }
  };

  useEffect(() => {
    if (activeSection === 'alerts') {
      loadCommunityAlerts();
    }
  }, [activeSection]);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (alertFilterType !== 'all' && a.alertType !== alertFilterType) return false;
      if (alertStatusFilter !== 'all' && a.status !== alertStatusFilter) return false;
      if (districtFilter !== 'All Sri Lanka' && a.district.toLowerCase() !== districtFilter.toLowerCase()) return false;
      if (
        (alertFilterType === 'blood' || alertFilterType === 'all') &&
        alertBloodFilter !== 'All' &&
        a.alertType === 'blood' &&
        a.bloodGroup !== alertBloodFilter
      ) {
        return false;
      }
      if (alertBloodFilter !== 'All' && a.alertType !== 'blood') return false;
      return true;
    });
  }, [alerts, alertFilterType, alertStatusFilter, districtFilter, alertBloodFilter]);

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlertTitle.trim() || !newAlertPhone.trim() || !newAlertDesc.trim()) {
      onToast?.('Please fill in the headline, description, and contact phone.', 'error');
      return;
    }
    setIsSubmittingAlert(true);
    try {
      const created = await api.createCommunityAlert({
        alertType: newAlertType,
        title: newAlertTitle.trim(),
        district: newAlertDistrict,
        location: newAlertLocation.trim() || newAlertDistrict,
        bloodGroup: newAlertType === 'blood' ? newAlertBloodGroup : undefined,
        hospital: newAlertType === 'blood' ? newAlertHospital.trim() : undefined,
        unitsNeeded: newAlertType === 'blood' ? Math.max(1, Number(newAlertUnits) || 1) : undefined,
        urgency: newAlertType === 'blood' ? newAlertUrgency : newAlertType === 'lost' ? 'urgent' : 'normal',
        itemType: newAlertType !== 'blood' ? newAlertItemType : undefined,
        rewardNote: newAlertType !== 'blood' ? newAlertReward.trim() : undefined,
        description: newAlertDesc.trim(),
        contactName: newAlertContactName.trim() || 'Community Member',
        contactPhone: newAlertPhone.trim(),
        userId: currentUser?.id || 'guest',
      });
      setAlerts((prev) => [created, ...prev]);
      setShowPostAlertModal(false);
      setNewAlertTitle('');
      setNewAlertLocation('');
      setNewAlertHospital('');
      setNewAlertReward('');
      setNewAlertDesc('');
      onToast?.('Community alert published live!', 'success');
    } catch (err: any) {
      onToast?.(err?.message || 'Failed to publish alert.', 'error');
    } finally {
      setIsSubmittingAlert(false);
    }
  };

  const handleSubmitResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!respondingAlert) return;
    if (!respName.trim() || !respPhone.trim() || !respMsg.trim()) {
      onToast?.('Please fill in your name, phone number, and message.', 'error');
      return;
    }
    setIsSubmittingResp(true);
    try {
      const updated = await api.respondToCommunityAlert(respondingAlert.id, {
        responderName: respName.trim(),
        responderPhone: respPhone.trim(),
        message: respMsg.trim(),
      });
      setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setRespondingAlert(null);
      setRespMsg('');
      onToast?.('Your help message has been posted to the alert!', 'success');
    } catch (err: any) {
      onToast?.(err?.message || 'Could not submit response.', 'error');
    } finally {
      setIsSubmittingResp(false);
    }
  };

  const handleToggleAlertStatus = async (alert: CommunityAlert) => {
    const nextStatus = alert.status === 'active' ? 'resolved' : 'active';
    try {
      const updated = await api.updateCommunityAlertStatus(alert.id, nextStatus);
      setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      onToast?.(
        nextStatus === 'resolved' ? 'Alert marked as resolved.' : 'Alert reopened as active.',
        'success'
      );
    } catch {
      onToast?.('Could not update alert status.', 'error');
    }
  };

  const handleShareAlert = async (alert: CommunityAlert) => {
    const text =
      alert.alertType === 'blood'
        ? `URGENT BLOOD NEEDED (${alert.bloodGroup || 'Any'}) · ${alert.hospital || alert.location}, ${alert.district}\n${alert.title}\nCall: ${alert.contactPhone}\nShared via HUTA.LK`
        : `${alert.alertType === 'lost' ? 'LOST' : 'FOUND'} IN ${alert.district.toUpperCase()} (${alert.location})\n${alert.title}\n${alert.description}\nCall: ${alert.contactPhone}\nShared via HUTA.LK`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAlertId(alert.id);
      onToast?.('Alert details copied to share on WhatsApp or Facebook.', 'success');
      window.setTimeout(() => setCopiedAlertId(null), 2000);
    } catch {
      onToast?.('Could not copy alert text.', 'error');
    }
  };

  // -------------------------------------------------------------------------
  // 6. Home Bakers, Catering & Event Vendors State
  // -------------------------------------------------------------------------
  const [cateringSpecialty, setCateringSpecialty] = useState<string>('all');
  const [guestCount, setGuestCount] = useState<number>(100);
  const [cateringTier, setCateringTier] = useState<'hightea' | 'ricecurry' | 'wedding'>('ricecurry');

  const cateringEstimate = useMemo(() => {
    const perHead = cateringTier === 'hightea' ? 1350 : cateringTier === 'ricecurry' ? 2450 : 4200;
    const total = Math.max(10, guestCount) * perHead;
    return { perHead, total };
  }, [guestCount, cateringTier]);

  const cateringListings = useMemo(() => {
    return listings.filter((l) => {
      if (l.status !== 'approved') return false;
      const cat = (l.category || '').toLowerCase();
      const blob = `${l.title} ${l.description} ${l.category} ${l.serviceTrade || ''}`.toLowerCase();
      const isMatchCat =
        cat.includes('wedding') ||
        cat.includes('event') ||
        /(cater|baker|cake|kavum|kokis|watalappan|biryani|sawan|sweetmeat|poruwa|florist|dj|lighting)/i.test(blob);
      if (!isMatchCat) return false;
      if (districtFilter !== 'All Sri Lanka') {
        const loc = `${l.district || ''} ${l.location || ''}`.toLowerCase();
        if (!loc.includes(districtFilter.toLowerCase()) && !loc.includes('islandwide')) return false;
      }
      if (cateringSpecialty === 'catering' && !/(cater|buffet|lunch|dinner|rice)/i.test(blob)) return false;
      if (cateringSpecialty === 'cakes' && !/(cake|baker|cupcake|pastry|dessert)/i.test(blob)) return false;
      if (cateringSpecialty === 'sweetmeats' && !/(kavum|kokis|watalappan|aluwa|sweet|avurudu)/i.test(blob)) return false;
      if (cateringSpecialty === 'halal' && !/(halal|biryani|sawan|muslim|mutton)/i.test(blob)) return false;
      if (cateringSpecialty === 'decor' && !/(poruwa|floral|decor|flower|settee)/i.test(blob)) return false;
      if (cateringSpecialty === 'sound' && !/(sound|dj|light|band|stage)/i.test(blob)) return false;
      return true;
    });
  }, [listings, districtFilter, cateringSpecialty]);

  const foodEStores = useMemo(() => {
    return eStores.filter((s) => {
      const cat = (s.category || '').toLowerCase();
      const blob = `${s.storeName} ${s.tagline} ${s.description} ${s.category}`.toLowerCase();
      const isFoodStore =
        cat.includes('gourmet') ||
        cat.includes('food') ||
        cat.includes('tea') ||
        cat.includes('grocer') ||
        /(cake|bake|cater|sweet|chocolate|spice|kitchen|halal)/i.test(blob);
      if (!isFoodStore) return false;
      if (districtFilter !== 'All Sri Lanka') {
        const dist = (s.district || '').toLowerCase();
        if (!dist.includes(districtFilter.toLowerCase()) && !dist.includes('islandwide')) return false;
      }
      return true;
    });
  }, [eStores, districtFilter]);

  const ActiveIcon = activeMeta.icon;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0C10] text-gray-900 dark:text-white pb-24 transition-colors duration-200">
      {/* Top Sub-Header & Segmented Hub Navigation */}
      <div className="bg-white dark:bg-[#12141C] border-b border-gray-200/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onBackToHome}
                className="min-w-[40px] min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10 text-gray-700 dark:text-gray-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Marketplace</span>
              </button>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#FF5A36]">
                  Sri Lanka Everyday Hub
                </p>
                <h1 className="text-base sm:text-xl font-extrabold tracking-tight truncate">
                  {activeMeta.shortTitle}
                </h1>
              </div>
            </div>

            {/* District Quick Filter */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <MapPin className="w-4 h-4 text-[#FF5A36] shrink-0" />
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                aria-label="Filter hub by Sri Lankan district"
                className="min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#181B26] text-xs font-bold text-gray-800 dark:text-gray-100 outline-none cursor-pointer"
              >
                {ALL_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 6 Single-Line Interactive Hub Tabs */}
          <div
            role="tablist"
            aria-label="Sri Lanka Everyday Hub sections"
            className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-gray-100 dark:bg-[#191C26] overflow-x-auto no-scrollbar"
          >
            {HUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeSection;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onChangeSection(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[40px] rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-white dark:bg-[#252A3A] text-gray-900 dark:text-white shadow-xs'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FF5A36]' : 'text-current'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Balanced 2-Column Hero Split */}
        <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
              <span className="text-[#FF5A36] font-bold">HUTA.LK</span>
              <span aria-hidden="true">·</span>
              <span>{districtFilter}</span>
              <span aria-hidden="true">·</span>
              <span>Zero Commission</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900 dark:text-white [text-wrap:balance]">
              {activeMeta.headline}
            </h2>

            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed max-w-2xl">
              {activeMeta.subtitle}
            </p>

            {/* Primary Action for Current Section */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {activeSection === 'boardings' && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenPostAdWithCategory('Boardings & Annexes')}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Post Boarding or Annex</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenBuyerRequestBoard}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-white/5 hover:border-[#FF5A36] text-gray-800 dark:text-gray-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    Post Roommate Needed
                  </button>
                </>
              )}

              {activeSection === 'services' && (
                <button
                  type="button"
                  onClick={() => onOpenPostAdWithCategory('Services')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>List Your Skilled Service</span>
                </button>
              )}

              {activeSection === 'jobs' && (
                <button
                  type="button"
                  onClick={() => onOpenPostAdWithCategory('Jobs')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Post a Job Vacancy</span>
                </button>
              )}

              {activeSection === 'rates' && (
                <button
                  type="button"
                  onClick={loadDailyRates}
                  disabled={isLoadingRates}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingRates ? 'animate-spin' : ''}`} />
                  <span>{isLoadingRates ? 'Refreshing FX...' : 'Refresh Live Exchange Rates'}</span>
                </button>
              )}

              {activeSection === 'alerts' && (
                <button
                  type="button"
                  onClick={() => setShowPostAlertModal(true)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Post Blood Request or Lost / Found</span>
                </button>
              )}

              {activeSection === 'catering' && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenPostAdWithCategory('Weddings & Events')}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>List Bakery or Catering Ad</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEStore()}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-white/5 hover:border-[#FF5A36] text-gray-800 dark:text-gray-200 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <Store className="w-4 h-4" />
                    <span>Browse Food E-Stores</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-gray-100 dark:bg-[#1B1F2E]">
            {!heroImgFailed[activeMeta.id] ? (
              <img
                src={activeMeta.image}
                alt={activeMeta.headline}
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed((p) => ({ ...p, [activeMeta.id]: true }))}
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900">
                <ActiveIcon className="w-10 h-10 text-[#FF5A36] mb-2" />
                <span className="text-sm font-bold text-gray-700 dark:text-gray-200">
                  {activeMeta.shortTitle}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Section Content Switcher */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSection}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-6"
          >
            {/* ===============================================================
                MODULE 1: BOARDING, HOSTELS & ROOMMATES FINDER
               =============================================================== */}
            {activeSection === 'boardings' && (
              <div className="space-y-6">
                {/* Campus & Preference Filter Panel */}
                <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                        University / Work Hub Area
                      </label>
                      <select
                        value={campusId}
                        onChange={(e) => setCampusId(e.target.value)}
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm font-medium outline-none"
                      >
                        {CAMPUS_ZONES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                        Search Town, Lane or Keyword
                      </label>
                      <div className="relative">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={boardingSearch}
                          onChange={(e) => setBoardingSearch(e.target.value)}
                          placeholder="e.g. Katubedda, Girls Hostel, Wi-Fi..."
                          className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none focus:border-[#FF5A36]"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                        <span>Max Monthly Budget</span>
                        <span className="font-mono tabular-nums text-[#FF5A36]">
                          {maxBoardingRent >= 60000 ? 'Any' : `Rs. ${maxBoardingRent.toLocaleString()}`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={8000}
                        max={60000}
                        step={2000}
                        value={maxBoardingRent}
                        onChange={(e) => setMaxBoardingRent(Number(e.target.value))}
                        className="w-full accent-[#FF5A36] cursor-pointer mt-2"
                      />
                    </div>
                  </div>

                  {/* Stay Format Filter Tabs + Amenity Checkboxes */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-3 border-t border-gray-100 dark:border-white/10">
                    <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-[#1B1E2B]">
                      {[
                        { id: 'all', label: 'All Stays' },
                        { id: 'single', label: 'Single Rooms' },
                        { id: 'roommate', label: 'Shared / Roommates' },
                        { id: 'girls', label: 'Ladies Only' },
                        { id: 'boys', label: 'Gents Only' },
                        { id: 'annex', label: 'Annexes' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setStayMode(opt.id as any)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            stayMode === opt.id
                              ? 'bg-white dark:bg-[#262B3C] text-gray-900 dark:text-white shadow-2xs'
                              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-gray-700 dark:text-gray-300">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reqWifi}
                          onChange={(e) => setReqWifi(e.target.checked)}
                          className="rounded accent-[#FF5A36]"
                        />
                        <span>Fiber Wi-Fi</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reqAc}
                          onChange={(e) => setReqAc(e.target.checked)}
                          className="rounded accent-[#FF5A36]"
                        />
                        <span>A/C Room</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reqMeals}
                          onChange={(e) => setReqMeals(e.target.checked)}
                          className="rounded accent-[#FF5A36]"
                        />
                        <span>Meals Included</span>
                      </label>
                    </div>
                  </div>

                  {/* Selected Campus Quick Info */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-gray-100 dark:border-white/10 text-xs text-gray-600 dark:text-gray-300">
                    <div>
                      <span className="font-bold text-gray-900 dark:text-white">{selectedCampus.label}: </span>
                      <span>{selectedCampus.areaTips}</span>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-[#FF5A36] whitespace-nowrap shrink-0">
                      Avg: {selectedCampus.typicalMonthlyLkr} / month
                    </span>
                  </div>
                </div>

                {/* Live Boarding & Annex Listings Grid */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
                      Available Boardings & Annexes ({boardingListings.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setCampusId('all');
                        setStayMode('all');
                        setMaxBoardingRent(60000);
                        setBoardingSearch('');
                        setReqWifi(false);
                        setReqAc(false);
                        setReqMeals(false);
                      }}
                      className="text-xs font-bold text-gray-500 hover:text-[#FF5A36] cursor-pointer"
                    >
                      Reset filters
                    </button>
                  </div>

                  {boardingListings.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {boardingListings.map((item) => {
                        const wa = cleanWhatsAppNumber(item.phone);
                        return (
                          <div
                            key={item.id}
                            className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#FF5A36]/60"
                          >
                            <div
                              onClick={() => onSelectListing(item)}
                              className="cursor-pointer"
                            >
                              <div className="aspect-[16/10] bg-gray-100 dark:bg-[#1B1E2B] overflow-hidden">
                                <img
                                  src={item.image || hubBoardingRoomImg}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src = hubBoardingRoomImg;
                                  }}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="p-4 space-y-2">
                                <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                                  <span>{item.district || item.location}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.propertyType || 'Boarding / Annex'}</span>
                                </div>
                                <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white line-clamp-1">
                                  {item.title}
                                </h4>
                                <p className="text-base font-black text-[#FF5A36] font-mono tabular-nums">
                                  {item.price > 0 ? `Rs. ${item.price.toLocaleString()} / month` : 'Contact for Monthly Rate'}
                                </p>
                                <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2 leading-relaxed">
                                  {item.description}
                                </p>
                              </div>
                            </div>

                            <div className="px-4 pb-4 pt-2 border-t border-gray-100 dark:border-white/5 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onSelectListing(item)}
                                className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-xs font-bold text-gray-900 dark:text-white cursor-pointer whitespace-nowrap"
                              >
                                View Details
                              </button>
                              {wa && (
                                <a
                                  href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi! I saw your boarding ad on HUTA Marketplace:\n"${item.title}" (${item.location})\nIs this still available?\n${buildPublicListingUrl(item)}`)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>WhatsApp</span>
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-8 text-center space-y-3">
                      <BedDouble className="w-8 h-8 text-[#FF5A36] mx-auto" />
                      <h4 className="text-base font-bold text-gray-900 dark:text-white">
                        No exact boarding ads match this filter yet
                      </h4>
                      <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
                        Have a spare room near {selectedCampus.label}, or looking for a roommate? Post a free listing or roommate request in 60 seconds.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => onOpenPostAdWithCategory('Boardings & Annexes')}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FF5A36] text-white text-xs font-bold cursor-pointer"
                        >
                          Post Boarding Room
                        </button>
                        <button
                          type="button"
                          onClick={onOpenBuyerRequestBoard}
                          className="min-h-[40px] px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 text-xs font-bold cursor-pointer"
                        >
                          Post Roommate Request
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ===============================================================
                MODULE 2: SKILLED SERVICES & TRADES DIRECTORY
               =============================================================== */}
            {activeSection === 'services' && (
              <div className="space-y-6">
                <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-gray-100 dark:bg-[#1B1E2B]">
                    {TRADE_OPTIONS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTrade(t.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedTrade === t.id
                            ? 'bg-white dark:bg-[#262B3C] text-gray-900 dark:text-white shadow-2xs'
                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-gray-100 dark:border-white/10">
                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-gray-700 dark:text-gray-300">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={onlyVerifiedPros}
                          onChange={(e) => setOnlyVerifiedPros(e.target.checked)}
                          className="rounded accent-[#FF5A36]"
                        />
                        <span>Verified Pros Only</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={onlyEmergency247}
                          onChange={(e) => setOnlyEmergency247(e.target.checked)}
                          className="rounded accent-[#FF5A36]"
                        />
                        <span>24/7 Emergency Call-Out</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">Sort by:</span>
                      <select
                        value={serviceSort}
                        onChange={(e) => setServiceSort(e.target.value as any)}
                        className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none cursor-pointer"
                      >
                        <option value="recommended">Verified First</option>
                        <option value="price_asc">Lowest Call-Out Rate</option>
                        <option value="rated">Highest Rated</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Live Trades Grid + Standard Benchmark Strip */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-8 space-y-4">
                    <h3 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
                      Available Technicians & Specialists ({serviceListings.length})
                    </h3>

                    {serviceListings.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {serviceListings.map((pro) => {
                          const wa = cleanWhatsAppNumber(pro.phone);
                          return (
                            <div
                              key={pro.id}
                              className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-2xl p-4 flex flex-col justify-between space-y-3 hover:border-[#FF5A36]/60 transition-colors"
                            >
                              <div className="space-y-2 cursor-pointer" onClick={() => onSelectListing(pro)}>
                                <div className="flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
                                  <span>{pro.serviceTrade || pro.category}</span>
                                  <span>{pro.district || pro.location}</span>
                                </div>

                                <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white line-clamp-1">
                                  {pro.title}
                                </h4>

                                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                                  {pro.isVerifiedPro && (
                                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                      Verified Pro
                                    </span>
                                  )}
                                  {pro.isEmergency247 && (
                                    <span className="text-rose-600 dark:text-rose-400 font-bold">
                                      · 24/7 Emergency
                                    </span>
                                  )}
                                  {typeof pro.sellerRating === 'number' && pro.sellerRating > 0 && (
                                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                      · <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                                      {pro.sellerRating.toFixed(1)} ({pro.reviewCount || 0})
                                    </span>
                                  )}
                                </div>

                                <p className="text-sm font-black text-[#FF5A36] font-mono tabular-nums">
                                  {pro.price > 0
                                    ? `Rs. ${pro.price.toLocaleString()} ${pro.pricingType === 'hourly' ? '/ hr' : pro.pricingType === 'starting_at' ? 'onwards' : 'inspection'}`
                                    : 'Free Estimate / Quote'}
                                </p>

                                <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                                  {pro.description}
                                </p>
                              </div>

                              <div className="pt-2 border-t border-gray-100 dark:border-white/5 flex items-center gap-2">
                                <a
                                  href={`tel:${pro.phone}`}
                                  className="min-h-[40px] px-3 py-2 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  <span>Call</span>
                                </a>
                                {wa && (
                                  <a
                                    href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi! I found your service on HUTA Marketplace:\n"${pro.title}"\nNeed assistance in ${districtFilter}.\n${buildPublicListingUrl(pro)}`)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onSelectListing(pro)}
                                  className="ml-auto text-xs font-bold text-[#FF5A36] hover:underline cursor-pointer whitespace-nowrap"
                                >
                                  Reviews & Details
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-8 text-center space-y-3">
                        <Wrench className="w-8 h-8 text-[#FF5A36] mx-auto" />
                        <h4 className="text-base font-bold">No matching service providers in this filter</h4>
                        <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                          Are you an electrician, plumber, AC technician, or tutor? List your trade for free and reach customers directly.
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenPostAdWithCategory('Services')}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FF5A36] text-white text-xs font-bold cursor-pointer"
                        >
                          List Your Service
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Sri Lanka Standard Trade Call-out Guide */}
                  <div className="lg:col-span-4 bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 space-y-3">
                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                      Sri Lanka Typical Call-Out Benchmarks
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Compare quotes fairly across islandwide trades before booking.
                    </p>
                    <div className="divide-y divide-gray-100 dark:divide-white/10">
                      {TRADE_OPTIONS.filter((t) => t.id !== 'all').map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTrade(t.id)}
                          className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:text-[#FF5A36] cursor-pointer transition-colors"
                        >
                          <span className="text-xs font-semibold">{t.label}</span>
                          <span className="text-xs font-mono tabular-nums font-bold text-gray-700 dark:text-gray-300 shrink-0">
                            {t.calloutRate}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===============================================================
                MODULE 3: SRI LANKA & FOREIGN JOBS BOARD
               =============================================================== */}
            {activeSection === 'jobs' && (
              <div className="space-y-6">
                <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-[#1B1E2B]">
                      {JOB_SCOPES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setJobScope(s.id)}
                          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            jobScope === s.id
                              ? 'bg-white dark:bg-[#262B3C] text-gray-900 dark:text-white shadow-2xs'
                              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={jobSearch}
                        onChange={(e) => setJobSearch(e.target.value)}
                        placeholder="Search role, driver, React, Dubai..."
                        className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs outline-none focus:border-[#FF5A36]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-100 dark:border-white/10">
                    <div>
                      <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-1">
                        Employment Type
                      </label>
                      <select
                        value={jobTypeFilter}
                        onChange={(e) => setJobTypeFilter(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none"
                      >
                        {['All', 'Full-time', 'Part-time', 'Contract', 'Remote', 'Internship'].map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-1">
                        Industry / Role Sector
                      </label>
                      <select
                        value={jobIndustry}
                        onChange={(e) => setJobIndustry(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none"
                      >
                        {JOB_INDUSTRIES.map((ind) => (
                          <option key={ind} value={ind}>
                            {ind}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* SLBFE Overseas Safety Reminder */}
                <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-500/25 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <div className="flex items-start sm:items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                    <span>
                      For Foreign / Overseas roles, always verify the agency’s SLBFE license number on <strong>slbfe.lk</strong> before paying any visa or medical fees.
                    </span>
                  </div>
                </div>

                {/* Live Jobs List */}
                <div className="space-y-3">
                  <h3 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
                    Open Vacancies ({jobListings.length})
                  </h3>

                  {jobListings.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {jobListings.map((job) => (
                        <div
                          key={job.id}
                          className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-2xl p-5 flex flex-col justify-between space-y-3 hover:border-[#FF5A36]/60 transition-colors"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                              <span>{job.jobType || 'Full-time'}</span>
                              <span aria-hidden="true">·</span>
                              <span>{job.district || job.location}</span>
                              <span aria-hidden="true">·</span>
                              <span>{job.date || 'Active'}</span>
                            </div>

                            <h4
                              onClick={() => onSelectListing(job)}
                              className="text-base font-bold text-gray-900 dark:text-white hover:text-[#FF5A36] cursor-pointer"
                            >
                              {job.title}
                            </h4>

                            <p className="text-sm font-black text-[#FF5A36] font-mono tabular-nums">
                              {job.price > 0
                                ? `Rs. ${job.price.toLocaleString()} / ${job.salaryPeriod || 'Monthly'}`
                                : 'Salary Negotiable'}
                            </p>

                            <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2 leading-relaxed">
                              {job.description}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-gray-100 dark:border-white/5 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setApplyModalJob(job)}
                              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Quick Apply (WhatsApp / CV)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectListing(job)}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              Full Job Details
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-8 text-center space-y-3">
                      <Briefcase className="w-8 h-8 text-[#FF5A36] mx-auto" />
                      <h4 className="text-base font-bold">No vacancies match this filter</h4>
                      <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                        Hiring in Colombo, Kandy, Galle, or an overseas agency? Post your vacancy free with salary & job type.
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenPostAdWithCategory('Jobs')}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FF5A36] text-white text-xs font-bold cursor-pointer"
                      >
                        Post Job Vacancy
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ===============================================================
                MODULE 4: DAILY SRI LANKA RATES TRACKER (FUEL, GOLD, FX, MARKET)
               =============================================================== */}
            {activeSection === 'rates' && (
              <div className="space-y-6">
                {/* Category Filter + Source Info */}
                <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-[#1B1E2B]">
                    {[
                      { id: 'all', label: 'All Rates' },
                      { id: 'fuel', label: 'Fuel & LP Gas' },
                      { id: 'gold', label: '22K / 24K Gold' },
                      { id: 'fx', label: 'Currency FX' },
                      { id: 'produce', label: 'Pettah Market' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRatesSubTab(tab.id as any)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          ratesSubTab === tab.id
                            ? 'bg-white dark:bg-[#262B3C] text-gray-900 dark:text-white shadow-2xs'
                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {ratesData?.fxSourceNote || 'Loading Sri Lanka daily rates...'}
                  </p>
                </div>

                {/* Interactive Calculators Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Trip Fuel Cost Estimator */}
                  <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <Calculator className="w-5 h-5 text-[#FF5A36]" />
                      <h3 className="text-base font-extrabold">Sri Lanka Trip Fuel Cost Calculator</h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-1">
                          Fuel Grade
                        </label>
                        <select
                          value={selectedFuelId}
                          onChange={(e) => setSelectedFuelId(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none"
                        >
                          {(ratesData?.fuelAndGas || [])
                            .filter((f) => f.unit === 'Per Litre')
                            .map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.label.replace('Lanka ', '')} (Rs. {f.priceLkr})
                              </option>
                            ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-1">
                          Distance (km)
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={tripKm}
                          onChange={(e) => setTripKm(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-mono tabular-nums outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-1">
                          Efficiency (km / L)
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={vehicleKmPerL}
                          onChange={(e) => setVehicleKmPerL(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-mono tabular-nums outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-3 border-t border-gray-100 dark:border-white/10">
                      <div>
                        <div className="text-[11px] text-gray-500">Fuel Needed</div>
                        <div className="text-sm sm:text-base font-black font-mono tabular-nums">
                          {fuelCalcResult.litres} L
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-500">One-Way Cost</div>
                        <div className="text-sm sm:text-base font-black font-mono tabular-nums text-[#FF5A36]">
                          Rs. {fuelCalcResult.costOneWay.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-500">Round Trip</div>
                        <div className="text-sm sm:text-base font-black font-mono tabular-nums">
                          Rs. {fuelCalcResult.costRoundTrip.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Gold Weight & Pavan Calculator */}
                  <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <Coins className="w-5 h-5 text-amber-500" />
                      <h3 className="text-base font-extrabold">22K / 24K Gold Pavan & Gram Estimator</h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-1">
                          Purity Standard
                        </label>
                        <div className="flex items-center gap-1 p-1 rounded-xl bg-gray-100 dark:bg-[#1B1E2B]">
                          <button
                            type="button"
                            onClick={() => setGoldKarat('22k')}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                              goldKarat === '22k'
                                ? 'bg-white dark:bg-[#262B3C] text-gray-900 dark:text-white shadow-2xs'
                                : 'text-gray-500'
                            }`}
                          >
                            22K Jewelry (916)
                          </button>
                          <button
                            type="button"
                            onClick={() => setGoldKarat('24k')}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                              goldKarat === '24k'
                                ? 'bg-white dark:bg-[#262B3C] text-gray-900 dark:text-white shadow-2xs'
                                : 'text-gray-500'
                            }`}
                          >
                            24K Bullion
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-1">
                          Weight in Grams (8g = 1 Pavan)
                        </label>
                        <input
                          type="number"
                          min="0.5"
                          step="0.5"
                          value={goldWeightGrams}
                          onChange={(e) => setGoldWeightGrams(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-mono tabular-nums outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-3 border-t border-gray-100 dark:border-white/10">
                      <div>
                        <div className="text-[11px] text-gray-500">Equivalent</div>
                        <div className="text-sm sm:text-base font-black font-mono tabular-nums">
                          {goldCalcResult.pavans} Pavan
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-500">Per Gram Rate</div>
                        <div className="text-sm sm:text-base font-black font-mono tabular-nums">
                          Rs. {goldCalcResult.perGram.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-500">Estimated Value</div>
                        <div className="text-sm sm:text-base font-black font-mono tabular-nums text-amber-600 dark:text-amber-400">
                          Rs. {goldCalcResult.totalLkr.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live / Reference Rate Tables */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {(ratesSubTab === 'all' || ratesSubTab === 'fuel') && (
                    <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <Fuel className="w-4 h-4 text-[#FF5A36]" />
                        <h3 className="text-base font-extrabold">Fuel & LP Gas Rates</h3>
                      </div>
                      <div className="divide-y divide-gray-100 dark:divide-white/10">
                        {(ratesData?.fuelAndGas || []).map((row) => (
                          <div key={row.id} className="py-3 flex items-center justify-between gap-4">
                            <div>
                              <div className="text-sm font-bold text-gray-900 dark:text-white">{row.label}</div>
                              <div className="text-xs text-gray-500">{row.sublabel}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-sm font-black font-mono tabular-nums text-[#FF5A36]">
                                Rs. {row.priceLkr.toLocaleString()}
                              </div>
                              <div className="text-[11px] text-gray-500">{row.unit}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(ratesSubTab === 'all' || ratesSubTab === 'gold') && (
                    <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <Coins className="w-4 h-4 text-amber-500" />
                        <h3 className="text-base font-extrabold">Colombo Sea Street Gold Rates</h3>
                      </div>
                      <div className="divide-y divide-gray-100 dark:divide-white/10">
                        {(ratesData?.goldRates || []).map((row) => (
                          <div key={row.id} className="py-3 flex items-center justify-between gap-4">
                            <div>
                              <div className="text-sm font-bold text-gray-900 dark:text-white">{row.label}</div>
                              <div className="text-xs text-gray-500">{row.sublabel}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-sm font-black font-mono tabular-nums text-amber-600 dark:text-amber-400">
                                Rs. {row.priceLkr.toLocaleString()}
                              </div>
                              <div className="text-[11px] text-gray-500">{row.unit}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(ratesSubTab === 'all' || ratesSubTab === 'fx') && (
                    <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        <h3 className="text-base font-extrabold">Foreign Currency to LKR</h3>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {(ratesData?.currencies || []).map((fx) => (
                          <div
                            key={fx.code}
                            className="p-3 rounded-2xl border border-gray-200/80 dark:border-white/10 bg-gray-50 dark:bg-[#191D2B]"
                          >
                            <div className="text-xs font-bold text-gray-500">{fx.unitLabel}</div>
                            <div className="text-base font-black font-mono tabular-nums text-gray-900 dark:text-white mt-0.5">
                              Rs. {fx.lkrPerUnit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                            <div className="text-[11px] text-gray-500 truncate mt-0.5">{fx.name}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(ratesSubTab === 'all' || ratesSubTab === 'produce') && (
                    <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <ShoppingBasket className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <h3 className="text-base font-extrabold">Pettah & Peliyagoda Daily Staples</h3>
                      </div>
                      <div className="divide-y divide-gray-100 dark:divide-white/10">
                        {(ratesData?.produceRates || []).map((row) => (
                          <div key={row.id} className="py-2.5 flex items-center justify-between gap-4">
                            <div>
                              <div className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">{row.label}</div>
                              <div className="text-[11px] text-gray-500">{row.sublabel}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-sm font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                Rs. {row.priceLkr.toLocaleString()}
                              </span>
                              <span className="text-[11px] text-gray-500 ml-1">{row.unit}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ===============================================================
                MODULE 5: LOST & FOUND + URGENT BLOOD DONOR BOARD
               =============================================================== */}
            {activeSection === 'alerts' && (
              <div className="space-y-6">
                <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-[#1B1E2B]">
                      {[
                        { id: 'all', label: 'All Alerts' },
                        { id: 'blood', label: 'Urgent Blood Donors' },
                        { id: 'lost', label: 'Lost Items & Pets' },
                        { id: 'found', label: 'Found Items' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setAlertFilterType(tab.id as any)}
                          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            alertFilterType === tab.id
                              ? 'bg-white dark:bg-[#262B3C] text-gray-900 dark:text-white shadow-2xs'
                              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={alertBloodFilter}
                        onChange={(e) => setAlertBloodFilter(e.target.value)}
                        aria-label="Filter by blood group"
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none"
                      >
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>
                            {bg === 'All' ? 'All Blood Groups' : `Blood Group: ${bg}`}
                          </option>
                        ))}
                      </select>

                      <select
                        value={alertStatusFilter}
                        onChange={(e) => setAlertStatusFilter(e.target.value as any)}
                        aria-label="Filter by status"
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none"
                      >
                        <option value="active">Active Needed</option>
                        <option value="resolved">Resolved</option>
                        <option value="all">All History</option>
                      </select>
                    </div>
                  </div>
                </div>

                {isLoadingAlerts && alerts.length === 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[1, 2].map((n) => (
                      <div key={n} className="h-48 rounded-2xl bg-gray-100 dark:bg-[#151822] animate-pulse" />
                    ))}
                  </div>
                ) : filteredAlerts.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredAlerts.map((alert) => {
                      const wa = cleanWhatsAppNumber(alert.contactPhone);
                      const isBlood = alert.alertType === 'blood';
                      return (
                        <div
                          key={alert.id}
                          className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-2xl p-5 flex flex-col justify-between space-y-4"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`font-extrabold ${
                                    isBlood
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : alert.alertType === 'lost'
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-emerald-700 dark:text-emerald-400'
                                  }`}
                                >
                                  {isBlood
                                    ? `Blood ${alert.bloodGroup || 'Urgent'}`
                                    : alert.alertType === 'lost'
                                    ? 'Lost Item'
                                    : 'Found Item'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{alert.district}</span>
                                <span aria-hidden="true">·</span>
                                <span>{formatTimeAgo(alert.createdAt)}</span>
                              </div>
                              <span className="font-bold text-gray-700 dark:text-gray-300">
                                {alert.status === 'resolved' ? 'Resolved' : alert.urgency === 'critical' ? 'Critical' : 'Active'}
                              </span>
                            </div>

                            <h4 className="text-base font-extrabold text-gray-900 dark:text-white leading-snug">
                              {alert.title}
                            </h4>

                            <div className="text-xs font-semibold text-gray-700 dark:text-gray-300 space-y-0.5">
                              {isBlood && alert.hospital && (
                                <div>
                                  Hospital: {alert.hospital} · {alert.unitsNeeded || 1} unit{(alert.unitsNeeded || 1) > 1 ? 's' : ''}
                                </div>
                              )}
                              <div>Location: {alert.location}</div>
                              {!isBlood && alert.rewardNote && (
                                <div className="text-[#FF5A36]">Note: {alert.rewardNote}</div>
                              )}
                            </div>

                            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                              {alert.description}
                            </p>

                            {alert.responses && alert.responses.length > 0 && (
                              <div className="pt-2 border-t border-gray-100 dark:border-white/10 space-y-1.5">
                                <div className="text-[11px] font-bold text-gray-500">
                                  Latest Community Responses ({alert.responsesCount})
                                </div>
                                {alert.responses.slice(0, 2).map((r) => (
                                  <div
                                    key={r.id}
                                    className="text-xs text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-white/5 rounded-xl px-3 py-2"
                                  >
                                    <span className="font-bold">{r.responderName}</span> ({r.responderPhone}): {r.message}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="pt-3 border-t border-gray-100 dark:border-white/10 flex flex-wrap items-center gap-2">
                            <a
                              href={`tel:${alert.contactPhone}`}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Call {alert.contactPhone}</span>
                            </a>
                            {wa && (
                              <a
                                href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi ${alert.contactName}, responding to your HUTA.LK alert: "${alert.title}"`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => setRespondingAlert(alert)}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-gray-200 dark:border-white/15 text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              {isBlood ? 'Offer Blood' : 'Send Tip'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleShareAlert(alert)}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              {copiedAlertId === alert.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5" />}
                              <span>Share</span>
                            </button>
                            {(isAdminLoggedIn || !currentUser || currentUser.id === alert.userId) && (
                              <button
                                type="button"
                                onClick={() => handleToggleAlertStatus(alert)}
                                className="ml-auto text-xs font-bold text-gray-500 hover:text-[#FF5A36] cursor-pointer whitespace-nowrap"
                              >
                                {alert.status === 'active' ? 'Mark Resolved' : 'Reopen'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-8 text-center space-y-3">
                    <Droplets className="w-8 h-8 text-[#FF5A36] mx-auto" />
                    <h4 className="text-base font-bold">No alerts match this filter</h4>
                    <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                      Need urgent blood donors at a Sri Lankan hospital or want to post a lost NIC/pet? Publish an alert right now.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowPostAlertModal(true)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FF5A36] text-white text-xs font-bold cursor-pointer"
                    >
                      Post Community Alert
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ===============================================================
                MODULE 6: HOME BAKERS, CATERING & EVENT VENDORS HUB
               =============================================================== */}
            {activeSection === 'catering' && (
              <div className="space-y-6">
                {/* Filter Tabs + Catering Budget Estimator */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7 bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                      Filter Sri Lankan Bakers, Caterers & Event Pros
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-gray-100 dark:bg-[#1B1E2B]">
                      {CATERING_SPECIALTIES.map((spec) => (
                        <button
                          key={spec.id}
                          type="button"
                          onClick={() => setCateringSpecialty(spec.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            cateringSpecialty === spec.id
                              ? 'bg-white dark:bg-[#262B3C] text-gray-900 dark:text-white shadow-2xs'
                              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                          }`}
                        >
                          {spec.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Showing {cateringListings.length} classified event vendors and {foodEStores.length} online Sri Lankan food E-Stores in {districtFilter}.
                    </p>
                  </div>

                  {/* Catering Budget Estimator */}
                  <div className="lg:col-span-5 bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-3">
                    <div className="flex items-center gap-2">
                      <Utensils className="w-4 h-4 text-[#FF5A36]" />
                      <h3 className="text-sm font-extrabold">Event Catering Budget Estimator</h3>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 mb-1">
                          Menu Tier
                        </label>
                        <select
                          value={cateringTier}
                          onChange={(e) => setCateringTier(e.target.value as any)}
                          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none"
                        >
                          <option value="hightea">Home Party / High-Tea</option>
                          <option value="ricecurry">Sri Lankan Rice & Curry Buffet</option>
                          <option value="wedding">Full Wedding Banquet</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 mb-1">
                          Guests ({guestCount})
                        </label>
                        <input
                          type="range"
                          min={20}
                          max={500}
                          step={10}
                          value={guestCount}
                          onChange={(e) => setGuestCount(Number(e.target.value))}
                          className="w-full accent-[#FF5A36] cursor-pointer mt-2"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-white/10">
                      <div>
                        <div className="text-[11px] text-gray-500">Per Plate: Rs. {cateringEstimate.perHead.toLocaleString()}</div>
                        <div className="text-base font-black font-mono tabular-nums text-[#FF5A36]">
                          Est. Total: Rs. {cateringEstimate.total.toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenPostAdWithCategory('Weddings & Events')}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        List Menu
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live E-Store Food Boutiques */}
                {foodEStores.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                      Verified Food, Spice & Gourmet E-Stores ({foodEStores.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {foodEStores.map((store) => (
                        <div
                          key={store.id}
                          onClick={() => onOpenEStore(store)}
                          className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3 cursor-pointer hover:border-[#FF5A36] transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={store.logo || hubBakersCateringImg}
                              alt={store.storeName}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = hubBakersCateringImg;
                              }}
                              className="w-12 h-12 rounded-xl object-cover shrink-0 bg-gray-100"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-gray-900 dark:text-white truncate">
                                {store.storeName}
                              </div>
                              <div className="text-xs text-gray-500 truncate">
                                {store.category} · {store.district}
                              </div>
                              <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                                {store.products?.length || 0} menu items online
                              </div>
                            </div>
                          </div>
                          <span className="text-xs font-bold text-[#FF5A36] shrink-0 whitespace-nowrap">
                            Visit Store
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Event & Catering Listings */}
                <div className="space-y-3">
                  <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                    Event Catering, Cakes & Poruwa Vendors ({cateringListings.length})
                  </h3>

                  {cateringListings.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {cateringListings.map((vendor) => {
                        const wa = cleanWhatsAppNumber(vendor.phone);
                        return (
                          <div
                            key={vendor.id}
                            className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between"
                          >
                            <div className="cursor-pointer" onClick={() => onSelectListing(vendor)}>
                              <div className="aspect-[16/10] bg-gray-100 dark:bg-[#1B1E2B] overflow-hidden">
                                <img
                                  src={vendor.image || hubBakersCateringImg}
                                  alt={vendor.title}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src = hubBakersCateringImg;
                                  }}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="p-4 space-y-2">
                                <div className="text-xs text-gray-500">
                                  {vendor.category} · {vendor.district || vendor.location}
                                </div>
                                <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white line-clamp-1">
                                  {vendor.title}
                                </h4>
                                <p className="text-sm font-black text-[#FF5A36] font-mono tabular-nums">
                                  {vendor.price > 0 ? `Rs. ${vendor.price.toLocaleString()}` : 'Request Custom Quote'}
                                </p>
                                <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
                                  {vendor.description}
                                </p>
                              </div>
                            </div>

                            <div className="px-4 pb-4 pt-2 border-t border-gray-100 dark:border-white/5 flex items-center gap-2">
                              {wa && (
                                <a
                                  href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi! I would like a catering/bakery quote for ~${guestCount} guests for "${vendor.title}" on HUTA Marketplace.\n${buildPublicListingUrl(vendor)}`)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex-1 min-h-[38px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>Get {guestCount}-Guest Quote</span>
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => onSelectListing(vendor)}
                                className="min-h-[38px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 text-xs font-bold cursor-pointer whitespace-nowrap"
                              >
                                Details
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="bg-white dark:bg-[#151822] border border-gray-200/80 dark:border-white/10 rounded-3xl p-8 text-center space-y-3">
                      <CakeSlice className="w-8 h-8 text-[#FF5A36] mx-auto" />
                      <h4 className="text-base font-bold">No catering or cake vendors match this filter yet</h4>
                      <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                        Run a home bakery, kavum/kokis business, halal catering kitchen, or bridal decor team? List it free on HUTA.LK.
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenPostAdWithCategory('Weddings & Events')}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FF5A36] text-white text-xs font-bold cursor-pointer"
                      >
                        Post Catering / Bakery Ad
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* =====================================================================
          MODAL 1: JOB QUICK APPLY (WhatsApp / CV Pitch)
         ===================================================================== */}
      {applyModalJob && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setApplyModalJob(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#151822] border border-gray-200 dark:border-white/10 rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#FF5A36]">Quick Job Application</p>
                <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                  {applyModalJob.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setApplyModalJob(null)}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitJobApplication} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Mobile / WhatsApp Number</label>
                <input
                  type="tel"
                  required
                  value={applicantPhone}
                  onChange={(e) => setApplicantPhone(e.target.value)}
                  placeholder="07X XXX XXXX"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Years of Experience</label>
                <input
                  type="text"
                  value={applicantExp}
                  onChange={(e) => setApplicantExp(e.target.value)}
                  placeholder="e.g. 3 years in hospitality / retail"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Short Pitch or CV Link</label>
                <textarea
                  rows={3}
                  value={applicantNote}
                  onChange={(e) => setApplicantNote(e.target.value)}
                  placeholder="Briefly describe your qualification or paste Google Drive CV link..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send Application via WhatsApp</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: POST BLOOD REQUEST OR LOST / FOUND ALERT
         ===================================================================== */}
      {showPostAlertModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowPostAlertModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#151822] border border-gray-200 dark:border-white/10 rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Post Community Alert</h3>
              <button
                type="button"
                onClick={() => setShowPostAlertModal(false)}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAlert} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-[#1B1E2B]">
                {[
                  { id: 'blood', label: 'Urgent Blood' },
                  { id: 'lost', label: 'Lost Item' },
                  { id: 'found', label: 'Found Item' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewAlertType(opt.id as any)}
                    className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      newAlertType === opt.id
                        ? 'bg-white dark:bg-[#262B3C] text-gray-900 dark:text-white shadow-2xs'
                        : 'text-gray-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Headline</label>
                <input
                  type="text"
                  required
                  value={newAlertTitle}
                  onChange={(e) => setNewAlertTitle(e.target.value)}
                  placeholder={
                    newAlertType === 'blood'
                      ? 'e.g. Urgent O- Negative Blood Needed for Surgery'
                      : 'e.g. Lost Blue Wallet with NIC near Maharagama'
                  }
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">District</label>
                  <select
                    value={newAlertDistrict}
                    onChange={(e) => setNewAlertDistrict(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none"
                  >
                    {SRI_LANKA_DISTRICTS_SEO.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Town / Spot</label>
                  <input
                    type="text"
                    value={newAlertLocation}
                    onChange={(e) => setNewAlertLocation(e.target.value)}
                    placeholder="e.g. Borella / Fort Station"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                  />
                </div>
              </div>

              {newAlertType === 'blood' ? (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Blood Group</label>
                    <select
                      value={newAlertBloodGroup}
                      onChange={(e) => setNewAlertBloodGroup(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none"
                    >
                      {BLOOD_GROUPS.filter((g) => g !== 'All').map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Units</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={newAlertUnits}
                      onChange={(e) => setNewAlertUnits(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Urgency</label>
                    <select
                      value={newAlertUrgency}
                      onChange={(e) => setNewAlertUrgency(e.target.value as any)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none"
                    >
                      <option value="critical">Critical Now</option>
                      <option value="urgent">Urgent (24–48h)</option>
                      <option value="normal">Scheduled</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Item Category</label>
                    <select
                      value={newAlertItemType}
                      onChange={(e) => setNewAlertItemType(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-xs font-bold outline-none"
                    >
                      <option>NIC / Wallet / ID</option>
                      <option>Passport / Documents</option>
                      <option>Pet / Animal</option>
                      <option>Phone / Laptop</option>
                      <option>Keys / Vehicle Plate</option>
                      <option>Bag / Valuables</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Reward / Verification Note</label>
                    <input
                      type="text"
                      value={newAlertReward}
                      onChange={(e) => setNewAlertReward(e.target.value)}
                      placeholder="Optional"
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                    />
                  </div>
                </div>
              )}

              {newAlertType === 'blood' && (
                <div>
                  <label className="block text-xs font-bold mb-1">Hospital / Blood Bank Name</label>
                  <input
                    type="text"
                    value={newAlertHospital}
                    onChange={(e) => setNewAlertHospital(e.target.value)}
                    placeholder="e.g. National Hospital Colombo / Teaching Hospital Karapitiya"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1">Details</label>
                <textarea
                  rows={3}
                  required
                  value={newAlertDesc}
                  onChange={(e) => setNewAlertDesc(e.target.value)}
                  placeholder="Share ward/blood bank hours or clear identifying details..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={newAlertContactName}
                    onChange={(e) => setNewAlertContactName(e.target.value)}
                    placeholder="Your name"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={newAlertPhone}
                    onChange={(e) => setNewAlertPhone(e.target.value)}
                    placeholder="07X XXX XXXX"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmittingAlert}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
              >
                {isSubmittingAlert ? 'Publishing...' : 'Publish Community Alert'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: RESPOND TO COMMUNITY ALERT
         ===================================================================== */}
      {respondingAlert && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setRespondingAlert(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#151822] border border-gray-200 dark:border-white/10 rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#FF5A36]">
                  {respondingAlert.alertType === 'blood' ? 'Offer Blood Donation' : 'Share Helpful Lead'}
                </p>
                <h3 className="text-base font-extrabold">{respondingAlert.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setRespondingAlert(null)}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitResponse} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={respName}
                  onChange={(e) => setRespName(e.target.value)}
                  placeholder="Full name"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={respPhone}
                  onChange={(e) => setRespPhone(e.target.value)}
                  placeholder="07X XXX XXXX"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Message / Availability</label>
                <textarea
                  rows={3}
                  required
                  value={respMsg}
                  onChange={(e) => setRespMsg(e.target.value)}
                  placeholder={
                    respondingAlert.alertType === 'blood'
                      ? 'e.g. O- donor near Colombo, can visit hospital blood bank at 9 AM.'
                      : 'e.g. Spotted near the railway bridge counter...'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#1A1E2B] text-sm outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmittingResp}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FF5A36] hover:bg-[#E04826] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
              >
                {isSubmittingResp ? 'Sending...' : 'Post Response'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
