import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Listing, User } from '../types';
import {
  X,
  Sparkles,
  Image as ImageIcon,
  Loader2,
  UploadCloud,
  Wrench,
  ShieldCheck,
  Plus,
  Trash2,
  Star,
  ChevronLeft,
  ChevronRight,
  Info,
  Images,
  CheckCircle2,
  Check,
  Clock,
  AlertCircle,
  HelpCircle,
  ExternalLink,
  MapPin,
  Tag,
  Phone,
  Layers,
  Eye,
  Share2,
  Film,
  Video,
  Car,
  Home,
  Briefcase,
  Users,
  Truck,
  Camera,
  Wand2,
} from 'lucide-react';
import { api } from '../services/api';
import { drawHutaWatermark, applyWatermarkToImageUrl } from '../utils/watermark';
import carsForRentImg from '../assets/images/cars_for_rent_category_1794683403631.jpg';
import holidayHomesImg from '../assets/images/holiday_homes_category_1794527575851.jpg';
import catAutoPartsImg from '../assets/images/cat_auto_parts_1794777622668.jpg';
import catBoardingsImg from '../assets/images/cat_boardings_1794777622750.jpg';
import catAgricultureImg from '../assets/images/cat_agriculture_1794777623729.jpg';
import catWeddingsImg from '../assets/images/cat_weddings_1794777623764.jpg';
import catEducationImg from '../assets/images/cat_education_1794777624140.jpg';
import catPetsImg from '../assets/images/cat_pets_1794777624936.jpg';
import catAntiqueImg from '../assets/images/cat_antique_3d_1796309393529.jpg';

const MAX_IMAGES = 10;
const MAX_IMAGE_FILE_MB = 15;

const CATEGORY_DEFAULT_IMAGES: Record<string, string> = {
  Vehicles: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=800&q=80',
  'Auto Parts': catAutoPartsImg,
  'Cars for Rent': carsForRentImg,
  Electronics: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
  Property: 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=800&q=80',
  'Boardings & Annexes': catBoardingsImg,
  'Holiday Homes': holidayHomesImg,
  Motorcycles: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
  'Home & Garden': 'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=800&q=80',
  Fashion: 'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?auto=format&fit=crop&w=800&q=80',
  Services: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80',
  Jobs: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=800&q=80',
  'Agriculture & Farming': catAgricultureImg,
  'Weddings & Events': catWeddingsImg,
  'Education & Tuition': catEducationImg,
  'Pets & Animals': catPetsImg,
  Antique: catAntiqueImg,
};

const encodeCanvasWithinBudget = (
  source: ImageBitmap | HTMLImageElement,
  naturalW: number,
  naturalH: number
): string => {
  const steps: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 720, quality: 0.68 },
    { maxDim: 560, quality: 0.56 },
    { maxDim: 440, quality: 0.48 },
  ];

  let best = '';
  for (const step of steps) {
    let targetW = naturalW || 800;
    let targetH = naturalH || 600;
    if (targetW > step.maxDim || targetH > step.maxDim) {
      if (targetW > targetH) {
        targetH = Math.round((targetH * step.maxDim) / targetW);
        targetW = step.maxDim;
      } else {
        targetW = Math.round((targetW * step.maxDim) / targetH);
        targetH = step.maxDim;
      }
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, targetW);
    canvas.height = Math.max(1, targetH);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    // Light, centered professional "huta.lk" watermark baked into image pixels
    drawHutaWatermark(ctx, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', step.quality);
    if (dataUrl && dataUrl.length > 500) {
      best = dataUrl;
      if (dataUrl.length <= 95000) {
        return dataUrl;
      }
    }
  }
  return best;
};

// Robust client-side image compression for instant preview & lightweight Firestore storage
const compressImage = async (file: File, _maxDim = 720): Promise<string> => {
  // 1. Try modern createImageBitmap first (faster and lower memory on mobile)
  try {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file);
      if (bitmap && bitmap.width > 0 && bitmap.height > 0) {
        const compressed = encodeCanvasWithinBudget(bitmap, bitmap.width, bitmap.height);
        bitmap.close();
        if (compressed) {
          return compressed;
        }
      } else if (bitmap) {
        bitmap.close();
      }
    }
  } catch (err) {
    console.warn('createImageBitmap conversion failed, falling back to FileReader:', err);
  }

  // 2. Robust fallback via FileReader and HTMLImageElement
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onerror = () => resolve('');
      reader.onload = (e) => {
        const result = (e.target?.result as string) || '';
        if (!result) return resolve('');
        const img = new Image();
        img.onerror = () => {
          // Only allow small raw images (< 180 KB) if browser canvas cannot decode format
          resolve(result.length <= 180000 ? result : '');
        };
        img.onload = () => {
          try {
            const width = img.naturalWidth || img.width || 800;
            const height = img.naturalHeight || img.height || 600;
            const compressed = encodeCanvasWithinBudget(img, width, height);
            resolve(compressed || (result.length <= 180000 ? result : ''));
          } catch {
            resolve(result.length <= 180000 ? result : '');
          }
        };
        img.src = result;
      };
      reader.readAsDataURL(file);
    } catch {
      resolve('');
    }
  });
};

// Clean, pre-watermark resized JPEG encoder for AI vision analysis
const readCleanImageForAI = async (file: File, maxDim = 1024, quality = 0.78): Promise<string> => {
  const drawScaled = (source: ImageBitmap | HTMLImageElement, naturalW: number, naturalH: number) => {
    let targetW = naturalW || 800;
    let targetH = naturalH || 600;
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
    if (!ctx) return '';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  };

  try {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file);
      if (bitmap && bitmap.width > 0 && bitmap.height > 0) {
        const result = drawScaled(bitmap, bitmap.width, bitmap.height);
        bitmap.close();
        if (result) return result;
      } else if (bitmap) {
        bitmap.close();
      }
    }
  } catch {
    // Fallback below
  }

  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onerror = () => resolve('');
      reader.onload = (e) => {
        const raw = (e.target?.result as string) || '';
        if (!raw) return resolve('');
        const img = new Image();
        img.onerror = () => resolve(raw);
        img.onload = () => {
          try {
            resolve(drawScaled(img, img.naturalWidth || img.width || 800, img.naturalHeight || img.height || 600) || raw);
          } catch {
            resolve(raw);
          }
        };
        img.src = raw;
      };
      reader.readAsDataURL(file);
    } catch {
      resolve('');
    }
  });
};

interface PostAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitAd: (data: Partial<Listing>, isEditId?: string) => Promise<Listing | void>;
  editingListing: Listing | null;
  currentUser: User | null;
  isAdminLoggedIn?: boolean;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  onSelectListing?: (listing: Listing) => void;
  onOpenMyAds?: () => void;
  onSwitchToBuyerRequest?: () => void;
  initialCategory?: string;
  initialDistrict?: string;
}

const CATEGORIES = [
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
];

const RENTAL_DRIVER_OPTIONS = ['Self-Drive', 'With Driver', 'Self-Drive or With Driver'];

const SERVICE_TRADES = [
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
];

const SERVICE_AREAS = [
  'Colombo & Greater Suburbs',
  'All Western Province (Colombo, Gampaha, Kalutara)',
  'Kandy & Central Province',
  'Galle & Southern Coastal District',
  'Islandwide (All 25 Districts)',
  'Local District Only',
];

const SERVICE_MODES = [
  'On-Site / Home & Office Visit',
  'At Service Center / Workshop',
  'Both (Visit or Drop-Off)',
  'Online / Remote',
];

const SERVICE_EXPERIENCE_LEVELS = [
  'Less than 1 Year',
  '1 - 3 Years',
  '3 - 5 Years',
  '5 - 10 Years',
  '10+ Years (Master Pro)',
];

const SERVICE_AVAILABILITY_OPTIONS = [
  'Daily (Mon - Sun)',
  'Weekdays Only (Mon - Fri)',
  'Weekends & Holidays',
  '24/7 Round the Clock',
  'By Appointment',
];

const SERVICE_WARRANTY_OPTIONS = [
  'Service Guarantee Included',
  'Parts & Labor Warranty',
  '30-Day Guarantee',
  '90-Day Warranty',
  'Free Initial Inspection',
  'No Separate Warranty',
];

const SERVICE_FEATURES_LIST = [
  'Home Visit Available',
  'Licensed / Certified',
  'Free Quotation',
  'Same-Day Service',
  'Tools & Equipment Included',
  'Weekend Available',
  'Sinhala / Tamil / English',
  'Invoice / Receipt Provided',
];

const DISTRICTS = [
  'Colombo',
  'Gampaha',
  'Kalutara',
  'Kandy',
  'Matale',
  'Nuwara Eliya',
  'Galle',
  'Matara',
  'Hambantota',
  'Jaffna',
  'Kilinochchi',
  'Mannar',
  'Vavuniya',
  'Mullaitivu',
  'Batticaloa',
  'Ampara',
  'Trincomalee',
  'Kurunegala',
  'Puttalam',
  'Anuradhapura',
  'Polonnaruwa',
  'Badulla',
  'Monaragala',
  'Ratnapura',
  'Kegalle',
];

const POPULAR_VEHICLE_BRANDS = [
  'Toyota',
  'Honda',
  'Nissan',
  'Suzuki',
  'Mitsubishi',
  'Perodua',
  'Micro',
  'Bajaj',
  'Yamaha',
  'TVS',
  'Isuzu',
  'Hyundai',
  'Kia',
  'Mercedes-Benz',
  'BMW',
  'Tata',
  'Mahindra',
  'Mazda',
  'Land Rover',
  'Other Brand',
];

const VEHICLE_MODELS_BY_BRAND: Record<string, string[]> = {
  Toyota: [
    'Axio',
    'Prius',
    'Aqua',
    'Premio',
    'Allion',
    'Vitz',
    'Yaris',
    'Corolla',
    'Raize',
    'C-HR',
    'Land Cruiser',
    'Prado',
    'Hilux',
    'HiAce / KDH',
    'Rush',
    'Fortuner',
    'Roomy / Tank',
    'Passo / Pixis',
    'Camry',
    'Crown',
  ],
  Honda: [
    'Vezel',
    'Civic',
    'Fit',
    'Grace',
    'Insight',
    'CR-V',
    'HR-V',
    'N-Box / N-WGN',
    'Dio',
    'PCX',
    'CB Hornet',
    'CBR',
    'XR',
    'CD 125',
  ],
  Nissan: [
    'Leaf',
    'X-Trail',
    'Dayz',
    'March',
    'Sunny',
    'Note',
    'Juke',
    'Navara',
    'Caravan',
    'Clipper',
    'Tiida',
    'Patrol',
  ],
  Suzuki: [
    'Alto',
    'Wagon R',
    'Spacia',
    'Swift',
    'Every',
    'Hustler',
    'Baleno',
    'Celerio',
    'Jimny',
    'Vitara',
    'Carry',
    'Gixxer',
    'GN 125',
    'Burgman',
  ],
  Mitsubishi: [
    'Lancer',
    'Outlander',
    'Montero',
    'Pajero',
    'L200',
    'Eclipse Cross',
    'Mirage',
    'Delica',
    'Xpander',
    'Canter',
  ],
  Perodua: ['Axia', 'Bezza', 'Myvi', 'Aruz', 'Alza', 'Viva Elite'],
  Micro: ['Panda', 'Panda Cross', 'Kyron', 'Rexton', 'Tivoli', 'Actyon', 'BAIC X25'],
  Bajaj: [
    'RE Three-Wheeler',
    'Pulsar 150',
    'Pulsar NS160 / NS200',
    'Discover 125',
    'CT 100',
    'Platina',
    'Dominar',
    'Avenger',
    'Qute',
  ],
  Yamaha: ['FZ-S / FZ V3', 'MT-15', 'R15', 'Ray ZR', 'Fascino', 'NMAX', 'XTZ', 'TW 200'],
  TVS: ['NTorq 125', 'Apache RTR', 'Scooty Pep+', 'Jupiter', 'Metro', 'iQube', 'King Three-Wheeler'],
  Isuzu: ['ELF / NPR Truck', 'D-Max', 'MU-X', 'Journey Bus', 'NKR'],
  Hyundai: ['Grand i10', 'i20', 'Tucson', 'Santa Fe', 'Kona', 'Elantra', 'Accent', 'Ioniq'],
  Kia: ['Picanto', 'Sportage', 'Sorento', 'Rio', 'Stonic', 'Seltos', 'Niro', 'Cerato'],
  'Mercedes-Benz': ['C-Class', 'E-Class', 'A-Class', 'CLA', 'GLA', 'GLC', 'GLE', 'S-Class', 'Vito'],
  BMW: ['3 Series', '5 Series', '7 Series', 'X1', 'X3', 'X5', 'i3', 'i8', 'iX1'],
  Tata: ['Nano', 'Indica', 'Nexon', 'Tiago', 'Xenon', 'Ace', 'Ultra'],
  Mahindra: ['KUV100', 'XUV300', 'Scorpio', 'Bolero', 'Thar', 'Alfa'],
  Mazda: ['Mazda2 (Demio)', 'Mazda3 (Axela)', 'Mazda6 (Atenza)', 'CX-3', 'CX-5', 'BT-50', 'Flair', 'Bongo'],
  'Land Rover': ['Defender', 'Discovery', 'Discovery Sport', 'Range Rover', 'Range Rover Evoque', 'Range Rover Sport', 'Freelander'],
};

const GENERAL_POPULAR_MODELS = [
  'Alto',
  'Wagon R',
  'Aqua',
  'Axio',
  'Prius',
  'Premio',
  'Vitz',
  'Vezel',
  'Fit',
  'Swift',
  'Every',
  'Dio',
  'Pulsar 150',
  'RE Three-Wheeler',
  'Land Cruiser',
  'Prado',
  'Hilux',
  'HiAce / KDH',
  'Morris Minor',
  'Volkswagen Beetle',
];

const VEHICLE_YEARS = [
  ...Array.from({ length: 2027 - 1950 + 1 }, (_, idx) => String(2027 - idx)),
  'Before 1950',
];

const FUEL_TYPES = ['Petrol', 'Diesel', 'Hybrid', 'Electric'];
const TRANSMISSIONS = ['Automatic', 'Manual', 'Tiptronic'];
const VEHICLE_BODY_TYPES = [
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
];
const VEHICLE_CONDITIONS = ['Any', 'Antique', 'Brand New', 'Registered', 'Unregistered'];

const PROPERTY_TYPES = [
  'House for Sale',
  'House for Rent',
  'Land / Perches',
  'Apartment for Sale',
  'Apartment for Rent',
  'Commercial Property',
  'Room / Annex for Rent',
  'Villa / Holiday Home',
];
const HOLIDAY_STAY_TYPES = [
  'Villa / Holiday Home',
  'Luxury Beach Villa',
  'Tea Country Bungalow',
  'Eco Cabana / Chalet',
  'Boutique Homestay',
  'Resort Suite',
];
const GUEST_CAPACITY_OPTIONS = ['2', '4', '6', '8', '10', '12+'];
const HOLIDAY_AMENITIES = [
  'Pool',
  'AC',
  'Wi-Fi',
  'Beachfront',
  'Breakfast',
  'Private Chef',
  'Mountain View',
  'Parking',
  'BBQ',
];
const BEDROOM_OPTIONS = ['1', '2', '3', '4', '5+'];
const BATHROOM_OPTIONS = ['1', '2', '3', '4+'];

const ELECTRONICS_SUBCATEGORIES = [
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
];

const WOMENS_SUBCATEGORIES = [
  'Sarees & Lehengas',
  'Designer Frocks & Dresses',
  'Office Wear & Blouses',
  'Handbags & Purses',
  'Shoes & Footwear',
  'Jewelry & Accessories',
  'Other Women’s Fashion',
];
const MENS_SUBCATEGORIES = [
  'Formal Suits & Trousers',
  'Casual Shirts & Polos',
  'Denim & T-Shirts',
  'Traditional Wear (Sarong & Kurta)',
  'Watches, Belts & Wallets',
  'Men’s Footwear',
  'Other Men’s Fashion',
];
const BEAUTY_SUBCATEGORIES = [
  'Skincare & Serums',
  'Bridal & Salon Makeup',
  'Perfumes & Fragrances',
  'Hair Care & Styling',
  'Cosmetics & Lipstick',
  'Grooming & Shaving',
  'Other Beauty & Care',
];
const ITEM_CONDITIONS = ['Brand New', 'Used - Like New', 'Used - Good', 'Used - Fair', 'Refurbished'];
const STORAGE_CAPACITIES = ['32GB', '64GB', '128GB', '256GB', '512GB', '1TB', '2TB', 'N/A'];

const JOB_TYPES = [
  'Full-time',
  'Part-time',
  'Contract / Freelance',
  'Remote / Work From Home',
  'Internship',
];
const SALARY_PERIODS = ['Monthly', 'Weekly', 'Hourly', 'Project / Negotiable'];

export const PostAdModal: React.FC<PostAdModalProps> = ({
  isOpen,
  onClose,
  onSubmitAd,
  editingListing,
  currentUser,
  isAdminLoggedIn,
  onToast,
  onSelectListing,
  onOpenMyAds,
  onSwitchToBuyerRequest,
  initialCategory,
  initialDistrict,
}) => {
  const formRef = useRef<HTMLFormElement>(null);

  // Form Fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Electronics');
  const [location, setLocation] = useState('Colombo');
  const [price, setPrice] = useState('');
  const [isNegotiable, setIsNegotiable] = useState(false);
  const [isFreeOrContact, setIsFreeOrContact] = useState(false);
  const [phone, setPhone] = useState('');
  const [description, setDescription] = useState('');

  // Multiple Images State
  const [images, setImages] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');

  // Specialized Service & Holiday Stay Fields
  const [serviceTrade, setServiceTrade] = useState('AC Repair & Servicing');
  const [pricingType, setPricingType] = useState<'fixed' | 'starting_at' | 'hourly' | 'quote' | 'per_night' | 'per_weekend' | 'daily' | 'monthly'>('starting_at');
  const [serviceArea, setServiceArea] = useState('Colombo & Greater Suburbs');
  const [serviceMode, setServiceMode] = useState('On-Site / Home & Office Visit');
  const [serviceExperience, setServiceExperience] = useState('3 - 5 Years');
  const [serviceAvailability, setServiceAvailability] = useState('Daily (Mon - Sun)');
  const [serviceWarranty, setServiceWarranty] = useState('Service Guarantee Included');
  const [serviceFeatures, setServiceFeatures] = useState<string[]>(['Home Visit Available', 'Free Quotation']);
  const [isEmergency247, setIsEmergency247] = useState(false);

  // Custom Category Fields State
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [isCustomVehicleModel, setIsCustomVehicleModel] = useState(false);
  const [vehicleListingType, setVehicleListingType] = useState<'For Sale' | 'For Hire'>('For Sale');
  const [vehicleType, setVehicleType] = useState('Car');
  const [vehicleYear, setVehicleYear] = useState('');
  const [vehicleMileage, setVehicleMileage] = useState('');
  const [fuelType, setFuelType] = useState('Petrol');
  const [transmission, setTransmission] = useState('Automatic');
  const [rentalDriverOption, setRentalDriverOption] = useState('Self-Drive or With Driver');

  const [propertyType, setPropertyType] = useState('House for Sale');
  const [propertySize, setPropertySize] = useState('');
  const [bedrooms, setBedrooms] = useState('3');
  const [bathrooms, setBathrooms] = useState('2');
  const [maxGuests, setMaxGuests] = useState('4');
  const [amenities, setAmenities] = useState<string[]>(['AC', 'Wi-Fi']);

  const [electronicsSubcategory, setElectronicsSubcategory] = useState('Mobile Phones & Smartphones');
  const [womensSubcategory, setWomensSubcategory] = useState('Sarees & Lehengas');
  const [mensSubcategory, setMensSubcategory] = useState('Formal Suits & Trousers');
  const [beautySubcategory, setBeautySubcategory] = useState('Skincare & Serums');
  const [fashionSectionTab, setFashionSectionTab] = useState<'womens' | 'mens' | 'beauty'>('womens');
  const [itemCondition, setItemCondition] = useState('Brand New');
  const [storageCapacity, setStorageCapacity] = useState('128GB');
  const [specificArea, setSpecificArea] = useState('');

  const [jobType, setJobType] = useState('Full-time');
  const [salaryPeriod, setSalaryPeriod] = useState('Monthly');

  // Submission & Validation States
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingStep, setSubmittingStep] = useState('');
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);

  // Snap-to-Post AI State
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [aiSnapError, setAiSnapError] = useState('');
  const [aiSnapSummary, setAiSnapSummary] = useState<{
    fields: string[];
    priceLowLKR?: number;
    priceHighLKR?: number;
    highlights?: string[];
  } | null>(null);

  const [submittedResult, setSubmittedResult] = useState<{
    id: string;
    title: string;
    phone: string;
    price: number;
    listing?: Listing;
  } | null>(null);

  // Initialize or reset form on open/edit
  useEffect(() => {
    setSubmittedResult(null);
    setErrors({});

    if (editingListing) {
      setTitle(editingListing.title || '');
      setCategory(editingListing.category || 'Electronics');
      const rawLoc = editingListing.location || editingListing.district || 'Colombo';
      if (rawLoc.includes(',')) {
        const parts = rawLoc.split(',').map((s) => s.trim());
        setSpecificArea(parts[0]);
        setLocation(DISTRICTS.includes(parts[1]) ? parts[1] : (DISTRICTS.includes(parts[0]) ? parts[0] : 'Colombo'));
      } else {
        setSpecificArea('');
        setLocation(DISTRICTS.includes(rawLoc) ? rawLoc : 'Colombo');
      }
      setPrice(editingListing.price ? editingListing.price.toLocaleString('en-US') : '0');
      setIsNegotiable(Boolean(editingListing.price === 0 || editingListing.pricingType === 'quote'));
      setIsFreeOrContact(editingListing.price === 0);
      setPhone(editingListing.phone || '');
      setDescription(editingListing.description || '');

      // Load multiple images
      const initialImgs: string[] = [];
      if (Array.isArray(editingListing.images) && editingListing.images.length > 0) {
        initialImgs.push(...editingListing.images.filter(Boolean));
      } else if (editingListing.image) {
        initialImgs.push(editingListing.image);
      }
      setImages(initialImgs);
      setUrlInput('');
      setVideoUrl(editingListing.videoUrl || '');

      setServiceTrade(editingListing.serviceTrade || 'AC Repair & Servicing');
      setPricingType(
        editingListing.pricingType ||
          (editingListing.category === 'Services'
            ? 'starting_at'
            : editingListing.category === 'Holiday Homes'
            ? 'per_night'
            : editingListing.category === 'Cars for Rent'
            ? 'daily'
            : 'fixed')
      );
      setServiceArea(editingListing.serviceArea || 'Colombo & Greater Suburbs');
      setServiceMode(editingListing.serviceMode || 'On-Site / Home & Office Visit');
      setServiceExperience(editingListing.serviceExperience || '3 - 5 Years');
      setServiceAvailability(editingListing.serviceAvailability || 'Daily (Mon - Sun)');
      setServiceWarranty(editingListing.serviceWarranty || 'Service Guarantee Included');
      setServiceFeatures(
        Array.isArray(editingListing.serviceFeatures)
          ? editingListing.serviceFeatures
          : ['Home Visit Available', 'Free Quotation']
      );
      setIsEmergency247(Boolean(editingListing.isEmergency247));

      // Custom Category Fields initialization
      const initBrand = editingListing.brand || '';
      const initModel = editingListing.model || '';
      const brandModelList = initBrand && VEHICLE_MODELS_BY_BRAND[initBrand]
        ? VEHICLE_MODELS_BY_BRAND[initBrand]
        : GENERAL_POPULAR_MODELS;
      setBrand(initBrand);
      setModel(initModel);
      setIsCustomVehicleModel(Boolean(initModel && !brandModelList.includes(initModel)));
      setVehicleListingType(
        (editingListing.vehicleListingType as 'For Sale' | 'For Hire') ||
          (editingListing.category === 'Cars for Rent' ? 'For Hire' : 'For Sale')
      );
      setVehicleType(editingListing.vehicleType || (editingListing.category === 'Motorcycles' ? 'Motorcycle' : 'Car'));
      setVehicleYear(editingListing.vehicleYear ? String(editingListing.vehicleYear) : '');
      setVehicleMileage(editingListing.vehicleMileage ? String(editingListing.vehicleMileage) : '');
      setFuelType((editingListing.fuelType as any) || 'Petrol');
      setTransmission((editingListing.transmission as any) || 'Automatic');
      setRentalDriverOption(editingListing.rentalDriverOption || 'Self-Drive or With Driver');

      setPropertyType((editingListing.propertyType as any) || 'House for Sale');
      setPropertySize(editingListing.propertySize || '');
      setBedrooms(editingListing.bedrooms ? String(editingListing.bedrooms) : '3');
      setBathrooms(editingListing.bathrooms ? String(editingListing.bathrooms) : '2');
      setMaxGuests(editingListing.maxGuests ? String(editingListing.maxGuests) : '4');
      setAmenities(Array.isArray(editingListing.amenities) ? editingListing.amenities : ['AC', 'Wi-Fi']);

      setElectronicsSubcategory(editingListing.electronicsSubcategory || 'Mobile Phones & Smartphones');
      const isEditingVehicle =
        editingListing.category === 'Vehicles' ||
        editingListing.category === 'Motorcycles' ||
        editingListing.category === 'Cars for Rent';
      setItemCondition(editingListing.itemCondition || (isEditingVehicle ? 'Any' : 'Brand New'));
      setStorageCapacity(editingListing.storageCapacity || '128GB');

      setJobType((editingListing.jobType as any) || 'Full-time');
      setSalaryPeriod(editingListing.salaryPeriod || 'Monthly');
    } else {
      // New Ad Defaults
      const defaultCategory = initialCategory && CATEGORIES.includes(initialCategory) ? initialCategory : 'Electronics';
      const isDefaultVehicle =
        defaultCategory === 'Vehicles' ||
        defaultCategory === 'Motorcycles' ||
        defaultCategory === 'Cars for Rent';
      setTitle('');
      setCategory(defaultCategory);
      setSpecificArea('');
      setLocation(initialDistrict && DISTRICTS.includes(initialDistrict) ? initialDistrict : 'Colombo');
      setPrice('');
      setIsNegotiable(false);
      setIsFreeOrContact(false);
      setPhone(currentUser?.phone || (isAdminLoggedIn ? '077 752 0765' : ''));
      setDescription('');
      setImages([]);
      setUrlInput('');
      setVideoUrl('');
      setServiceTrade('AC Repair & Servicing');
      setPricingType(
        initialCategory === 'Holiday Homes'
          ? 'per_night'
          : initialCategory === 'Cars for Rent'
          ? 'daily'
          : initialCategory === 'Boardings & Annexes'
          ? 'monthly'
          : 'starting_at'
      );
      setServiceArea('Colombo & Greater Suburbs');
      setServiceMode('On-Site / Home & Office Visit');
      setServiceExperience('3 - 5 Years');
      setServiceAvailability('Daily (Mon - Sun)');
      setServiceWarranty('Service Guarantee Included');
      setServiceFeatures(['Home Visit Available', 'Free Quotation']);
      setIsEmergency247(false);

      // Custom Category Fields reset
      setBrand('');
      setModel('');
      setIsCustomVehicleModel(false);
      setVehicleListingType(initialCategory === 'Cars for Rent' ? 'For Hire' : 'For Sale');
      setVehicleType(initialCategory === 'Motorcycles' ? 'Motorcycle' : 'Car');
      setVehicleYear('');
      setVehicleMileage('');
      setFuelType('Petrol');
      setTransmission('Automatic');
      setRentalDriverOption('Self-Drive or With Driver');

      setPropertyType(initialCategory === 'Holiday Homes' ? 'Villa / Holiday Home' : 'House for Sale');
      setPropertySize('');
      setBedrooms('3');
      setBathrooms('2');
      setMaxGuests('4');
      setAmenities(['AC', 'Wi-Fi']);

      setElectronicsSubcategory('Mobile Phones & Smartphones');
      setItemCondition(isDefaultVehicle ? 'Any' : 'Brand New');
      setStorageCapacity('128GB');

      setJobType('Full-time');
      setSalaryPeriod('Monthly');
      setIsAnalyzingImage(false);
      setAiSnapError('');
      setAiSnapSummary(null);
    }
  }, [editingListing, isOpen, initialCategory, initialDistrict, currentUser]);

  if (!isOpen) return null;

  // Format price helper text
  const getPricePreview = () => {
    if (category === 'Services' && pricingType === 'quote') {
      return 'Free Estimate on Request';
    }
    if (isFreeOrContact) {
      return 'Free / Contact for Price';
    }
    const cleanNum = parseFloat(price.replace(/[^0-9.]/g, ''));
    if (isNaN(cleanNum) || cleanNum <= 0) {
      return isNegotiable ? 'Negotiable (Open to reasonable offers)' : '';
    }
    let formatted = '';
    if (cleanNum >= 10000000) {
      formatted = `${(cleanNum / 10000000).toFixed(2).replace(/\.00$/, '')} Crore (Rs ${cleanNum.toLocaleString('en-US')})`;
    } else if (cleanNum >= 100000) {
      formatted = `${(cleanNum / 100000).toFixed(1).replace(/\.0$/, '')} Lakhs (Rs ${cleanNum.toLocaleString('en-US')})`;
    } else {
      formatted = `Rs ${cleanNum.toLocaleString('en-US')}`;
    }
    if (category === 'Holiday Homes' && pricingType === 'per_night') {
      formatted = `${formatted} / night`;
    } else if (category === 'Holiday Homes' && pricingType === 'per_weekend') {
      formatted = `${formatted} / wknd`;
    } else if ((category === 'Cars for Rent' || vehicleListingType === 'For Hire') && pricingType === 'daily') {
      formatted = `${formatted} / day`;
    } else if ((category === 'Cars for Rent' || category === 'Boardings & Annexes' || vehicleListingType === 'For Hire') && pricingType === 'monthly') {
      formatted = `${formatted} / month`;
    }
    return isNegotiable ? `${formatted} • Negotiable` : formatted;
  };

  // Snap-to-Post AI: Apply structured Gemini result to form fields safely
  const applyAiAnalysisResult = (result: {
    title?: string;
    category?: string;
    brand?: string;
    model?: string;
    condition?: string;
    serviceTrade?: string;
    electronicsSubcategory?: string;
    vehicleType?: string;
    vehicleListingType?: string;
    fuelType?: string;
    transmission?: string;
    propertyType?: string;
    jobType?: string;
    womensSubcategory?: string;
    mensSubcategory?: string;
    beautySubcategory?: string;
    estimatedPriceLKR?: number;
    priceLowLKR?: number;
    priceHighLKR?: number;
    description?: string;
    highlights?: string[];
  }) => {
    const filled: string[] = [];

    if (result.title && result.title.trim()) {
      setTitle(result.title.trim());
      setErrors((prev) => ({ ...prev, title: '' }));
      filled.push('Title');
    }

    const activeCategory =
      result.category && CATEGORIES.includes(result.category)
        ? result.category
        : category;

    if (result.category && CATEGORIES.includes(result.category)) {
      setCategory(result.category);
      filled.push('Category');
    }

    const isVeh =
      activeCategory === 'Vehicles' ||
      activeCategory === 'Motorcycles' ||
      activeCategory === 'Cars for Rent';
    const isProp =
      activeCategory === 'Property' ||
      activeCategory === 'Boardings & Annexes' ||
      activeCategory === 'Holiday Homes';

    if (result.condition) {
      if (isVeh && result.condition !== 'Any' && VEHICLE_CONDITIONS.includes(result.condition)) {
        setItemCondition(result.condition);
        filled.push('Condition');
      } else if (!isVeh && ITEM_CONDITIONS.includes(result.condition)) {
        setItemCondition(result.condition);
        filled.push('Condition');
      }
    }

    if (activeCategory === 'Services') {
      if (result.serviceTrade && SERVICE_TRADES.includes(result.serviceTrade)) {
        setServiceTrade(result.serviceTrade);
        filled.push('Service Trade');
      }
      setPricingType('starting_at');
    } else if (activeCategory === 'Electronics') {
      if (result.electronicsSubcategory && ELECTRONICS_SUBCATEGORIES.includes(result.electronicsSubcategory)) {
        setElectronicsSubcategory(result.electronicsSubcategory);
        filled.push('Subcategory');
      }
    } else if (activeCategory === 'Fashion') {
      if (result.womensSubcategory && WOMENS_SUBCATEGORIES.includes(result.womensSubcategory)) {
        setFashionSectionTab('womens');
        setWomensSubcategory(result.womensSubcategory);
        filled.push("Women's Subcategory");
      } else if (result.mensSubcategory && MENS_SUBCATEGORIES.includes(result.mensSubcategory)) {
        setFashionSectionTab('mens');
        setMensSubcategory(result.mensSubcategory);
        filled.push("Men's Subcategory");
      } else if (result.beautySubcategory && BEAUTY_SUBCATEGORIES.includes(result.beautySubcategory)) {
        setFashionSectionTab('beauty');
        setBeautySubcategory(result.beautySubcategory);
        filled.push('Beauty Subcategory');
      }
    } else if (isVeh) {
      if (result.vehicleType && VEHICLE_BODY_TYPES.includes(result.vehicleType)) {
        setVehicleType(result.vehicleType);
        filled.push('Vehicle Type');
      } else if (activeCategory === 'Motorcycles') {
        setVehicleType('Motorcycle');
        filled.push('Vehicle Type');
      }

      if (activeCategory === 'Cars for Rent') {
        setVehicleListingType('For Hire');
        setPricingType('daily');
      } else if (result.vehicleListingType === 'For Hire' || result.vehicleListingType === 'For Sale') {
        setVehicleListingType(result.vehicleListingType);
        setPricingType(result.vehicleListingType === 'For Hire' ? 'daily' : 'fixed');
      }

      if (result.fuelType && FUEL_TYPES.includes(result.fuelType)) {
        setFuelType(result.fuelType);
        filled.push('Fuel');
      }
      if (result.transmission && TRANSMISSIONS.includes(result.transmission)) {
        setTransmission(result.transmission);
        filled.push('Transmission');
      }
    } else if (isProp) {
      if (result.propertyType && PROPERTY_TYPES.includes(result.propertyType)) {
        setPropertyType(result.propertyType);
        filled.push('Property Type');
      }
      if (activeCategory === 'Holiday Homes') {
        setPricingType('per_night');
      } else if (activeCategory === 'Boardings & Annexes') {
        setPricingType('monthly');
      } else {
        setPricingType('fixed');
      }
    } else if (activeCategory === 'Jobs') {
      if (result.jobType && JOB_TYPES.includes(result.jobType)) {
        setJobType(result.jobType);
        filled.push('Job Type');
      }
    }

    if (result.brand && result.brand.trim()) {
      setBrand(result.brand.trim());
      filled.push('Brand');
    }
    if (result.model && result.model.trim()) {
      setModel(result.model.trim());
      filled.push('Model');
    }

    if (
      typeof result.estimatedPriceLKR === 'number' &&
      result.estimatedPriceLKR > 0 &&
      !price.trim()
    ) {
      setIsFreeOrContact(false);
      setPrice(Math.round(result.estimatedPriceLKR).toLocaleString('en-US'));
      setErrors((prev) => ({ ...prev, price: '' }));
      filled.push('Price');
    }

    if (result.description && result.description.trim()) {
      setDescription(result.description.trim());
      setErrors((prev) => ({ ...prev, description: '' }));
      filled.push('Description');
    }

    setAiSnapSummary({
      fields: filled,
      priceLowLKR: typeof result.priceLowLKR === 'number' && result.priceLowLKR > 0 ? result.priceLowLKR : undefined,
      priceHighLKR: typeof result.priceHighLKR === 'number' && result.priceHighLKR > 0 ? result.priceHighLKR : undefined,
      highlights: Array.isArray(result.highlights) ? result.highlights.filter(Boolean).slice(0, 5) : undefined,
    });

    if (filled.length > 0) {
      onToast(`AI filled ${filled.join(', ')}. Review details before posting.`, 'success');
    } else {
      onToast('AI analyzed the photo. Please check the fields below.', 'info');
    }
  };

  const handleSnapToPostFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setAiSnapError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > MAX_IMAGE_FILE_MB * 1024 * 1024) {
      setAiSnapError(`Image is too large. Please choose a photo under ${MAX_IMAGE_FILE_MB} MB.`);
      return;
    }

    setIsAnalyzingImage(true);
    setAiSnapError('');
    setAiSnapSummary(null);

    try {
      // Send a clean pre-watermark photo to Gemini for best recognition accuracy
      const cleanDataUrl = await readCleanImageForAI(file);
      if (!cleanDataUrl || !cleanDataUrl.startsWith('data:image/')) {
        throw new Error('Could not read the selected image.');
      }

      // Also watermark & compress the photo for the listing gallery
      const compressedPromise = compressImage(file);
      const analysis = await api.analyzeAdImage(cleanDataUrl);
      const compressedBase64 = await compressedPromise;

      if (compressedBase64) {
        setImages((prev) => [compressedBase64, ...prev.filter((u) => u !== compressedBase64)].slice(0, MAX_IMAGES));
        api.uploadImage(compressedBase64, `snap-${Date.now()}.jpg`).catch(() => {});
        if (errors.images) {
          setErrors((prev) => ({ ...prev, images: '' }));
        }
      }

      applyAiAnalysisResult(analysis);
    } catch (err: any) {
      const msg = err?.message || 'Could not analyze the photo right now. Please try again.';
      setAiSnapError(msg);
      onToast(msg, 'error');
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  const handleAnalyzeExistingCover = async () => {
    const cover = images[0];
    if (!cover || !cover.startsWith('data:image/')) {
      setAiSnapError('Upload a photo from your device first to auto-fill with AI.');
      return;
    }
    setIsAnalyzingImage(true);
    setAiSnapError('');
    setAiSnapSummary(null);
    try {
      const analysis = await api.analyzeAdImage(cover);
      applyAiAnalysisResult(analysis);
    } catch (err: any) {
      const msg = err?.message || 'Could not analyze photo #1 right now. Please try again.';
      setAiSnapError(msg);
      onToast(msg, 'error');
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  // Multiple File Upload Handler with instant server-backed static URL storage
  const handleMultipleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = MAX_IMAGES - images.length;
    if (remainingSlots <= 0) {
      onToast(`Maximum of ${MAX_IMAGES} photos allowed per advertisement.`, 'info');
      return;
    }

    const selectedFiles = Array.from(files) as File[];
    const wasTruncated = selectedFiles.length > remainingSlots;
    const filesToProcess = selectedFiles.slice(0, remainingSlots);
    setIsUploadingImages(true);
    setUploadStatusText(`Preparing ${filesToProcess.length} photo${filesToProcess.length > 1 ? 's' : ''}...`);

    try {
      const newUrls: string[] = [];

      for (let i = 0; i < filesToProcess.length; i++) {
        const file = filesToProcess[i];
        if (file.size > MAX_IMAGE_FILE_MB * 1024 * 1024) {
          onToast(`Skipped "${file.name}" (File exceeds ${MAX_IMAGE_FILE_MB}MB size limit)`, 'error');
          continue;
        }

        setUploadStatusText(`Compressing photo ${i + 1} of ${filesToProcess.length}...`);
        const compressedBase64 = await compressImage(file);
        if (!compressedBase64) {
          onToast(`Could not process "${file.name}". Try JPG or PNG format.`, 'error');
          continue;
        }

        // Keep compressed base64 directly on listing so it is 100% durable across server instances & Firestore
        const finalUrl = compressedBase64;
        api.uploadImage(compressedBase64, `photo-${Date.now()}-${i}.jpg`).catch(() => {});

        newUrls.push(finalUrl);
      }

      if (newUrls.length > 0) {
        setImages((prev) => [...prev, ...newUrls].slice(0, MAX_IMAGES));
        if (wasTruncated) {
          onToast(`Added ${newUrls.length} photo${newUrls.length > 1 ? 's' : ''} (maximum ${MAX_IMAGES} photos per ad).`, 'info');
        } else {
          onToast(`Added ${newUrls.length} photo${newUrls.length > 1 ? 's' : ''} successfully!`, 'success');
        }
        // Clear any image validation error
        if (errors.images) {
          setErrors((prev) => ({ ...prev, images: '' }));
        }
      }
    } catch (err: unknown) {
      console.error('Image compression error:', err);
      onToast('Could not process some photos. Please try different images.', 'error');
    } finally {
      setIsUploadingImages(false);
      setUploadStatusText('');
      e.target.value = '';
    }
  };

  const handleAddUrl = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;

    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.startsWith('data:')) {
      onToast('Please enter a valid image web link (http:// or https://)', 'error');
      return;
    }

    if (images.length >= MAX_IMAGES) {
      onToast(`Maximum of ${MAX_IMAGES} photos reached.`, 'info');
      return;
    }

    setUrlInput('');
    const watermarkedUrl = await applyWatermarkToImageUrl(trimmed, 0.72);
    const finalAddedUrl = watermarkedUrl || trimmed;
    setImages((prev) => [...prev, finalAddedUrl].slice(0, MAX_IMAGES));
    onToast('Photo link added!', 'success');
    if (errors.images) {
      setErrors((prev) => ({ ...prev, images: '' }));
    }
  };

  const handleAddSampleCategoryCover = () => {
    const sample = CATEGORY_DEFAULT_IMAGES[category] || CATEGORY_DEFAULT_IMAGES['Electronics'];
    if (sample && !images.includes(sample)) {
      setImages((prev) => [sample, ...prev].slice(0, MAX_IMAGES));
      onToast(`Added recommended cover for ${category}!`, 'info');
      if (errors.images) {
        setErrors((prev) => ({ ...prev, images: '' }));
      }
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    setImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    onToast(`Photo #${indexToRemove + 1} removed.`, 'info');
  };

  const handleClearAllImages = () => {
    if (images.length === 0) return;
    setImages([]);
    onToast('All photos removed.', 'info');
  };

  const handleSetCover = (indexToCover: number) => {
    if (indexToCover === 0) return;
    setImages((prev) => {
      const copy = [...prev];
      const selected = copy.splice(indexToCover, 1)[0];
      return [selected, ...copy];
    });
    onToast('Main cover photo updated!', 'info');
  };

  const handleMoveImage = (fromIndex: number, direction: 'left' | 'right') => {
    const toIndex = direction === 'left' ? fromIndex - 1 : fromIndex + 1;
    if (toIndex < 0 || toIndex >= images.length) return;
    setImages((prev) => {
      const copy = [...prev];
      const temp = copy[fromIndex];
      copy[fromIndex] = copy[toIndex];
      copy[toIndex] = temp;
      return copy;
    });
  };

  const handleGenerateAIDescription = async () => {
    if (!title.trim()) {
      setErrors((prev) => ({ ...prev, title: 'Please type an ad title first so AI knows what to write!' }));
      onToast('Please type an ad title first!', 'error');
      return;
    }

    setIsGeneratingAI(true);
    try {
      const cleanNum = parseFloat(price.replace(/[^0-9.]/g, ''));
      const res = await api.suggestDescription({
        title: title.trim(),
        category,
        location,
        price: !isNaN(cleanNum) ? cleanNum : undefined,
      });

      if (res.description) {
        setDescription(res.description);
        setErrors((prev) => ({ ...prev, description: '' }));
        onToast(
          res.source === 'gemini'
            ? '✨ AI description generated with Gemini!'
            : '✨ Smart description drafted!',
          'success'
        );
      }
    } catch {
      onToast('Could not generate description automatically. Please write manually.', 'error');
    } finally {
      setIsGeneratingAI(false);
    }
  };

  // Form Validation & Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    const isService = category === 'Services';

    // 1. Title Validation
    if (!title.trim()) {
      newErrors.title = 'Please provide an advertisement title.';
    } else if (title.trim().length < 3) {
      newErrors.title = 'Title must be at least 3 characters long.';
    }

    // 2. Phone Validation
    const cleanPhoneDigits = phone.replace(/[^0-9]/g, '');
    if (!phone.trim()) {
      newErrors.phone = 'Please enter a contact phone or WhatsApp number.';
    } else if (cleanPhoneDigits.length < 8) {
      newErrors.phone = 'Please enter a valid phone number (at least 8-10 digits, e.g. 077 123 4567).';
    }

    // 3. Price Validation
    const cleanPriceStr = price ? String(price).replace(/[^0-9.]/g, '') : '';
    const parsedPrice = parseFloat(cleanPriceStr);

    if (isService) {
      if (pricingType !== 'quote' && !isFreeOrContact && (!cleanPriceStr || isNaN(parsedPrice) || parsedPrice <= 0)) {
        newErrors.price = 'Please enter a starting/hourly rate, or select "Free Estimate / Quote".';
      }
    } else {
      if (!isFreeOrContact && !isNegotiable && (!cleanPriceStr || isNaN(parsedPrice) || parsedPrice <= 0)) {
        newErrors.price = 'Please enter your asking price, or check "Negotiable" / "Free".';
      }
    }

    // 4. Description Validation
    if (!description.trim()) {
      newErrors.description = 'Please write a brief description of what you are offering (or click AI Enhance).';
    } else if (description.trim().length < 3) {
      newErrors.description = 'Description is too short. Please write at least 3 characters.';
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      onToast('Please fill in the required fields marked in red.', 'error');
      // Scroll to the top of modal
      if (formRef.current) {
        formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    setIsSubmitting(true);
    setSubmittingStep('Preparing advertisement...');

    try {
      const fallbackImage = CATEGORY_DEFAULT_IMAGES[category] || CATEGORY_DEFAULT_IMAGES['Electronics'];
      const primaryImage = images.length > 0 ? images[0] : fallbackImage;
      const finalImages = images.length > 0 ? images : [primaryImage];

      let finalPrice = 0;
      if (isService) {
        finalPrice = pricingType === 'quote' ? 0 : (parsedPrice || 0);
      } else {
        finalPrice = isFreeOrContact ? 0 : (parsedPrice || 0);
      }

      setSubmittingStep('Uploading images & saving listing...');

      const payload: Partial<Listing> & { isAdminLoggedIn?: boolean } = {
        title: title.trim(),
        category,
        location: specificArea.trim() ? `${specificArea.trim()}, ${location}` : location,
        district: location,
        price: finalPrice,
        phone: phone.trim(),
        description: description.trim(),
        image: primaryImage,
        images: finalImages,
        watermarked: Boolean(
          (!editingListing || editingListing.watermarked) &&
            images.length > 0 &&
            finalImages.every((img) => img.startsWith('data:image/'))
        ),
        videoUrl: videoUrl.trim() || undefined,
        userId: editingListing ? editingListing.userId : (currentUser ? currentUser.id : 'guest'),
        pricingType: (isService || category === 'Holiday Homes' || category === 'Cars for Rent' || ((category === 'Vehicles' || category === 'Motorcycles') && vehicleListingType === 'For Hire')) ? pricingType : (isNegotiable ? 'negotiable' as any : 'fixed'),
        ...(isService && serviceTrade ? { serviceTrade } : {}),
        ...(isService && serviceArea ? { serviceArea } : {}),
        ...(isService && serviceMode ? { serviceMode } : {}),
        ...(isService && serviceExperience ? { serviceExperience } : {}),
        ...(isService && serviceAvailability ? { serviceAvailability } : {}),
        ...(isService && serviceWarranty ? { serviceWarranty } : {}),
        ...(isService && serviceFeatures.length > 0 ? { serviceFeatures } : {}),
        ...(isService ? { isEmergency247: Boolean(isEmergency247) } : {}),
        ...(category === 'Vehicles' || category === 'Motorcycles' || category === 'Cars for Rent' ? {
          vehicleListingType,
          brand: brand.trim() || undefined,
          model: model.trim() || undefined,
          vehicleType: vehicleType || undefined,
          vehicleYear: vehicleYear.trim() ? Number(vehicleYear) || vehicleYear.trim() : undefined,
          vehicleMileage: vehicleMileage.trim() ? Number(vehicleMileage) || vehicleMileage.trim() : undefined,
          fuelType: fuelType || undefined,
          transmission: transmission || undefined,
          itemCondition: itemCondition || undefined,
          ...((category === 'Cars for Rent' || vehicleListingType === 'For Hire') ? { rentalDriverOption: rentalDriverOption || undefined } : {}),
        } : {}),
        ...(category === 'Property' || category === 'Holiday Homes' ? {
          propertyType: propertyType || undefined,
          propertySize: propertySize.trim() || undefined,
          bedrooms: bedrooms ? Number(bedrooms) || bedrooms : undefined,
          bathrooms: bathrooms ? Number(bathrooms) || bathrooms : undefined,
          ...(category === 'Holiday Homes' ? {
            maxGuests: maxGuests ? Number(maxGuests) || maxGuests : undefined,
            amenities: amenities.length > 0 ? amenities : undefined,
          } : {}),
        } : {}),
        ...(category === 'Electronics' || category === 'Home & Garden' || category === 'Fashion' || category === "Women's" || category === "Men's" || category === 'Beauty & Cosmetics' || category === 'Sports & Fitness' || category === 'Books, Music & Education' || category === 'Baby & Kids' || category === 'Industrial & Heavy Machinery' ? {
          brand: brand.trim() || undefined,
          model: model.trim() || undefined,
          electronicsSubcategory: category === 'Electronics' ? electronicsSubcategory : undefined,
          beautySubcategory: category === 'Beauty & Cosmetics' ? beautySubcategory : (category === 'Fashion' && fashionSectionTab === 'beauty' ? beautySubcategory : undefined),
          womensSubcategory: category === "Women's" ? womensSubcategory : (category === 'Fashion' && fashionSectionTab === 'womens' ? womensSubcategory : undefined),
          mensSubcategory: category === "Men's" ? mensSubcategory : (category === 'Fashion' && fashionSectionTab === 'mens' ? mensSubcategory : undefined),
          itemCondition: itemCondition || undefined,
          storageCapacity: category === 'Electronics' ? storageCapacity : undefined,
        } : {}),
        ...(category === 'Jobs' ? {
          jobType: jobType || undefined,
          salaryPeriod: salaryPeriod || undefined,
        } : {}),
        ...(editingListing ? {
          status: editingListing.status,
          isFeatured: editingListing.isFeatured,
          isVerifiedPro: editingListing.isVerifiedPro,
        } : {}),
      };

      const created = await onSubmitAd(payload, editingListing ? editingListing.id : undefined);

      if (!editingListing) {
        setSubmittedResult({
          id: (created as Listing)?.id || 'new',
          title: payload.title || 'Your advertisement',
          phone: payload.phone || '',
          price: payload.price || 0,
          listing: (created as Listing) || undefined,
        });
      } else {
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not submit advertisement. Please try again.';
      onToast(msg, 'error');
      setErrors((prev) => ({ ...prev, general: msg }));
    } finally {
      setIsSubmitting(false);
      setSubmittingStep('');
    }
  };

  const isService = category === 'Services';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0, y: 15 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0, y: 15 }}
        transition={{ duration: 0.2 }}
        className="bg-white dark:bg-[#151822] text-gray-900 dark:text-white rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto border border-gray-100 dark:border-[#252836] transition-colors"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#1E2230] rounded-full transition-colors cursor-pointer z-10"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {submittedResult ? (
          /* Success Screen with Live Status Tracker */
          <div className="py-4 sm:py-6 text-center">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-3.5 shadow-sm ${
              submittedResult.listing?.status === 'approved'
                ? 'bg-emerald-100 text-emerald-600'
                : 'bg-amber-100 text-amber-600'
            }`}>
              {submittedResult.listing?.status === 'approved' ? (
                <CheckCircle2 className="w-10 h-10" />
              ) : (
                <Clock className="w-10 h-10 animate-pulse" />
              )}
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider mb-2 bg-gray-100 text-gray-800">
              <span className={`w-2 h-2 rounded-full ${
                submittedResult.listing?.status === 'approved' ? 'bg-emerald-500' : 'bg-amber-500'
              }`} />
              <span>
                {submittedResult.listing?.status === 'approved'
                  ? 'Status: Published & Live'
                  : 'Status: Pending Admin Review'}
              </span>
            </div>

            <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
              {submittedResult.listing?.status === 'approved'
                ? 'Your Advertisement is Live!'
                : 'Ad Submitted Successfully!'}
            </h3>

            <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto mt-2 leading-relaxed">
              {submittedResult.listing?.status === 'approved' ? (
                <>Your advertisement is active on Huta.lk. Buyers can now view your listing and contact you directly via phone or WhatsApp.</>
              ) : (
                <>
                  Your ad has been received and is queued for verification. You can preview it right now, edit your details anytime, and track when it is published live.
                </>
              )}
            </p>

            {/* Ad Tracking & Summary Card */}
            <div className="my-5 p-4 bg-gray-50 border border-gray-200/90 rounded-2xl text-left max-w-md mx-auto space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-gray-200">
                <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  Ad Reference #{submittedResult.id.slice(-6)}
                </span>
                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                  submittedResult.listing?.status === 'approved'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {submittedResult.listing?.status === 'approved' ? 'Live on Site' : 'Pending Verification'}
                </span>
              </div>

              <div>
                <div className="font-bold text-gray-900 text-sm sm:text-base line-clamp-1">{submittedResult.title}</div>
                <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-gray-600">
                  <span className="flex items-center gap-1 font-bold text-[#FF5A36]">
                    <Tag className="w-3.5 h-3.5" />
                    {submittedResult.price > 0 ? `Rs ${submittedResult.price.toLocaleString('en-US')}` : 'Free / Quote'}
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-gray-400" />
                    {submittedResult.phone}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-gray-400" />
                    {location}
                  </span>
                </div>
              </div>

              <div className="bg-white/80 p-2.5 rounded-xl border border-gray-200/80 text-[11px] text-gray-600 flex items-start gap-2">
                <Info className="w-3.5 h-3.5 text-[#FF5A36] shrink-0 mt-0.5" />
                <span>
                  Tip: You can manage and track this advertisement anytime using the <strong>"My Ads"</strong> tab in the top navigation bar.
                </span>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5 max-w-md mx-auto">
              {submittedResult.listing && onSelectListing && (
                <button
                  type="button"
                  onClick={() => {
                    if (submittedResult.listing && onSelectListing) {
                      onSelectListing(submittedResult.listing);
                    }
                    onClose();
                  }}
                  className="flex-1 bg-[#111217] hover:bg-black text-white text-xs sm:text-sm font-bold py-3 px-3.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-[#FF5A36]" />
                  <span>Preview Advertisement</span>
                </button>
              )}

              {onOpenMyAds && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenMyAds();
                    onClose();
                  }}
                  className="flex-1 bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 text-xs sm:text-sm font-bold py-3 px-3.5 rounded-xl shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-[#FF5A36]" />
                  <span>Track in My Ads</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSubmittedResult(null);
                  setTitle('');
                  setPrice('');
                  setDescription('');
                  setImages([]);
                }}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs sm:text-sm font-bold py-3 px-3.5 rounded-xl transition-all cursor-pointer"
              >
                Post Another Ad
              </button>
            </div>
          </div>
        ) : (
          /* Post Ad Form */
          <>
            <div className="pr-8">
              <span className="text-[11px] font-bold tracking-widest text-[#FF5A36] uppercase bg-[#FF5A36]/10 px-2.5 py-0.5 rounded-full inline-block mb-1">
                {editingListing ? 'Edit Listing' : 'Free Classified Posting'}
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                {editingListing ? 'Update Your Advertisement' : 'Post an Ad in Sri Lanka'}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Reach thousands of active buyers across all 25 districts with zero commission.
              </p>

              {!editingListing && onSwitchToBuyerRequest && (
                <div className="mt-3 inline-flex p-1 rounded-xl bg-gray-100 dark:bg-[#1C202E] border border-gray-200/80 dark:border-white/10 gap-1">
                  <span className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#141722] text-xs font-extrabold text-gray-900 dark:text-white shadow-2xs">
                    Selling / Renting / Service
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSwitchToBuyerRequest();
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#FF5A36] hover:bg-orange-50 dark:hover:bg-[#FF5A36]/15 transition-colors cursor-pointer"
                  >
                    Looking For · Buyer Request
                  </button>
                </div>
              )}
            </div>

            {/* Guest Posting Note */}
            {!currentUser && !editingListing && (
              <div className="mt-3.5 bg-gradient-to-r from-orange-50 via-amber-50 to-orange-50 border border-orange-200/90 rounded-2xl p-3 flex items-start gap-2.5 shadow-2xs">
                <div className="w-6 h-6 rounded-lg bg-[#FF5A36]/15 text-[#FF5A36] flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="text-left flex-1 text-xs">
                  <span className="font-bold text-gray-900">Post instantly without an account. </span>
                  <span className="text-gray-600">
                    You can edit your ad anytime from this device, or using your contact phone number.
                  </span>
                </div>
              </div>
            )}

            {/* General Error Banner */}
            {errors.general && (
              <div className="mt-3 bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{errors.general}</span>
              </div>
            )}

            <form ref={formRef} noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
              {/* Snap-to-Post AI Banner */}
              {!editingListing && (
                <div className="rounded-2xl border border-[#FF5A36]/25 bg-gradient-to-r from-[#FF5A36]/8 via-amber-50/70 to-orange-50/80 dark:from-[#FF5A36]/15 dark:via-[#1C202E] dark:to-[#181B26] p-3.5 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#FF5A36] text-white flex items-center justify-center shrink-0 shadow-xs">
                        {isAnalyzingImage ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Wand2 className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-xs sm:text-[13px] font-extrabold text-gray-900 dark:text-white">
                            Snap-to-Post AI
                          </h3>
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#FF5A36]/15 text-[#FF5A36]">
                            Auto-Fill
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5">
                          Snap or pick one item photo — AI drafts the title, category, specs, description & LKR price estimate.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <label
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                          isAnalyzingImage
                            ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                            : 'bg-[#FF5A36] hover:bg-[#E04826] text-white shadow-xs cursor-pointer'
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{isAnalyzingImage ? 'Analyzing...' : 'Snap Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          disabled={isAnalyzingImage}
                          onChange={handleSnapToPostFile}
                          className="hidden"
                        />
                      </label>

                      <label
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                          isAnalyzingImage
                            ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                            : 'bg-white dark:bg-[#141722] border-gray-200 dark:border-white/10 text-gray-800 dark:text-gray-200 hover:border-[#FF5A36]/50 cursor-pointer'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#FF5A36]" />
                        <span>Upload & Fill</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isAnalyzingImage}
                          onChange={handleSnapToPostFile}
                          className="hidden"
                        />
                      </label>

                      {images.length > 0 && images[0].startsWith('data:image/') && (
                        <button
                          type="button"
                          disabled={isAnalyzingImage}
                          onClick={handleAnalyzeExistingCover}
                          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-bold bg-amber-100/80 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 hover:bg-amber-200/80 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Wand2 className="w-3 h-3" />
                          <span>Use Photo #1</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {aiSnapError && (
                    <div className="flex items-start gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 px-3 py-2 text-[11px] text-red-700 dark:text-red-300">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{aiSnapError}</span>
                    </div>
                  )}

                  {aiSnapSummary && !aiSnapError && (
                    <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-200/90 dark:border-emerald-500/30 px-3 py-2 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Auto-filled: {aiSnapSummary.fields.join(', ') || 'Analyzed'}
                        </span>
                      </div>
                      {aiSnapSummary.highlights && aiSnapSummary.highlights.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {aiSnapSummary.highlights.map((item, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white/80 dark:bg-white/10 text-emerald-900 dark:text-emerald-100 border border-emerald-200/70 dark:border-emerald-500/20"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Ad Title */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Ad Title <span className="text-[#FF5A36]">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                  }}
                  placeholder="e.g. Toyota Vitz 2018 or iPhone 15 Pro Max 256GB or 2BR Apartment in Colombo 3"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                    errors.title
                      ? 'border-red-400 bg-red-50/20 focus:ring-2 focus:ring-red-300'
                      : 'border-gray-300 focus:border-[#FF5A36] focus:ring-2 focus:ring-[#FF5A36]/20'
                  }`}
                />
                {errors.title ? (
                  <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1 font-semibold">
                    <AlertCircle className="w-3 h-3" />
                    {errors.title}
                  </p>
                ) : (
                  <p className="text-[10px] text-gray-400 mt-1">
                    Keep it descriptive with brand, model, year or condition for best search discovery.
                  </p>
                )}
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                  Category <span className="text-[#FF5A36]">*</span>
                </label>
                <select
                  value={category}
                  onChange={(e) => {
                    const nextCategory = e.target.value;
                    setCategory(nextCategory);
                    if (
                      nextCategory === 'Vehicles' ||
                      nextCategory === 'Motorcycles' ||
                      nextCategory === 'Cars for Rent'
                    ) {
                      if (!VEHICLE_CONDITIONS.includes(itemCondition)) {
                        setItemCondition('Any');
                      }
                    } else if (
                      nextCategory === 'Electronics' ||
                      nextCategory === 'Home & Garden' ||
                      nextCategory === 'Fashion' ||
                      nextCategory === "Women's" ||
                      nextCategory === "Men's" ||
                      nextCategory === 'Beauty & Cosmetics'
                    ) {
                      if (!ITEM_CONDITIONS.includes(itemCondition)) {
                        setItemCondition('Brand New');
                      }
                    }
                    if (nextCategory === 'Holiday Homes') {
                      setPropertyType('Villa / Holiday Home');
                      setPricingType('per_night');
                    } else if (nextCategory === 'Boardings & Annexes') {
                      setPropertyType('Room / Annex for Rent');
                      setPricingType('monthly');
                    } else if (nextCategory === 'Cars for Rent') {
                      setVehicleType('Car');
                      setVehicleListingType('For Hire');
                      setPricingType('daily');
                    } else if (nextCategory === 'Vehicles' || nextCategory === 'Motorcycles') {
                      setVehicleListingType('For Sale');
                      if (nextCategory === 'Motorcycles') setVehicleType('Motorcycle');
                      setPricingType('fixed');
                    } else if (nextCategory === 'Services') {
                      setPricingType('starting_at');
                    } else if (nextCategory === 'Property' && propertyType === 'Villa / Holiday Home') {
                      setPropertyType('House for Sale');
                      setPricingType('fixed');
                    } else if (pricingType === 'per_night' || pricingType === 'per_weekend' || pricingType === 'daily' || pricingType === 'monthly') {
                      setPricingType('fixed');
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-[#FF5A36] outline-none bg-white cursor-pointer"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Specialized Fields for Services */}
              {isService && (
                <div className="p-3.5 sm:p-4 bg-gradient-to-br from-blue-50/70 to-indigo-50/40 rounded-2xl border border-blue-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0A2540] flex items-center gap-1.5">
                      <Wrench className="w-4 h-4 text-[#FF5A36]" />
                      Professional Service Options
                    </span>
                    <span className="text-[10px] text-blue-700 bg-blue-100/80 font-bold px-2 py-0.5 rounded-md">
                      Service Directory
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                        Specialized Trade / Profession <span className="text-[#FF5A36]">*</span>
                      </label>
                      <select
                        value={serviceTrade}
                        onChange={(e) => setServiceTrade(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white cursor-pointer"
                      >
                        {SERVICE_TRADES.map((trade) => (
                          <option key={trade} value={trade}>
                            {trade}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                        Service Area Coverage <span className="text-[#FF5A36]">*</span>
                      </label>
                      <select
                        value={serviceArea}
                        onChange={(e) => setServiceArea(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white cursor-pointer"
                      >
                        {SERVICE_AREAS.map((area) => (
                          <option key={area} value={area}>
                            {area}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Additional Service Specs (Mode, Experience, Availability, Warranty) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                        Service Mode / Visit Type
                      </label>
                      <select
                        value={serviceMode}
                        onChange={(e) => setServiceMode(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white cursor-pointer font-medium"
                      >
                        {SERVICE_MODES.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                        Experience Level
                      </label>
                      <select
                        value={serviceExperience}
                        onChange={(e) => setServiceExperience(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white cursor-pointer font-medium"
                      >
                        {SERVICE_EXPERIENCE_LEVELS.map((exp) => (
                          <option key={exp} value={exp}>{exp}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                        Working Days / Availability
                      </label>
                      <select
                        value={serviceAvailability}
                        onChange={(e) => setServiceAvailability(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white cursor-pointer font-medium"
                      >
                        {SERVICE_AVAILABILITY_OPTIONS.map((av) => (
                          <option key={av} value={av}>{av}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1">
                        Warranty / Service Guarantee
                      </label>
                      <select
                        value={serviceWarranty}
                        onChange={(e) => setServiceWarranty(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white cursor-pointer font-medium"
                      >
                        {SERVICE_WARRANTY_OPTIONS.map((w) => (
                          <option key={w} value={w}>{w}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Service Highlights & Included Perks */}
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Service Highlights & What&apos;s Included
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {SERVICE_FEATURES_LIST.map((feat) => {
                        const isSelected = serviceFeatures.includes(feat);
                        return (
                          <button
                            key={feat}
                            type="button"
                            onClick={() => {
                              setServiceFeatures((prev) =>
                                prev.includes(feat) ? prev.filter((item) => item !== feat) : [...prev, feat]
                              );
                            }}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer border ${
                              isSelected
                                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400'
                            }`}
                          >
                            {isSelected ? `✓ ${feat}` : `+ ${feat}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pricing Model Selector */}
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Pricing Model
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {[
                        { id: 'starting_at', label: 'Starting From' },
                        { id: 'hourly', label: 'Per Hour' },
                        { id: 'fixed', label: 'Fixed Rate' },
                        { id: 'quote', label: 'Free Estimate / Quote' },
                      ].map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setPricingType(p.id as any);
                            if (p.id === 'quote') {
                              setPrice('0');
                              setIsFreeOrContact(true);
                            } else {
                              setIsFreeOrContact(false);
                            }
                            if (errors.price) setErrors((prev) => ({ ...prev, price: '' }));
                          }}
                          className={`py-1.5 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            pricingType === p.id
                              ? 'bg-[#0A2540] text-white shadow-xs'
                              : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 24/7 Emergency Service Toggle */}
                  <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none bg-white/70 p-2.5 rounded-xl border border-blue-100">
                    <input
                      type="checkbox"
                      checked={isEmergency247}
                      onChange={(e) => setIsEmergency247(e.target.checked)}
                      className="w-4 h-4 rounded text-[#FF5A36] focus:ring-[#FF5A36] border-gray-300 accent-[#FF5A36]"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-gray-900">⚡ 24/7 Emergency Service</span>
                      <span className="text-gray-500 block text-[10px]">
                        Available for urgent callouts (e.g. vehicle breakdown, plumbing leak, electrician)
                      </span>
                    </div>
                  </label>
                </div>
              )}

              {/* Custom Category Fields: Vehicles, Motorcycles & Cars for Rent */}
              {(category === 'Vehicles' || category === 'Motorcycles' || category === 'Cars for Rent') && (
                <div className="p-3.5 sm:p-4 bg-gradient-to-br from-amber-50/70 to-orange-50/40 dark:from-[#1E2230] dark:to-[#181B26] rounded-2xl border border-amber-200/80 dark:border-[#2C3144] space-y-3.5 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <Car className="w-4 h-4 text-[#FF5A36]" />
                      <span>{category === 'Cars for Rent' ? 'Car Rental & Vehicle Specifications' : 'Vehicle Specifications (Specific Buyer Search Filters)'}</span>
                    </span>
                    <span className="text-[10px] text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-900/40 font-bold px-2 py-0.5 rounded-md">
                      {category === 'Cars for Rent' ? 'Rental Specs' : 'Auto Specs'}
                    </span>
                  </div>

                  {/* Two-Option Vehicle Purpose Selector: For Sale vs For Hire */}
                  <div>
                    <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                      Vehicle Ad Option <span className="text-[#FF5A36]">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setVehicleListingType('For Sale');
                          if (pricingType === 'daily' || pricingType === 'monthly') {
                            setPricingType('fixed');
                          }
                        }}
                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer ${
                          vehicleListingType === 'For Sale'
                            ? 'bg-[#16803C] text-white border-[#16803C] shadow-md'
                            : 'bg-white dark:bg-[#151822] text-gray-700 dark:text-gray-200 border-gray-200 dark:border-[#2C3144] hover:border-[#16803C]/60'
                        }`}
                      >
                        <Tag className="w-3.5 h-3.5" />
                        <span>For Sale</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVehicleListingType('For Hire');
                          if (pricingType === 'fixed' && category === 'Cars for Rent') {
                            setPricingType('daily');
                          }
                        }}
                        className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer ${
                          vehicleListingType === 'For Hire'
                            ? 'bg-[#9A4D1E] text-white border-[#9A4D1E] shadow-md'
                            : 'bg-white dark:bg-[#151822] text-gray-700 dark:text-gray-200 border-gray-200 dark:border-[#2C3144] hover:border-[#9A4D1E]/60'
                        }`}
                      >
                        <Truck className="w-3.5 h-3.5" />
                        <span>For Hire</span>
                      </button>
                    </div>
                  </div>

                  {(category === 'Cars for Rent' || vehicleListingType === 'For Hire') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider mb-1">
                          Hire / Rental Rate Basis
                        </label>
                        <div className="grid grid-cols-3 gap-1 bg-white dark:bg-[#151822] p-1 rounded-xl border border-gray-300 dark:border-[#2C3144]">
                          {[
                            { id: 'daily', label: 'Per Day' },
                            { id: 'monthly', label: 'Per Month' },
                            { id: 'fixed', label: 'Fixed' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setPricingType(opt.id as any)}
                              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                pricingType === opt.id
                                  ? 'bg-[#FF5A36] text-white shadow-2xs'
                                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#1E2230]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider mb-1">
                          Driver Option
                        </label>
                        <select
                          value={rentalDriverOption}
                          onChange={(e) => setRentalDriverOption(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-[#2C3144] text-xs focus:border-[#FF5A36] outline-none bg-white dark:bg-[#151822] dark:text-white font-medium"
                        >
                          {RENTAL_DRIVER_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {/* Vehicle Body Type */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Body / Vehicle Type
                      </label>
                      <select
                        value={vehicleType}
                        onChange={(e) => setVehicleType(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {VEHICLE_BODY_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>

                    {/* Vehicle Condition */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Condition
                      </label>
                      <select
                        value={VEHICLE_CONDITIONS.includes(itemCondition) ? itemCondition : 'Any'}
                        onChange={(e) => setItemCondition(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {VEHICLE_CONDITIONS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    {/* Brand / Make */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Brand / Make
                      </label>
                      <select
                        value={brand}
                        onChange={(e) => {
                          const nextBrand = e.target.value;
                          setBrand(nextBrand);
                          const nextModels = nextBrand && VEHICLE_MODELS_BY_BRAND[nextBrand]
                            ? VEHICLE_MODELS_BY_BRAND[nextBrand]
                            : GENERAL_POPULAR_MODELS;
                          if (model && !nextModels.includes(model)) {
                            setModel('');
                            setIsCustomVehicleModel(false);
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        <option value="">-- Select Brand --</option>
                        {POPULAR_VEHICLE_BRANDS.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>

                    {/* Model (Dropdown by Brand + Custom Option) */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Model
                      </label>
                      {(() => {
                        const availableModels =
                          brand && VEHICLE_MODELS_BY_BRAND[brand]
                            ? VEHICLE_MODELS_BY_BRAND[brand]
                            : GENERAL_POPULAR_MODELS;
                        const selectValue = isCustomVehicleModel
                          ? '__custom__'
                          : availableModels.includes(model)
                          ? model
                          : model
                          ? '__custom__'
                          : '';
                        return (
                          <div className="space-y-1.5">
                            <select
                              value={selectValue}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === '__custom__') {
                                  setIsCustomVehicleModel(true);
                                  if (availableModels.includes(model)) {
                                    setModel('');
                                  }
                                } else {
                                  setIsCustomVehicleModel(false);
                                  setModel(val);
                                }
                              }}
                              className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                            >
                              <option value="">-- Select Model --</option>
                              {availableModels.map((m) => (
                                <option key={m} value={m}>{m}</option>
                              ))}
                              <option value="__custom__">Other / Enter Custom Model...</option>
                            </select>
                            {(isCustomVehicleModel || (model && !availableModels.includes(model))) && (
                              <input
                                type="text"
                                value={model}
                                onChange={(e) => setModel(e.target.value)}
                                placeholder="Type vehicle model name..."
                                className="w-full px-3 py-1.5 rounded-xl border border-[#FF5A36]/50 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                              />
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {/* Manufactured Year Dropdown */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Year
                      </label>
                      <select
                        value={vehicleYear}
                        onChange={(e) => setVehicleYear(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        <option value="">-- Select Year --</option>
                        {vehicleYear && !VEHICLE_YEARS.includes(vehicleYear) && (
                          <option value={vehicleYear}>{vehicleYear}</option>
                        )}
                        {VEHICLE_YEARS.map((yr) => (
                          <option key={yr} value={yr}>{yr}</option>
                        ))}
                      </select>
                    </div>

                    {/* Mileage */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Mileage (km)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={vehicleMileage}
                        onChange={(e) => setVehicleMileage(e.target.value)}
                        placeholder="e.g. 45000"
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      />
                    </div>

                    {/* Fuel Type */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Fuel Type
                      </label>
                      <select
                        value={fuelType}
                        onChange={(e) => setFuelType(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {FUEL_TYPES.map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    </div>

                    {/* Transmission */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Transmission
                      </label>
                      <select
                        value={transmission}
                        onChange={(e) => setTransmission(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {TRANSMISSIONS.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Custom Category Fields: Property & Holiday Homes */}
              {(category === 'Property' || category === 'Holiday Homes') && (
                <div className="p-3.5 sm:p-4 bg-gradient-to-br from-emerald-50/70 to-teal-50/40 rounded-2xl border border-emerald-200/80 space-y-3.5 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                      <Home className="w-4 h-4 text-emerald-600" />
                      <span>{category === 'Holiday Homes' ? 'Holiday Home & Stay Specifications' : 'Property & Real Estate Specifications'}</span>
                    </span>
                    <span className="text-[10px] text-emerald-800 bg-emerald-100 font-bold px-2 py-0.5 rounded-md">
                      {category === 'Holiday Homes' ? 'Stay Specs' : 'Property Specs'}
                    </span>
                  </div>

                  {/* Rate Basis & Max Guests for Holiday Homes */}
                  {category === 'Holiday Homes' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                          Rate Basis
                        </label>
                        <div className="grid grid-cols-3 gap-1 bg-white p-1 rounded-xl border border-gray-300">
                          {[
                            { id: 'per_night', label: 'Per Night' },
                            { id: 'per_weekend', label: 'Weekend' },
                            { id: 'fixed', label: 'Fixed' },
                          ].map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setPricingType(opt.id as any)}
                              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                pricingType === opt.id
                                  ? 'bg-emerald-600 text-white shadow-2xs'
                                  : 'text-gray-600 hover:bg-gray-100'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                          Maximum Guests
                        </label>
                        <select
                          value={maxGuests}
                          onChange={(e) => setMaxGuests(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                        >
                          {GUEST_CAPACITY_OPTIONS.map((g) => (
                            <option key={g} value={g}>Up to {g} Guests</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* Property / Stay Type */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        {category === 'Holiday Homes' ? 'Stay Type' : 'Property Type'}
                      </label>
                      <select
                        value={propertyType}
                        onChange={(e) => setPropertyType(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {(category === 'Holiday Homes' ? HOLIDAY_STAY_TYPES : PROPERTY_TYPES).map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>

                    {/* Land / Floor Size */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        {category === 'Holiday Homes' ? 'Garden / Floor Size (Optional)' : 'Land Size or Floor Area'}
                      </label>
                      <input
                        type="text"
                        value={propertySize}
                        onChange={(e) => setPropertySize(e.target.value)}
                        placeholder={category === 'Holiday Homes' ? 'e.g. 2,500 sqft / Beachfront' : 'e.g. 10.5 Perches or 1,800 sqft'}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      />
                    </div>
                  </div>

                  {/* Bedrooms & Bathrooms */}
                  {!propertyType.includes('Land') && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                          Bedrooms
                        </label>
                        <select
                          value={bedrooms}
                          onChange={(e) => setBedrooms(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                        >
                          {BEDROOM_OPTIONS.map((b) => (
                            <option key={b} value={b}>{b} Bedroom{b !== '1' ? 's' : ''}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                          Bathrooms
                        </label>
                        <select
                          value={bathrooms}
                          onChange={(e) => setBathrooms(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                        >
                          {BATHROOM_OPTIONS.map((b) => (
                            <option key={b} value={b}>{b} Bathroom{b !== '1' ? 's' : ''}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Amenities Checklist for Holiday Homes */}
                  {category === 'Holiday Homes' && (
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                        <Users className="w-3 h-3 text-emerald-600" />
                        <span>Included Amenities</span>
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {HOLIDAY_AMENITIES.map((amenity) => {
                          const isSelected = amenities.includes(amenity);
                          return (
                            <button
                              key={amenity}
                              type="button"
                              onClick={() =>
                                setAmenities((prev) =>
                                  prev.includes(amenity)
                                    ? prev.filter((item) => item !== amenity)
                                    : [...prev, amenity]
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                                isSelected
                                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                  : 'bg-white text-gray-700 border-gray-300 hover:border-emerald-400'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3" />}
                              <span>{amenity}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Custom Category Fields: Electronics */}
              {category === 'Electronics' && (
                <div className="p-3.5 sm:p-4 bg-gradient-to-br from-indigo-50/70 to-blue-50/40 rounded-2xl border border-indigo-200/80 space-y-3.5 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      <span>Device & Gadget Specifications</span>
                    </span>
                    <span className="text-[10px] text-indigo-800 bg-indigo-100 font-bold px-2 py-0.5 rounded-md">
                      Electronics Specs
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* Device Subcategory */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Device Type
                      </label>
                      <select
                        value={electronicsSubcategory}
                        onChange={(e) => setElectronicsSubcategory(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {ELECTRONICS_SUBCATEGORIES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>

                    {/* Condition */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Condition
                      </label>
                      <select
                        value={itemCondition}
                        onChange={(e) => setItemCondition(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {ITEM_CONDITIONS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {/* Brand */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Brand
                      </label>
                      <input
                        type="text"
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        placeholder="e.g. Apple, Samsung, Sony, HP"
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      />
                    </div>

                    {/* Model */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Model
                      </label>
                      <input
                        type="text"
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        placeholder="e.g. iPhone 15 Pro Max, Galaxy S24"
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      />
                    </div>

                    {/* Storage / Capacity */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Storage Capacity
                      </label>
                      <select
                        value={storageCapacity}
                        onChange={(e) => setStorageCapacity(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {STORAGE_CAPACITIES.map((sc) => (
                          <option key={sc} value={sc}>{sc}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Custom Category Fields: Jobs */}
              {category === 'Jobs' && (
                <div className="p-3.5 sm:p-4 bg-gradient-to-br from-sky-50/70 to-blue-50/40 rounded-2xl border border-sky-200/80 space-y-3.5 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                      <Briefcase className="w-4 h-4 text-sky-600" />
                      <span>Employment & Vacancy Details</span>
                    </span>
                    <span className="text-[10px] text-sky-800 bg-sky-100 font-bold px-2 py-0.5 rounded-md">
                      Job Specs
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* Job Type */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Employment Type
                      </label>
                      <select
                        value={jobType}
                        onChange={(e) => setJobType(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {JOB_TYPES.map((j) => (
                          <option key={j} value={j}>{j}</option>
                        ))}
                      </select>
                    </div>

                    {/* Salary Period */}
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Salary Payment Schedule
                      </label>
                      <select
                        value={salaryPeriod}
                        onChange={(e) => setSalaryPeriod(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {SALARY_PERIODS.map((sp) => (
                          <option key={sp} value={sp}>{sp}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Custom Category Fields: Item Specs & Condition */}
              {(category === 'Home & Garden' || category === 'Fashion' || category === "Women's" || category === "Men's" || category === 'Beauty & Cosmetics' || category === 'Sports & Fitness' || category === 'Books, Music & Education' || category === 'Baby & Kids' || category === 'Industrial & Heavy Machinery') && (
                <div className="p-3.5 sm:p-4 bg-gradient-to-br from-purple-50/70 to-pink-50/40 rounded-2xl border border-purple-200/80 space-y-3 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                      <Tag className="w-4 h-4 text-purple-600" />
                      <span>{category === 'Fashion' ? 'Fashion & Beauty Options' : category === "Women's" ? "Women's Fashion Details" : category === "Men's" ? "Men's Fashion Details" : category === 'Beauty & Cosmetics' ? 'Beauty & Cosmetics Details' : category === 'Sports & Fitness' ? 'Sports & Fitness Specs' : 'Item Details & Condition'}</span>
                    </span>
                    <span className="text-[10px] text-purple-800 bg-purple-100 font-bold px-2 py-0.5 rounded-md">
                      Item Specs
                    </span>
                  </div>

                  {category === "Women's" && (
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Women&apos;s Subcategory
                      </label>
                      <select
                        value={womensSubcategory}
                        onChange={(e) => setWomensSubcategory(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {WOMENS_SUBCATEGORIES.map((sub) => (
                          <option key={sub} value={sub}>{sub}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {category === "Men's" && (
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Men&apos;s Subcategory
                      </label>
                      <select
                        value={mensSubcategory}
                        onChange={(e) => setMensSubcategory(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {MENS_SUBCATEGORIES.map((sub) => (
                          <option key={sub} value={sub}>{sub}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {category === 'Fashion' && (
                    <div className="space-y-3">
                      <div className="flex bg-white/80 p-1 rounded-xl border border-purple-200">
                        <button
                          type="button"
                          onClick={() => setFashionSectionTab('womens')}
                          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all ${
                            fashionSectionTab === 'womens'
                              ? 'bg-[#FF5A36] text-white shadow-sm'
                              : 'text-gray-600 hover:text-gray-900'
                          }`}
                        >
                          Women&apos;s Wear
                        </button>
                        <button
                          type="button"
                          onClick={() => setFashionSectionTab('mens')}
                          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all ${
                            fashionSectionTab === 'mens'
                              ? 'bg-[#FF5A36] text-white shadow-sm'
                              : 'text-gray-600 hover:text-gray-900'
                          }`}
                        >
                          Men&apos;s Wear
                        </button>
                        <button
                          type="button"
                          onClick={() => setFashionSectionTab('beauty')}
                          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all ${
                            fashionSectionTab === 'beauty'
                              ? 'bg-[#FF5A36] text-white shadow-sm'
                              : 'text-gray-600 hover:text-gray-900'
                          }`}
                        >
                          Beauty & Care
                        </button>
                      </div>

                      {fashionSectionTab === 'womens' && (
                        <div>
                          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                            Women&apos;s Subcategory
                          </label>
                          <select
                            value={womensSubcategory}
                            onChange={(e) => setWomensSubcategory(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                          >
                            {WOMENS_SUBCATEGORIES.map((sub) => (
                              <option key={sub} value={sub}>{sub}</option>
                            ))}
                          </select>
                        </div>
                      )}

                      {fashionSectionTab === 'mens' && (
                        <div>
                          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                            Men&apos;s Subcategory
                          </label>
                          <select
                            value={mensSubcategory}
                            onChange={(e) => setMensSubcategory(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                          >
                            {MENS_SUBCATEGORIES.map((sub) => (
                              <option key={sub} value={sub}>{sub}</option>
                            ))}
                          </select>
                        </div>
                      )}

                      {fashionSectionTab === 'beauty' && (
                        <div>
                          <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                            Beauty & Cosmetics Subcategory
                          </label>
                          <select
                            value={beautySubcategory}
                            onChange={(e) => setBeautySubcategory(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                          >
                            {BEAUTY_SUBCATEGORIES.map((sub) => (
                              <option key={sub} value={sub}>{sub}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Condition
                      </label>
                      <select
                        value={itemCondition}
                        onChange={(e) => setItemCondition(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      >
                        {ITEM_CONDITIONS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                        Brand / Designer (Optional)
                      </label>
                      <input
                        type="text"
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        placeholder="e.g. Nike, Zara, Lovi Ceylon, Spa Ceylon"
                        className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none bg-white font-medium"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Price and Contact Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Price Field */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                      {isService && pricingType === 'quote'
                        ? 'Pricing'
                        : isService && pricingType === 'starting_at'
                        ? 'Starting Rate (LKR)'
                        : isService && pricingType === 'hourly'
                        ? 'Hourly Rate (LKR/hr)'
                        : category === 'Holiday Homes' && pricingType === 'per_night'
                        ? 'Nightly Rate (LKR / night)'
                        : category === 'Holiday Homes' && pricingType === 'per_weekend'
                        ? 'Weekend Rate (LKR / wknd)'
                        : (category === 'Cars for Rent' || vehicleListingType === 'For Hire') && pricingType === 'daily'
                        ? 'Daily Rate (LKR / day)'
                        : (category === 'Cars for Rent' || category === 'Boardings & Annexes' || vehicleListingType === 'For Hire') && pricingType === 'monthly'
                        ? 'Monthly Rate (LKR / month)'
                        : 'Price (LKR)'}
                    </label>
                    {getPricePreview() && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded">
                        {getPricePreview()}
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-gray-400 font-bold text-xs">Rs</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      disabled={isService && pricingType === 'quote'}
                      value={isService && pricingType === 'quote' ? 'Free Estimate' : isFreeOrContact ? 'Free / Contact' : price}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (isFreeOrContact) {
                          setIsFreeOrContact(false);
                        }
                        setPrice(raw);
                        if (errors.price) setErrors((prev) => ({ ...prev, price: '' }));
                      }}
                      placeholder="e.g. 45,000 or 1,500,000"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all disabled:bg-gray-100 disabled:text-gray-500 ${
                        errors.price
                          ? 'border-red-400 bg-red-50/20 focus:ring-2 focus:ring-red-300'
                          : 'border-gray-300 focus:border-[#FF5A36] focus:ring-2 focus:ring-[#FF5A36]/20'
                      }`}
                    />
                  </div>

                  {aiSnapSummary?.priceLowLKR && aiSnapSummary?.priceHighLKR && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-500/30 text-[11px] font-bold text-amber-800 dark:text-amber-200">
                      <Sparkles className="w-3 h-3 text-[#FF5A36]" />
                      <span>
                        AI Market Range: Rs {Math.round(aiSnapSummary.priceLowLKR).toLocaleString('en-US')} – Rs {Math.round(aiSnapSummary.priceHighLKR).toLocaleString('en-US')}
                      </span>
                    </div>
                  )}

                  {/* Pricing Options Chips */}
                  {!isService && (
                    <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-600">
                      <label className="flex items-center gap-1.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isNegotiable}
                          onChange={(e) => {
                            setIsNegotiable(e.target.checked);
                            if (errors.price) setErrors((prev) => ({ ...prev, price: '' }));
                          }}
                          className="w-3.5 h-3.5 rounded text-[#FF5A36] accent-[#FF5A36]"
                        />
                        <span className="font-semibold text-gray-700 text-[11px]">Negotiable</span>
                      </label>

                      <label className="flex items-center gap-1.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isFreeOrContact}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setIsFreeOrContact(checked);
                            if (checked) {
                              setPrice('0');
                            }
                            if (errors.price) setErrors((prev) => ({ ...prev, price: '' }));
                          }}
                          className="w-3.5 h-3.5 rounded text-[#FF5A36] accent-[#FF5A36]"
                        />
                        <span className="font-semibold text-gray-700 text-[11px]">Contact for Price / Free</span>
                      </label>
                    </div>
                  )}

                  {errors.price && (
                    <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1 font-semibold">
                      <AlertCircle className="w-3 h-3" />
                      {errors.price}
                    </p>
                  )}
                </div>

                {/* Contact Phone Field */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                    Contact Phone / WhatsApp <span className="text-[#FF5A36]">*</span>
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                    }}
                    placeholder="e.g. 077 123 4567 or 011 234 5678"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                      errors.phone
                        ? 'border-red-400 bg-red-50/20 focus:ring-2 focus:ring-red-300'
                        : 'border-gray-300 focus:border-[#FF5A36] focus:ring-2 focus:ring-[#FF5A36]/20'
                    }`}
                  />
                  {errors.phone ? (
                    <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1 font-semibold">
                      <AlertCircle className="w-3 h-3" />
                      {errors.phone}
                    </p>
                  ) : (
                    <p className="text-[10px] text-gray-400 mt-1">
                      Buyers can call or WhatsApp you directly from this number.
                    </p>
                  )}
                </div>
              </div>

              {/* Description with AI Assistant */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Description <span className="text-[#FF5A36]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateAIDescription}
                    disabled={isGeneratingAI}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#FF5A36] hover:text-[#E04826] bg-[#FF5A36]/10 hover:bg-[#FF5A36]/20 px-2.5 py-1 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isGeneratingAI ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Drafting with AI...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3" />
                        <span>AI Enhance Description</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
                  }}
                  placeholder="Describe condition, specifications, warranty, reason for sale, inspection area, delivery options..."
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none leading-relaxed transition-all ${
                    errors.description
                      ? 'border-red-400 bg-red-50/20 focus:ring-2 focus:ring-red-300'
                      : 'border-gray-300 focus:border-[#FF5A36] focus:ring-2 focus:ring-[#FF5A36]/20'
                  }`}
                />
                {errors.description ? (
                  <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1 font-semibold">
                    <AlertCircle className="w-3 h-3" />
                    {errors.description}
                  </p>
                ) : (
                  <p className="text-[10px] text-gray-400 mt-1">
                    Clear details on condition, warranty, or inspection reduce repetitive questions.
                  </p>
                )}
              </div>

              {/* Advertisement Photos Manager (Original Images, 1st & 2nd photo order, Add & Delete options) */}
              <div className="pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-gray-700 uppercase tracking-wider">
                      <Images className="w-3.5 h-3.5 text-[#FF5A36]" />
                      <span>Attached Original Photos ({images.length}/{MAX_IMAGES})</span>
                    </label>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Up to {MAX_IMAGES} photos • Max {MAX_IMAGE_FILE_MB} MB per file (auto-optimized for fast loading)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {images.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAllImages}
                        className="text-[11px] text-red-600 hover:text-red-700 font-bold flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Clear All Photos</span>
                      </button>
                    )}
                    {images.length === 0 && (
                      <button
                        type="button"
                        onClick={handleAddSampleCategoryCover}
                        className="text-[11px] text-[#FF5A36] hover:underline font-bold cursor-pointer"
                      >
                        + Use {category} Cover Photo
                      </button>
                    )}
                  </div>
                </div>

                {/* Upload Buttons & URL Input */}
                <div className="flex flex-col sm:flex-row gap-2 mb-3">
                  <label
                    className={`flex items-center justify-center gap-2 border-2 border-dashed rounded-xl py-2.5 px-4 text-xs font-bold transition-colors ${
                      images.length >= MAX_IMAGES
                        ? 'border-gray-300 bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'cursor-pointer border-[#FF5A36]/60 hover:border-[#FF5A36] text-gray-800 hover:text-[#FF5A36] bg-orange-50/40 hover:bg-orange-50'
                    }`}
                  >
                    {isUploadingImages ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#FF5A36]" />
                    ) : (
                      <UploadCloud className={`w-4 h-4 ${images.length >= MAX_IMAGES ? 'text-gray-400' : 'text-[#FF5A36]'}`} />
                    )}
                    <span>
                      {isUploadingImages
                        ? (uploadStatusText || 'Compressing & Adding...')
                        : images.length >= MAX_IMAGES
                        ? `Photo Limit Reached (${MAX_IMAGES}/${MAX_IMAGES})`
                        : '+ Upload Photos from Device (Multi-Select)'}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      disabled={isUploadingImages || images.length >= MAX_IMAGES}
                      onChange={handleMultipleFileUpload}
                      className="hidden"
                    />
                  </label>

                  <div className="flex-1 flex items-center gap-1.5">
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddUrl();
                        }
                      }}
                      disabled={images.length >= MAX_IMAGES}
                      placeholder="Or paste photo link (https://...)"
                      className="flex-1 px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-[#FF5A36] outline-none disabled:bg-gray-100"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddUrl()}
                      disabled={!urlInput.trim() || images.length >= MAX_IMAGES}
                      className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Add URL
                    </button>
                  </div>
                </div>

                {/* Thumbnails Grid with EXPLICIT ADD and DELETE controls */}
                {images.length > 0 ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-gray-50 p-2.5 rounded-2xl border border-gray-200">
                      {images.map((img, idx) => (
                        <div
                          key={idx}
                          className={`relative rounded-xl overflow-hidden aspect-4/3 bg-gray-900 border-2 transition-all group ${
                            idx === 0
                              ? 'border-[#FF5A36] shadow-sm ring-2 ring-[#FF5A36]/30'
                              : idx === 1
                              ? 'border-blue-500 shadow-xs'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <img
                            src={img}
                            alt={`Original Photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />

                          {/* Image Sequence Badge: 1st Image (Cover), 2nd Image, etc. */}
                          <div className="absolute top-1.5 left-1.5 z-10">
                            {idx === 0 ? (
                              <div className="bg-[#FF5A36] text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-md shadow-xs flex items-center gap-1">
                                <Star className="w-2.5 h-2.5 fill-current" />
                                <span>1st Image (Cover)</span>
                              </div>
                            ) : idx === 1 ? (
                              <div className="bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md shadow-xs">
                                2nd Image
                              </div>
                            ) : (
                              <div className="bg-black/60 backdrop-blur-xs text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-md">
                                #{idx + 1}
                              </div>
                            )}
                          </div>

                          {/* ALWAYS-VISIBLE RED DELETE BUTTON (Easy tap on mobile & desktop) */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveImage(idx);
                            }}
                            className="absolute top-1.5 right-1.5 z-30 bg-rose-600 hover:bg-rose-700 text-white px-1.5 py-0.5 rounded-md text-[10px] font-bold shadow-md flex items-center gap-1 cursor-pointer transition-transform active:scale-95"
                            title={`Delete photo #${idx + 1}`}
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>

                          {/* Bottom Action Bar: Set as Cover & Order Controls */}
                          <div className="absolute bottom-0 inset-x-0 bg-black/75 backdrop-blur-xs p-1 flex items-center justify-between text-white z-20">
                            {idx > 0 ? (
                              <button
                                type="button"
                                onClick={() => handleSetCover(idx)}
                                className="text-[9px] font-bold bg-white text-gray-900 px-1.5 py-0.5 rounded hover:bg-orange-50 hover:text-[#FF5A36] transition-colors cursor-pointer"
                                title="Make this photo 1st (Main cover)"
                              >
                                Make 1st
                              </button>
                            ) : (
                              <span className="text-[9px] font-bold text-amber-300 pl-1">★ Main Cover</span>
                            )}

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveImage(idx, 'left')}
                                className="w-5 h-5 rounded bg-white/20 hover:bg-white/40 disabled:opacity-20 disabled:cursor-not-allowed flex items-center justify-center text-white cursor-pointer"
                                title="Move photo earlier"
                              >
                                <ChevronLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === images.length - 1}
                                onClick={() => handleMoveImage(idx, 'right')}
                                className="w-5 h-5 rounded bg-white/20 hover:bg-white/40 disabled:opacity-20 disabled:cursor-not-allowed flex items-center justify-center text-white cursor-pointer"
                                title="Move photo later"
                              >
                                <ChevronRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}

                      {/* Add More Slot in Grid */}
                      {images.length < MAX_IMAGES && (
                        <label className="cursor-pointer border-2 border-dashed border-[#FF5A36]/60 hover:border-[#FF5A36] rounded-xl flex flex-col items-center justify-center gap-1 aspect-4/3 text-[#FF5A36] hover:bg-orange-50/50 transition-colors bg-white">
                          <Plus className="w-5 h-5" />
                          <span className="text-[11px] font-bold">
                            {images.length === 1 ? '+ Add 2nd Photo' : '+ Add Photo'}
                          </span>
                          <span className="text-[9px] text-gray-400">({MAX_IMAGES - images.length} left)</span>
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            disabled={isUploadingImages}
                            onChange={handleMultipleFileUpload}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>

                    <div className="flex items-center gap-2 px-1 text-[11px] text-gray-500">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>
                        Original images preserved: <strong>1st image</strong> is the primary cover, followed by <strong>2nd image</strong>. You can add or delete photos anytime before or after posting.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 bg-gray-50 rounded-xl border border-dashed border-gray-300 text-center flex flex-col items-center justify-center gap-1.5">
                    <p className="text-xs text-gray-600 font-medium">
                      No photos added yet. Upload your original photos (front, details, condition).
                    </p>
                    <p className="text-[11px] text-gray-400">
                      Ads with original photos get up to 5x more buyer calls in Sri Lanka.
                    </p>
                  </div>
                )}
              </div>



              {/* District / Location (Placed towards the end before Facebook Media) */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#FF5A36]" />
                    <span>District / Base City <span className="text-[#FF5A36]">*</span></span>
                  </label>
                  <span className="text-[10px] text-gray-400">Sri Lanka (All 25 Districts)</span>
                </div>
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-[#FF5A36] outline-none bg-white cursor-pointer font-medium"
                >
                  {DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d} District
                    </option>
                  ))}
                </select>
              </div>

              {/* Specific Town / Area / Place */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-purple-600" />
                    <span>Specific Town / Area / Place <span className="text-[10px] font-normal text-gray-500">(Optional)</span></span>
                  </label>
                  <span className="text-[10px] text-gray-400">e.g. Nugegoda, Kollupitiya</span>
                </div>
                <input
                  type="text"
                  value={specificArea}
                  onChange={(e) => setSpecificArea(e.target.value)}
                  placeholder="e.g. Nugegoda, Dehiwala, Kandy City, Galle Fort"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-[#FF5A36] outline-none bg-white font-medium"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Your ad will be searchable across this location and islandwide.
                </p>
              </div>

              {/* Admin Quality & Safety Notice */}
              {!editingListing && (
                <div className="bg-amber-50/90 border border-amber-200/90 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-950">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-amber-900">Safety & Community Protection: </span>
                    <span className="text-amber-800">
                      All new advertisements are reviewed by our team to maintain a fraud-free marketplace. You will receive an immediate confirmation once submitted.
                    </span>
                  </div>
                </div>
              )}

              {/* Submission Error Summary near Submit CTA */}
              {errors.general && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-center gap-2 text-xs text-red-700 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{errors.general}</span>
                </div>
              )}

              {/* Submit CTA */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingImages}
                  className="w-full bg-[#FF5A36] hover:bg-[#E04826] text-white font-bold py-3.5 rounded-xl shadow-lg hover:shadow-xl hover:shadow-[#FF5A36]/25 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{submittingStep || 'Submitting advertisement...'}</span>
                    </>
                  ) : (
                    <span>
                      {editingListing
                        ? 'Save & Update Advertisement'
                        : 'Submit Advertisement for Admin Approval'}
                    </span>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </motion.div>
    </motion.div>
  );
};
