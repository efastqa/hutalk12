import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Compass,
  Utensils,
  MapPin,
  Wallet,
  CalendarDays,
  ArrowRightLeft,
  Car,
  Home,
  Copy,
  Check,
  Search,
  Waves,
  Sun,
  Binoculars,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import kottuRotiImg from '../assets/images/sl_food_kottu_roti_1796114726205.jpg';
import eggHoppersImg from '../assets/images/sl_food_egg_hoppers_1796114726750.jpg';
import jaffnaCrabImg from '../assets/images/sl_food_jaffna_crab_1796114727324.jpg';
import kingCoconutTeaImg from '../assets/images/sl_food_king_coconut_tea_1796114727118.jpg';
import ceylonTeaSpicesImg from '../assets/images/ceylon_tea_spices_estore_1794485764076.jpg';
import gourmetFoodsImg from '../assets/images/gourmet_foods_estore_1794485766599.jpg';
import galleFortImg from '../assets/images/srilanka_beaches_galle_fort_1794991773072.jpg';
import safariElephantsImg from '../assets/images/srilanka_nature_elephants_safari_1794991773156.jpg';

export interface VisitSriLankaDiscoveryHubProps {
  onSelectCategory?: (category: string, query?: string) => void;
  onToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

type HubTab = 'itinerary' | 'cuisine' | 'districts' | 'budget' | 'calendar';

// ---------------------------------------------------------------------------
// 1. Day-by-Day Itinerary Data
// ---------------------------------------------------------------------------
type TripStyleId = 'cultural' | 'highlands' | 'wildlife' | 'beaches' | 'family_halal';
type TripDuration = 3 | 5 | 7 | 10;

interface ItineraryDay {
  day: number;
  base: string;
  district: string;
  driveInfo: string;
  title: string;
  morning: string;
  afternoon: string;
  evening: string;
  tip: string;
}

interface TripStyleMeta {
  id: TripStyleId;
  label: string;
  summary: string;
  bestWindow: string;
  days: ItineraryDay[];
}

const TRIP_STYLES: TripStyleMeta[] = [
  {
    id: 'cultural',
    label: 'Cultural Triangle',
    summary: 'Ancient kingdoms, UNESCO rock fortresses, cave temples, and sacred heritage cities.',
    bestWindow: 'January – September · Year-Round',
    days: [
      {
        day: 1,
        base: 'Negombo / Colombo',
        district: 'Colombo',
        driveInfo: 'Arrival · 35 min via Expressway',
        title: 'Colombo Heritage & Pettah Walk',
        morning: 'Arrive at BIA Airport, settle in near Galle Face or Negombo lagoon.',
        afternoon: 'Explore Pettah’s Red Masjid, Dutch Hospital, and National Museum.',
        evening: 'Sunset promenade at Galle Face Green with hot isso wade & king coconut.',
        tip: 'Grab a local 4G/5G tourist SIM right at the BIA arrivals hall.',
      },
      {
        day: 2,
        base: 'Sigiriya & Dambulla',
        district: 'Matale',
        driveInfo: '3.5 hrs · 170 km Northeast',
        title: 'Dambulla Caves & Pidurangala Sunset',
        morning: 'Depart early for Dambulla Royal Cave Temple’s 150+ painted Buddha statues.',
        afternoon: 'Check into an eco-lodge surrounded by Sigiriya forest canopies.',
        evening: 'Climb Pidurangala Rock at 4:45 PM for panoramic views facing Sigiriya Lion Rock.',
        tip: 'Carry a small torch for the descent from Pidurangala after sunset.',
      },
      {
        day: 3,
        base: 'Sigiriya & Polonnaruwa',
        district: 'Polonnaruwa',
        driveInfo: '1 hr · 55 km East',
        title: 'Sigiriya Lion Rock & Ancient Polonnaruwa',
        morning: 'Climb Sigiriya Rock Fortress at 6:30 AM before midday heat builds.',
        afternoon: 'Cycle through Polonnaruwa’s 12th-century Gal Vihara stone sculptures and Parakrama Samudra.',
        evening: 'Traditional clay-pot village rice & curry dinner by lake breeze.',
        tip: 'Rent bicycles near Polonnaruwa museum entrance to cover the ruins easily.',
      },
      {
        day: 4,
        base: 'Anuradhapura',
        district: 'Anuradhapura',
        driveInfo: '1.5 hrs · 75 km Northwest',
        title: 'Sacred City of Anuradhapura & Mihintale',
        morning: 'Pay homage at Jaya Sri Maha Bodhi and the towering white Ruwanwelisaya Stupa.',
        afternoon: 'Visit Isurumuniya rock temple and Twin Ponds (Kuttam Pokuna).',
        evening: 'Ascend Mihintale steps as white-clad pilgrims gather at dusk.',
        tip: 'Bring thick socks — stone courtyards around stupas get hot midday.',
      },
      {
        day: 5,
        base: 'Kandy',
        district: 'Kandy',
        driveInfo: '2.5 hrs · 90 km South',
        title: 'Matale Spice Gardens & Temple of the Tooth',
        morning: 'Stop at a Matale spice garden to see fresh cinnamon, cardamom, and nutmeg.',
        afternoon: 'Stroll Royal Botanic Gardens in Peradeniya along the Mahaweli River.',
        evening: 'Attend the evening Thevava drumming ceremony at Sri Dalada Maligawa & Kandyan dance.',
        tip: 'Modest attire covering shoulders and knees is required inside the Temple.',
      },
      {
        day: 6,
        base: 'Nuwara Eliya',
        district: 'Nuwara Eliya',
        driveInfo: '2.5 hrs · 78 km Highland Ascent',
        title: 'Ramboda Falls & Ceylon Tea Estates',
        morning: 'Wind upward past Ramboda Waterfalls and terraced emerald tea slopes.',
        afternoon: 'Tour a working highland tea factory and sample single-origin Orange Pekoe.',
        evening: 'Row across Gregory Lake and enjoy warm wood-fired dinner in Little England.',
        tip: 'Pack a light sweater — evening mist drops temperatures to 14°C.',
      },
      {
        day: 7,
        base: 'Ella',
        district: 'Badulla',
        driveInfo: '3 hrs · Scenic Blue Train',
        title: 'Blue Train to Ella & Nine Arch Bridge',
        morning: 'Board the iconic Nanu Oya to Ella hill-country train through cloud forests.',
        afternoon: 'Walk to Nine Arch Bridge in Demodara for the afternoon train crossing.',
        evening: 'Café hopping along Ella town with hot Kottu Roti.',
        tip: 'Reserve 2nd-class observation seats 30 days ahead when possible.',
      },
      {
        day: 8,
        base: 'Yala / Tissamaharama',
        district: 'Hambantota',
        driveInfo: '2.5 hrs · 98 km South Descent',
        title: 'Ravana Falls & Afternoon Yala Safari',
        morning: 'Hike Little Adam’s Peak at sunrise before descending past Ravana Waterfall.',
        afternoon: 'Enter Yala National Park by 4x4 safari jeep looking for leopards and sloth bears.',
        evening: 'Relax at a lakeside safari lodge under star-filled southern skies.',
        tip: 'Book a private tracker jeep with morning 5:30 AM gate priority.',
      },
      {
        day: 9,
        base: 'Galle Fort',
        district: 'Galle',
        driveInfo: '2.5 hrs · Southern Expressway',
        title: 'Mirissa Coast & Galle Dutch Fort',
        morning: 'Morning stop at Coconut Tree Hill in Mirissa and Weligama stilt fishermen.',
        afternoon: 'Wander Galle Fort’s 17th-century coral ramparts, Pedlar Street boutiques, and lighthouse.',
        evening: 'Watch sunset from Flag Rock Bastion followed by coastal seafood.',
        tip: 'Galle Fort is completely walkable — park outside the main gate.',
      },
      {
        day: 10,
        base: 'Colombo Airport (BIA)',
        district: 'Gampaha',
        driveInfo: '2 hrs · Southern & Colombo Expressways',
        title: 'Bentota River & Smooth Departure',
        morning: 'Short Madu River mangrove boat ride in Balapitiya.',
        afternoon: 'Final Ceylon tea & batik souvenir shopping in Colombo 03/07.',
        evening: 'Expressway transfer straight to Bandaranaike International Airport.',
        tip: 'Allow 3 hours before international flight departure at BIA.',
      },
    ],
  },
  {
    id: 'highlands',
    label: 'Hill Country & Tea',
    summary: 'Misty mountain peaks, colonial tea estates, scenic train bridges, and cool waterfalls.',
    bestWindow: 'December – May · Lush Year-Round',
    days: [
      {
        day: 1,
        base: 'Kandy',
        district: 'Kandy',
        driveInfo: '3 hrs · 115 km from Colombo',
        title: 'Kandy Lake & Sacred Heritage',
        morning: 'Scenic drive or Intercity express train from Colombo Fort to Kandy.',
        afternoon: 'Explore Udawattakele Forest Reserve and the Temple of the Sacred Tooth Relic.',
        evening: 'Walk around Kandy Lake and sample warm hoppers overlooking the hills.',
        tip: 'Try the morning Intercity train leaving Colombo Fort around 7:00 AM.',
      },
      {
        day: 2,
        base: 'Hatton / Dickoya',
        district: 'Nuwara Eliya',
        driveInfo: '2.5 hrs · 80 km into Tea Country',
        title: 'Castlereagh Reservoir & Tea Planter Trails',
        morning: 'Drive along the winding mountain bends beside Castlereagh Reservoir.',
        afternoon: 'Guided walk through centuries-old tea fields and artisan plucking demonstrations.',
        evening: 'High-tea tasting on a heritage bungalow verandah.',
        tip: 'Book a planter’s bungalow stay along Hatton or Bogawantalawa Valley.',
      },
      {
        day: 3,
        base: 'Nallathanniya (Adam’s Peak)',
        district: 'Nuwara Eliya',
        driveInfo: '1 hr · 32 km',
        title: 'Sri Pada (Adam’s Peak) Sunrise Climb or Laxapana',
        morning: 'Climb Sri Pada steps for dawn (Dec–May) or visit Laxapana & Aberdeen Waterfalls.',
        afternoon: 'Rest legs with warm herbal steam bath and mountain tea.',
        evening: 'Cozy fireside dinner overlooking misty valleys.',
        tip: 'On non-pilgrimage months (Jun–Nov), explore Horton Plains instead.',
      },
      {
        day: 4,
        base: 'Nuwara Eliya',
        district: 'Nuwara Eliya',
        driveInfo: '1.5 hrs · 48 km',
        title: 'Horton Plains & World’s End',
        morning: 'Enter Horton Plains National Park at 6:00 AM for the 9 km loop to World’s End drop.',
        afternoon: 'Visit Ambewela dairy farms, Hakgala Botanical Garden, and Victoria Park.',
        evening: 'Visit the red-brick 1894 Post Office and Gregory Lake boardwalk.',
        tip: 'Reach World’s End before 9:00 AM before valley clouds rise.',
      },
      {
        day: 5,
        base: 'Haputale',
        district: 'Badulla',
        driveInfo: '1.5 hrs · 44 km Ridge Road',
        title: 'Lipton’s Seat & Dambatenne Tea Factory',
        morning: 'Tuk-tuk ride up to Lipton’s Seat viewpoint overlooking five provinces.',
        afternoon: 'Tour Sir Thomas Lipton’s original 1890 Dambatenne Tea Factory.',
        evening: 'Quiet cliffside sunset from Haputale ridge.',
        tip: 'Arrive at Lipton’s Seat by 7:30 AM for crystal-clear panoramic views.',
      },
      {
        day: 6,
        base: 'Ella',
        district: 'Badulla',
        driveInfo: '1 hr · 26 km Rail/Road',
        title: 'Ella Rock & Nine Arch Bridge',
        morning: 'Guided hike up Ella Rock through eucalyptus woods and tea terraces.',
        afternoon: 'Watch the blue train cross the Nine Arch Bridge surrounded by jungle.',
        evening: 'Cooking class learning Sri Lankan chicken curry, dhal & coconut roti.',
        tip: 'Wear grippy shoes for Ella Rock morning trails.',
      },
      {
        day: 7,
        base: 'Badulla / Ella',
        district: 'Badulla',
        driveInfo: '45 min · 18 km',
        title: 'Diyaluma Waterfall Infinity Pools',
        morning: 'Swim at Sri Lanka’s second-tallest waterfall, Upper Diyaluma natural rock pools.',
        afternoon: 'Visit historic Bogoda Wooden Bridge or Dunhinda Waterfall near Badulla.',
        evening: 'Relax with fresh highland strawberry desserts and Ceylon spice tea.',
        tip: 'Hire a local village guide from Koslanda to reach Upper Diyaluma safely.',
      },
      {
        day: 8,
        base: 'Knuckles / Riverston',
        district: 'Matale',
        driveInfo: '3.5 hrs · Cloud Forest Loop',
        title: 'Knuckles Mountain Range & Mini World’s End',
        morning: 'Cross winding 18-hairpin passes toward Riverston & Sera Ella Falls.',
        afternoon: 'Trek through UNESCO-protected Knuckles cloud forest biodiversity trails.',
        evening: 'Stargazing in tranquil mountain eco-cabins.',
        tip: 'Leech socks are handy during rainy highland months.',
      },
      {
        day: 9,
        base: 'Kithulgala',
        district: 'Kegalle',
        driveInfo: '3 hrs · Kelani River Valley',
        title: 'White-Water Rafting & Belilena Cave',
        morning: 'Grade 3 white-water rafting down the rushing Kelani River.',
        afternoon: 'Canyoning and waterfall abseiling through lush rainforest gorges.',
        evening: 'Riverbank camp dinner listening to forest rapids.',
        tip: 'Kithulgala makes an ideal active stopover halfway back to Colombo.',
      },
      {
        day: 10,
        base: 'Colombo',
        district: 'Colombo',
        driveInfo: '2.5 hrs · 92 km West',
        title: 'Colombo Tea Lounges & Departure',
        morning: 'Drive down from the foothills back to Colombo.',
        afternoon: 'Pick up single-estate Ceylon Tea tins at Dilmah t-Lounge or Pettah spice markets.',
        evening: 'Sunset tea & farewell coastal walk.',
        tip: 'Check airline liquid limits for spice oils before airport check-in.',
      },
    ],
  },
  {
    id: 'wildlife',
    label: 'Wildlife & Safari',
    summary: 'Wild elephants, Yala & Wilpattu leopards, Sinharaja rainforest, and blue whales.',
    bestWindow: 'February – October · Dual-Coast Safari',
    days: [
      {
        day: 1,
        base: 'Wilpattu',
        district: 'Puttalam',
        driveInfo: '3.5 hrs · 175 km North',
        title: 'Wilpattu Leopard & Villu Lakes',
        morning: 'Head north from Colombo toward Sri Lanka’s largest national park.',
        afternoon: 'Afternoon safari through Wilpattu’s tranquil natural sand-rimmed lakes (villus).',
        evening: 'Glamping near park border with nocturnal wildlife sounds.',
        tip: 'Wilpattu offers quieter, crowd-free leopard & sloth bear sightings.',
      },
      {
        day: 2,
        base: 'Minneriya / Habarana',
        district: 'Polonnaruwa',
        driveInfo: '2 hrs · 95 km East',
        title: '“The Gathering” of Wild Elephants',
        morning: 'Relax by Habarana lakes watching endemic hornbills and kingfishers.',
        afternoon: 'Jeep safari into Minneriya or Kaudulla to witness huge elephant herds.',
        evening: 'Night walk along jungle buffer zone trails.',
        tip: 'July–October brings up to 300 elephants together at Minneriya tank.',
      },
      {
        day: 3,
        base: 'Udawalawe',
        district: 'Ratnapura',
        driveInfo: '4.5 hrs · Southward Scenic Drive',
        title: 'Udawalawe Elephant Transit & Safari',
        morning: 'Travel south across central valleys toward Udawalawe Reservoir.',
        afternoon: 'Visit the Elephant Transit Home feeding session and 3-hour park safari.',
        evening: 'Dinner at a rustic riverside tented camp.',
        tip: 'Udawalawe guarantees wild elephant sightings year-round.',
      },
      {
        day: 4,
        base: 'Yala',
        district: 'Hambantota',
        driveInfo: '1.5 hrs · 68 km Southeast',
        title: 'Yala Block 1 & Block 5 Big Cats',
        morning: 'Sunrise 5:30 AM entry into Yala looking for Sri Lankan leopards on granite rocks.',
        afternoon: 'Spot painted storks, mugger crocodiles, and spotted deer near coastal lagoons.',
        evening: 'Campfire seafood grill along Palatupana dunes.',
        tip: 'Full-day safaris reach deeper watering holes after morning crowds leave.',
      },
      {
        day: 5,
        base: 'Mirissa',
        district: 'Matara',
        driveInfo: '2 hrs · 115 km West',
        title: 'Blue Whales & Spinner Dolphins',
        morning: '6:30 AM ethical whale-watching vessel off Dondra Point (Nov–Apr).',
        afternoon: 'Snorkel with green sea turtles along Polhena or Mirissa reef.',
        evening: 'Fresh grilled red snapper right on Mirissa beach.',
        tip: 'May–Oct shift whale watching to Trincomalee on the East Coast.',
      },
      {
        day: 6,
        base: 'Sinharaja Rainforest',
        district: 'Ratnapura',
        driveInfo: '2 hrs · 85 km Inland',
        title: 'UNESCO Sinharaja Endemic Birding',
        morning: 'Guided trek into primary lowland rainforest with a certified naturalist.',
        afternoon: 'Spot vibrant Sri Lanka blue magpies, purple-faced langurs, and giant waterfalls.',
        evening: 'Organic village meal inside rainforest eco-cabins.',
        tip: 'Book a registered Sinharaja guide at Kudawa or Deniyaya entrance.',
      },
      {
        day: 7,
        base: 'Bundala / Kalametiya',
        district: 'Hambantota',
        driveInfo: '1.5 hrs · Wetland Lagoons',
        title: 'Flamingo Wetlands & Sea Turtle Sanctuary',
        morning: 'Dawn canoe glide through Kalametiya mangrove bird sanctuary.',
        afternoon: 'Observe migratory flamingos and pelicans across Bundala wetlands.',
        evening: 'Night turtle nesting conservation watch at Rekawa Beach.',
        tip: 'Never use flash photography around nesting sea turtles at night.',
      },
      {
        day: 8,
        base: 'Kumana',
        district: 'Ampara',
        driveInfo: '3 hrs · East Coast Safari',
        title: 'Kumana Bird Sanctuary & Okanda Coast',
        morning: 'Explore wild remote beaches and coastal cliffs near Panama & Okanda.',
        afternoon: 'Safari through Kumana mangrove swamps famed for black-necked storks and bears.',
        evening: 'Relax under pristine East Coast skies.',
        tip: 'Carry extra water and snacks — Kumana is wonderfully remote.',
      },
      {
        day: 9,
        base: 'Gal Oya',
        district: 'Ampara',
        driveInfo: '2 hrs · 85 km',
        title: 'Boat Safari with Swimming Elephants',
        morning: 'Rare boat safari across Senanayake Samudraya where elephants swim between islands.',
        afternoon: 'Nature walk with local Vedda forest guides.',
        evening: 'Stargazing around Gal Oya lodge.',
        tip: 'Gal Oya is the only park in Sri Lanka offering boat safaris.',
      },
      {
        day: 10,
        base: 'Colombo',
        district: 'Colombo',
        driveInfo: '5 hrs · Return Transfer',
        title: 'Beddagana Wetland Park & Departure',
        morning: 'Scenic drive back toward Colombo via expressways.',
        afternoon: 'Stroll Beddagana Wetland boardwalk in Kotte for urban birdlife.',
        evening: 'Transfer to BIA airport.',
        tip: 'Pair wildlife parks with reusable water bottles to keep parks plastic-free.',
      },
    ],
  },
  {
    id: 'beaches',
    label: 'South & East Beaches',
    summary: 'Golden surf bays, historic Galle Fort, coral snorkeling lagoons, and sunset beaches.',
    bestWindow: 'Nov–Apr (South/West) · May–Sep (East)',
    days: [
      {
        day: 1,
        base: 'Bentota / Ahungalla',
        district: 'Galle',
        driveInfo: '1.5 hrs · Southern Expressway',
        title: 'Golden Sands & Madu River Mangroves',
        morning: 'Cruise down the Southern Expressway straight to palm-fringed Bentota.',
        afternoon: 'Boat ride through Madu Ganga mangrove tunnels and cinnamon island.',
        evening: 'Walk barefoot along wide golden sandbars at sunset.',
        tip: 'Bentota is great for calm lagoon jet-skiing and paddleboarding.',
      },
      {
        day: 2,
        base: 'Hikkaduwa & Galle Fort',
        district: 'Galle',
        driveInfo: '45 min · Coastal Road',
        title: 'Coral Reefs & Galle Dutch Fort',
        morning: 'Glass-bottom boat or snorkel over Hikkaduwa Marine Sanctuary.',
        afternoon: 'Check into a heritage boutique villa inside walled Galle Fort.',
        evening: 'Dine along cobblestone streets inside the fort after lighthouse sunset.',
        tip: 'Visit Galle’s Maritime Museum and Rampart Walk at golden hour.',
      },
      {
        day: 3,
        base: 'Weligama & Ahangama',
        district: 'Matara',
        driveInfo: '35 min · 25 km East',
        title: 'Beginner Surf Lessons & Beach Cafes',
        morning: 'Catch gentle rolling beginner waves on Weligama’s sandy bay.',
        afternoon: 'Relax at palm-shaded beach clubs along Kabalana and Midigama.',
        evening: 'Wood-fired pizza or fresh grilled prawns overlooking the surf.',
        tip: 'Rent boards right on Weligama beach — instructors are super welcoming.',
      },
      {
        day: 4,
        base: 'Mirissa & Hiriketiya',
        district: 'Matara',
        driveInfo: '45 min · 35 km',
        title: 'Secret Beach & Horseshoe Bay Hiriketiya',
        morning: 'Photograph Mirissa Coconut Tree Hill at sunrise before crowds arrive.',
        afternoon: 'Swim and surf inside the sheltered horseshoe cove at Hiriketiya.',
        evening: 'Acoustic music & lantern-lit seafood along the bay.',
        tip: 'Hiriketiya suits both beginners on the inside bay and pros on the reef break.',
      },
      {
        day: 5,
        base: 'Tangalle',
        district: 'Hambantota',
        driveInfo: '35 min · 22 km',
        title: 'Goyambokka & Silent Lagoon',
        morning: 'Kayak tranquil mangrove channels around Tangalle’s Goyambokka cove.',
        afternoon: 'Visit Mulgirigala Rock Temple rising above tropical palms.',
        evening: 'Fresh coconut curry dinner on uncrowded Tangalle beaches.',
        tip: 'Check wave currents before swimming on open Tangalle stretches.',
      },
      {
        day: 6,
        base: 'Arugam Bay',
        district: 'Ampara',
        driveInfo: '3.5 hrs · Eastward Coast',
        title: 'World-Famous Right-Hand Point Breaks',
        morning: 'Arrive in laid-back Arugam Bay (best May–October).',
        afternoon: 'Surf Main Point, Peanut Farm, or take a Pottuvil Lagoon mangrove safari.',
        evening: 'Watch surfers carve dusk waves from sandy beach shacks.',
        tip: 'Catch dawn swells at Elephant Rock for uncrowded waves.',
      },
      {
        day: 7,
        base: 'Pasikudah',
        district: 'Batticaloa',
        driveInfo: '2.5 hrs · North Coast',
        title: 'Shallow Turquoise Bay & Kalkudah',
        morning: 'Wade hundreds of meters into Pasikudah’s waist-deep crystal-clear lagoon.',
        afternoon: 'Sailing, reef snorkeling, and visiting Batticaloa’s singing-fish lagoon.',
        evening: 'Fresh lagoon prawns under palm silhouettes.',
        tip: 'Pasikudah is one of the calmest swimming beaches in Asia for kids.',
      },
      {
        day: 8,
        base: 'Trincomalee & Nilaveli',
        district: 'Trincomalee',
        driveInfo: '2 hrs · 115 km North',
        title: 'Pigeon Island Marine Park & Koneswaram',
        morning: '15-minute speedboat to Pigeon Island to snorkel beside blacktip reef sharks and corals.',
        afternoon: 'Visit cliff-top Thirukoneswaram Kovil perched above Swami Rock.',
        evening: 'Stroll powdery white sands along Uppuveli & Nilaveli.',
        tip: 'Bring reef-safe sunscreen to protect Pigeon Island corals.',
      },
      {
        day: 9,
        base: 'Kalpitiya',
        district: 'Puttalam',
        driveInfo: '3.5 hrs · West Lagoon',
        title: 'Dolphin Pods & Kitesurfing Lagoons',
        morning: 'Spot hundreds of spinner dolphins leaping offshore (Nov–Apr).',
        afternoon: 'Try flat-water kitesurfing across Kalpitiya Lagoon or visit Bar Reef.',
        evening: 'Sunset over sandbars where river meets Indian Ocean.',
        tip: 'Kalpitiya has consistent trade winds both May–Oct and Dec–Mar.',
      },
      {
        day: 10,
        base: 'Negombo',
        district: 'Gampaha',
        driveInfo: '2.5 hrs · Coastal Return',
        title: 'Lagoon Catamarans & Airport Convenience',
        morning: 'Watch traditional wooden outrigger oruva sails glide out at Negombo.',
        afternoon: 'Pick up fresh spices & beachwear, 20 minutes from BIA Airport.',
        evening: 'Stress-free check-in for your flight.',
        tip: 'Negombo is only 15–20 minutes from Bandaranaike International Airport.',
      },
    ],
  },
  {
    id: 'family_halal',
    label: 'Family & Halal-Friendly',
    summary: 'Relaxed pacing, famous Masjids, halal dining hubs, kid-friendly beaches, and scenic parks.',
    bestWindow: 'Year-Round · Smooth Highways',
    days: [
      {
        day: 1,
        base: 'Colombo',
        district: 'Colombo',
        driveInfo: '35 min · BIA Airport Express',
        title: 'Red Masjid, Galle Face & Halal Food Tour',
        morning: 'Check into a family suite in Colombo 03/04 near Marine Drive.',
        afternoon: 'Visit historic Jami Ul-Alfar (Red Masjid) and bustling Pettah markets.',
        evening: 'Family dinner with sizzling beef kottu, biryani, and watalappan.',
        tip: 'Colombo 03, 04 & Bambalapitiya offer dozens of top halal family restaurants.',
      },
      {
        day: 2,
        base: 'Beruwala & Bentota',
        district: 'Kalutara',
        driveInfo: '1 hr 15 min · Southern Expressway',
        title: 'Ketchimale Mosque & Calm River Cruise',
        morning: 'Visit historic coastal Ketchimale Masjid perched on Beruwala headland.',
        afternoon: 'Gentle mangrove river boat safari and baby sea turtle hatchery visit.',
        evening: 'Safe shallow swimming at calm Bentota family resorts.',
        tip: 'Beruwala has rich Arab-Ceylonese heritage dating back over 1,000 years.',
      },
      {
        day: 3,
        base: 'Kandy',
        district: 'Kandy',
        driveInfo: '3 hrs · Scenic Expressway & Hills',
        title: 'Pinnawala, Meera Makkam Mosque & Peradeniya',
        morning: 'Stop in Pinnawala to watch elephant herds bathe in the Ma Oya River.',
        afternoon: 'Picnic among giant bamboo groves at Peradeniya Royal Botanic Gardens.',
        evening: 'Visit Kandy’s iconic Meera Makkam Mosque & enjoy family-friendly dining.',
        tip: 'Ask for private family villas with kitchens or halal meal prep in Kandy.',
      },
      {
        day: 4,
        base: 'Nuwara Eliya',
        district: 'Nuwara Eliya',
        driveInfo: '2.5 hrs · Cool Highlands',
        title: 'Strawberry Farms, Lake Boats & Tea',
        morning: 'Drive past misty Ramboda Falls and pick fresh highland strawberries.',
        afternoon: 'Pedal swan boats across Gregory Lake and pony rides for kids.',
        evening: 'Warm biryani & hot Ceylon ginger tea in cool mountain air.',
        tip: 'Rent a spacious family van with driver for relaxed hill stops.',
      },
      {
        day: 5,
        base: 'Galle & Unawatuna',
        district: 'Galle',
        driveInfo: '4 hrs · Expressway South',
        title: 'Galle Fort Ramparts & Calm Jungle Beach',
        morning: 'Cruise smoothly back down to the southern coast via highway.',
        afternoon: 'Stroll Galle Fort lighthouse, visit Meera Mosque inside the fort, and enjoy gelato.',
        evening: 'Relax at sheltered family coves along Unawatuna or Dalawella.',
        tip: 'Dalawella’s natural reef rock pool is calm and ideal for children.',
      },
      {
        day: 6,
        base: 'Udawalawe',
        district: 'Ratnapura',
        driveInfo: '2 hrs · Smooth Southern Route',
        title: 'Baby Elephant Feeding & Gentle Safari',
        morning: 'Watch rescued calves fed milk at the Udawalawe Elephant Transit Home.',
        afternoon: 'Comfortable afternoon 4x4 safari spotting herds beside wide open lakes.',
        evening: 'Family poolside dinner in lush garden surroundings.',
        tip: 'Udawalawe is flat and easy — perfect for both kids and grandparents.',
      },
      {
        day: 7,
        base: 'Ella',
        district: 'Badulla',
        driveInfo: '2 hrs · Mountain Climb',
        title: 'Nine Arch Bridge & Waterfall Views',
        morning: 'Photo stop at Ravana Falls and gentle walk to Nine Arch Bridge.',
        afternoon: 'Short family walk up Little Adam’s Peak (35–45 mins easy steps).',
        evening: 'Try flying fox zip-line or cozy family cafe dinner in Ella town.',
        tip: 'Morning train rides between Ella and Demodara take only 15 minutes for kids!',
      },
      {
        day: 8,
        base: 'Pasikudah',
        district: 'Batticaloa',
        driveInfo: '3.5 hrs · East Coast Bay',
        title: 'Kattankudy Heritage & Shallow Turquoise Sea',
        morning: 'Drive east to calm, shallow Pasikudah lagoon beaches.',
        afternoon: 'Visit Kattankudy Grand Mosque & Heritage Museum showcasing East Coast history.',
        evening: 'Freshly grilled lagoon seafood with family on the sand.',
        tip: 'Pasikudah offers lifeguarded, crystal-clear shallow water all summer.',
      },
      {
        day: 9,
        base: 'Dambulla / Pinnawala',
        district: 'Matale',
        driveInfo: '2.5 hrs · Central Return',
        title: 'Spice Gardens & Village Craft Workshops',
        morning: 'Explore traditional Sri Lankan brass, woodcarving, and spice gardens.',
        afternoon: 'Hands-on pottery or handloom batik workshop for kids.',
        evening: 'Relaxed garden resort night before heading to Colombo.',
        tip: 'Pre-order local Sri Lankan sweetmeats like Dodol and Aluwa for gifts.',
      },
      {
        day: 10,
        base: 'Colombo / Airport',
        district: 'Colombo',
        driveInfo: '2.5 hrs · Airport Link',
        title: 'One Galle Face Shopping & Easy Departure',
        morning: 'Last-minute souvenir & Ceylon Tea shopping at One Galle Face Mall.',
        afternoon: 'Enjoy fresh faluda and biryani near Bambalapitiya before airport drive.',
        evening: 'Smooth 35-minute expressway trip to BIA Airport.',
        tip: 'Keep a spare bag handy for spices, tea tins, and ceramic crafts.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// 2. Sri Lankan Cuisine & Street Food Data
// ---------------------------------------------------------------------------
type FoodFilter = 'all' | 'street' | 'curry' | 'breakfast' | 'sweet_drink';

interface SriLankanDish {
  id: string;
  name: string;
  localName: string;
  category: Exclude<FoodFilter, 'all'>;
  categoryLabel: string;
  spiceLevel: 'Mild' | 'Medium' | 'Fiery';
  priceLkr: string;
  dietary: string;
  image: string;
  bestCities: string[];
  description: string;
  howToOrder: string;
}

const SRI_LANKAN_DISHES: SriLankanDish[] = [
  {
    id: 'kottu-roti',
    name: 'Kottu Roti',
    localName: 'කොත්තු රොටි / கொத்து ரொட்டி',
    category: 'street',
    categoryLabel: 'Iconic Night Street Food',
    spiceLevel: 'Medium',
    priceLkr: 'Rs. 650 – 1,400',
    dietary: 'Halal & Veg options widely available',
    image: kottuRotiImg,
    bestCities: ['Colombo (Pettah & Dehiwala)', 'Kandy', 'Galle'],
    description:
      'Sri Lanka’s rhythmic street classic: flaky flatbread chopped rhythmically with twin metal blades on a scorching griddle alongside spiced curry gravy, egg, leeks, carrots, and roast chicken, beef, or cheese.',
    howToOrder: 'Ask for Chicken Cheese Kottu or Roast Chicken Kottu with extra curry hodi on the side.',
  },
  {
    id: 'egg-hoppers',
    name: 'Egg Hoppers & Pol Sambol',
    localName: 'බිත්තර ආප්ප / முட்டை அப்பம்',
    category: 'breakfast',
    categoryLabel: 'Breakfast & Dinner Classic',
    spiceLevel: 'Medium',
    priceLkr: 'Rs. 120 – 250 per hopper',
    dietary: 'Gluten-Free · Vegetarian (Plain Hopper)',
    image: eggHoppersImg,
    bestCities: ['Colombo 03–07', 'Galle Fort', 'Negombo'],
    description:
      'Paper-thin crispy fermented rice-flour & coconut-milk bowls with soft steamed centers, cradling a golden egg and paired with zesty red coconut Pol Sambol, sweet caramelized Seeni Sambol, and spicy Lunu Miris.',
    howToOrder: 'Order 2 Plain Hoppers + 1 Egg Hopper per person with Lunu Miris and Katta Sambol.',
  },
  {
    id: 'jaffna-crab',
    name: 'Jaffna Crab Curry & Rice',
    localName: 'யாழ்ப்பாண நண்டு கறி',
    category: 'curry',
    categoryLabel: 'Northern Culinary Treasure',
    spiceLevel: 'Fiery',
    priceLkr: 'Rs. 2,800 – 6,500',
    dietary: 'Seafood · Halal-friendly kitchens',
    image: jaffnaCrabImg,
    bestCities: ['Jaffna', 'Colombo (Ministry / Mount Lavinia)', 'Trincomalee'],
    description:
      'Mud crabs simmered slowly in roasted Jaffna curry powder, drumstick leaves (murunga), tamarind, fennel, and rich coconut milk inside earthenware clay pots—served alongside steamed red rice, creamy parippu dhal, and crispy papadam.',
    howToOrder: 'Pair with Murunga leaves curry and crispy roasted papadam to balance the spice.',
  },
  {
    id: 'king-coconut-watalappan',
    name: 'Thambili, Ceylon Tea & Watalappan',
    localName: 'තැඹිලි · වටලප්පන් · வட்டிலப்பம்',
    category: 'sweet_drink',
    categoryLabel: 'Island Refreshments & Dessert',
    spiceLevel: 'Mild',
    priceLkr: 'Rs. 200 – 650',
    dietary: 'Halal · Dairy-Free (Thambili)',
    image: kingCoconutTeaImg,
    bestCities: ['Islandwide Roadsides', 'Nuwara Eliya', 'Beruwala & Colombo'],
    description:
      'Chilled golden-orange King Coconut electrolyte water straight from the shell, high-grown Nuwara Eliya Ceylon Tea with warm cinnamon, and silky steamed Watalappan custard sweetened with kithul palm jaggery, cardamom, nutmeg, and roasted cashews.',
    howToOrder: 'Stop at any bright orange roadside Thambili stand and ask the vendor to scoop the tender pulp too.',
  },
  {
    id: 'lamprais',
    name: 'Banana-Leaf Lamprais',
    localName: 'ලම්ප්‍රයිස්',
    category: 'curry',
    categoryLabel: 'Colombo Burgher Heritage',
    spiceLevel: 'Medium',
    priceLkr: 'Rs. 1,400 – 2,400',
    dietary: 'Meat or Vegetarian parcels',
    image: gourmetFoodsImg,
    bestCities: ['Colombo (Wellawatte & Cinnamon Gardens)', 'Galle Fort', 'Kandy'],
    description:
      'A fragrant heritage parcel of stock-cooked samba rice baked in wilted banana leaf together with three-meat curry, crispy brinjal moju (eggplant pickle), ash plantain fry, frikkadels (spiced meatballs), and blachan prawn paste.',
    howToOrder: 'Best enjoyed warm at lunch before daily bakery batches sell out by 2:00 PM.',
  },
  {
    id: 'ceylon-tea-spices',
    name: 'Kiribath, String Hoppers & Spices',
    localName: 'කිරිබත් / இடியாப்பம்',
    category: 'breakfast',
    categoryLabel: 'Festive & Morning Tradition',
    spiceLevel: 'Mild',
    priceLkr: 'Rs. 350 – 750',
    dietary: 'Vegetarian · Traditional Breakfast',
    image: ceylonTeaSpicesImg,
    bestCities: ['Kandy', 'Matale', 'Colombo', 'Galle'],
    description:
      'Diamond-cut coconut Milk Rice (Kiribath) served on New Year and special mornings with fiery chili-onion Lunu Miris, or delicate steamed String Hoppers (Idiyappam) soaked in golden coconut kiri hodi gravy and potato curry.',
    howToOrder: 'Look for local morning "bath kade" cafes serving fresh String Hoppers from 6:30–9:30 AM.',
  },
];

// ---------------------------------------------------------------------------
// 3. All 9 Provinces & 25 Districts of Sri Lanka
// ---------------------------------------------------------------------------
interface DistrictInfo {
  name: string;
  province: string;
  fromColombo: string;
  highlights: string;
  specialty: string;
  bestWindow: string;
  marketplaceQuery: string;
}

const PROVINCE_NAMES = [
  'All Provinces',
  'Western',
  'Central',
  'Southern',
  'Northern',
  'Eastern',
  'North Western',
  'North Central',
  'Uva',
  'Sabaragamuwa',
] as const;

const SRI_LANKA_DISTRICTS_DATA: DistrictInfo[] = [
  // Western
  { name: 'Colombo', province: 'Western', fromColombo: '0 km · Capital Hub', highlights: 'Lotus Tower, Red Masjid, Galle Face Green, Gangaramaya & Port City', specialty: 'Kottu Roti, Lamprais, Pettah Spice Markets & Shopping', bestWindow: 'Dec – Mar · Year-Round', marketplaceQuery: 'Colombo' },
  { name: 'Gampaha', province: 'Western', fromColombo: '35 km · 45 min', highlights: 'Negombo Lagoon, Dutch Canal, BIA Airport & Henarathgoda Botanic Garden', specialty: 'Fresh Lagoon Seafood, Catamaran Sails & Cashews', bestWindow: 'Nov – Apr', marketplaceQuery: 'Negombo' },
  { name: 'Kalutara', province: 'Western', fromColombo: '44 km · 1 hr', highlights: 'Kalutara Bodhiya, Richmond Castle, Beruwala Lighthouse & Ketchimale Mosque', specialty: 'Mangosteen Harvest, Coastal Resorts & River Cruises', bestWindow: 'Nov – Apr', marketplaceQuery: 'Kalutara' },
  // Central
  { name: 'Kandy', province: 'Central', fromColombo: '115 km · 3 hrs', highlights: 'Temple of the Sacred Tooth Relic, Peradeniya Botanic Gardens & Kandy Lake', specialty: 'Kandyan Crafts, Brassware, Spices & Esala Perahera', bestWindow: 'Dec – Apr · Aug Perahera', marketplaceQuery: 'Kandy' },
  { name: 'Matale', province: 'Central', fromColombo: '142 km · 3.5 hrs', highlights: 'Sigiriya Lion Rock, Dambulla Cave Temple, Riverston & Knuckles Range', specialty: 'Ceylon Pepper, Cardamom, Cloves & Eco-Lodges', bestWindow: 'Jan – Sep', marketplaceQuery: 'Sigiriya' },
  { name: 'Nuwara Eliya', province: 'Central', fromColombo: '165 km · 4.5 hrs', highlights: 'Horton Plains World’s End, Gregory Lake, Ramboda Falls & Tea Estates', specialty: 'Single-Origin Highland Ceylon Tea & Fresh Strawberries', bestWindow: 'Dec – May', marketplaceQuery: 'Nuwara Eliya' },
  // Southern
  { name: 'Galle', province: 'Southern', fromColombo: '125 km · 1.5 hrs (E01)', highlights: 'UNESCO Galle Dutch Fort, Unawatuna, Hikkaduwa Reef & Bentota', specialty: 'Beeralu Lace, Boutique Villas & Southern Prawns', bestWindow: 'Nov – Apr', marketplaceQuery: 'Galle' },
  { name: 'Matara', province: 'Southern', fromColombo: '160 km · 2 hrs (E01)', highlights: 'Mirissa Whale Watching, Weligama Surf Bay, Dondra Lighthouse & Paravi Duwa', specialty: 'Blue Whales, Beginner Surf Breaks & Southern Curd', bestWindow: 'Nov – Apr', marketplaceQuery: 'Mirissa' },
  { name: 'Hambantota', province: 'Southern', fromColombo: '240 km · 3 hrs (E01)', highlights: 'Yala National Park, Bundala Flamingos, Tangalle Coves & Ridiyagama Safari', specialty: 'Leopard Safaris, Buffalo Curd & Treacle, Salt Pans', bestWindow: 'Feb – Jul', marketplaceQuery: 'Yala' },
  // Northern
  { name: 'Jaffna', province: 'Northern', fromColombo: '398 km · 6.5 hrs / Rail', highlights: 'Nallur Kandaswamy Kovil, Jaffna Fort, Casuarina Beach & Delft Wild Ponies', specialty: 'Jaffna Crab Curry, Palmyrah Jaggery, Sweet Mangoes & Rio Ice Cream', bestWindow: 'Jan – Sep', marketplaceQuery: 'Jaffna' },
  { name: 'Kilinochchi', province: 'Northern', fromColombo: '330 km · 5.5 hrs', highlights: 'Iranamadu Tank, Elephant Pass Causeway & Northern Agricultural Plains', specialty: 'Northern Palmyrah Handicrafts & Fresh Farm Produce', bestWindow: 'Feb – Sep', marketplaceQuery: 'Kilinochchi' },
  { name: 'Mannar', province: 'Northern', fromColombo: '310 km · 5 hrs', highlights: 'Our Lady of Madhu Shrine, Adam’s Bridge Sandbars, Giant Baobab Tree & Flamingos', specialty: 'Dry-Zone Migratory Birds, Baobab Trees & Pearl Island History', bestWindow: 'Dec – Apr', marketplaceQuery: 'Mannar' },
  { name: 'Mullaitivu', province: 'Northern', fromColombo: '360 km · 6 hrs', highlights: 'Nanthi Kadal Lagoon, Nayaru Coast & Quiet Northern Beaches', specialty: 'Lagoon Crab, Fresh Sea Catch & Unspoiled Coastlines', bestWindow: 'May – Sep', marketplaceQuery: 'Mullaitivu' },
  { name: 'Vavuniya', province: 'Northern', fromColombo: '255 km · 4.5 hrs', highlights: 'Vavuniya Tank, Madukanda Vihara & Gateway to Northern Sri Lanka', specialty: 'Northern Junction Markets, Fresh Produce & Heritage Shrines', bestWindow: 'Feb – Sep', marketplaceQuery: 'Vavuniya' },
  // Eastern
  { name: 'Trincomalee', province: 'Eastern', fromColombo: '265 km · 5 hrs', highlights: 'Nilaveli & Uppuveli Beaches, Pigeon Island Snorkeling, Koneswaram Kovil & Fort Frederick', specialty: 'Deep Natural Harbor, Coral Reefs & East Coast Whale Watching', bestWindow: 'May – Oct', marketplaceQuery: 'Trincomalee' },
  { name: 'Batticaloa', province: 'Eastern', fromColombo: '315 km · 5.5 hrs', highlights: 'Pasikudah Lagoon, Kallady Singing-Fish Bridge, Batticaloa Fort & Kattankudy', specialty: 'Calm Turquoise Swimming Bays & Lagoon Seafood', bestWindow: 'May – Oct', marketplaceQuery: 'Pasikudah' },
  { name: 'Ampara', province: 'Eastern', fromColombo: '330 km · 6 hrs', highlights: 'Arugam Bay Surf Point, Kumana Bird Sanctuary, Gal Oya Boat Safari & Muhudu Maha Viharaya', specialty: 'World-Class Surfing Swells & Swimming Elephants', bestWindow: 'May – Oct', marketplaceQuery: 'Arugam Bay' },
  // North Western
  { name: 'Kurunegala', province: 'North Western', fromColombo: '94 km · 2 hrs', highlights: 'Athugala Elephant Rock, Yapahuwa Rock Fortress, Panduwasnuwara & Ridigama', specialty: 'Coconut Triangle Estates & Ancient Royal Citadels', bestWindow: 'Jan – Sep', marketplaceQuery: 'Kurunegala' },
  { name: 'Puttalam', province: 'North Western', fromColombo: '135 km · 2.5 hrs', highlights: 'Wilpattu National Park, Kalpitiya Dolphins, Kitesurfing Lagoon & Munneswaram Kovil', specialty: 'Kitesurfing Trade Winds, Spinner Dolphins & Salt Lagoons', bestWindow: 'Dec – Apr · May – Sep', marketplaceQuery: 'Kalpitiya' },
  // North Central
  { name: 'Anuradhapura', province: 'North Central', fromColombo: '205 km · 4 hrs', highlights: 'Sacred Ruwanwelisaya, Sri Maha Bodhi, Mihintale, Abhayagiri & Wilpattu East', specialty: '2,300-Year UNESCO Ruins, Ancient Tank Irrigation & Lotus Ponds', bestWindow: 'Feb – Sep', marketplaceQuery: 'Anuradhapura' },
  { name: 'Polonnaruwa', province: 'North Central', fromColombo: '220 km · 4.5 hrs', highlights: 'Polonnaruwa Ancient City, Gal Vihara, Minneriya Elephant Gathering & Somawathiya', specialty: '12th-Century Royal Ruins, Rice Bowl Lakes & Wild Elephants', bestWindow: 'May – Oct', marketplaceQuery: 'Polonnaruwa' },
  // Uva
  { name: 'Badulla', province: 'Uva', fromColombo: '225 km · 5.5 hrs', highlights: 'Ella Rock, Nine Arch Bridge, Dunhinda & Diyaluma Falls, Lipton’s Seat & Muthiyangana', specialty: 'Uva Highland Tea, Scenic Blue Train & Mountain Eco-Villas', bestWindow: 'Jan – May · Jul – Sep', marketplaceQuery: 'Ella' },
  { name: 'Monaragala', province: 'Uva', fromColombo: '260 km · 5 hrs', highlights: 'Kataragama Sacred City, Buduruwagala Cliff Buddhas, Maligawila & Yala North', specialty: 'Sacred Multi-Faith Pilgrimages & Ancient Monolithic Carvings', bestWindow: 'Feb – Sep', marketplaceQuery: 'Kataragama' },
  // Sabaragamuwa
  { name: 'Ratnapura', province: 'Sabaragamuwa', fromColombo: '100 km · 2.5 hrs', highlights: 'Sinharaja Rainforest, Udawalawe National Park, Gem City Mines & Maha Saman Devalaya', specialty: 'Royal Blue Ceylon Sapphires, Gem Markets & Rainforest Trails', bestWindow: 'Dec – Apr · Aug – Sep', marketplaceQuery: 'Ratnapura' },
  { name: 'Kegalle', province: 'Sabaragamuwa', fromColombo: '78 km · 2 hrs', highlights: 'Pinnawala Elephant Orphanage, Kithulgala White-Water Rafting & Belilena Caves', specialty: 'Rainforest River Rafting, Rubber Estates & Cloves', bestWindow: 'Dec – Apr', marketplaceQuery: 'Kegalle' },
];

// ---------------------------------------------------------------------------
// 4. Budget Tiers & LKR Exchange Reference Rates
// ---------------------------------------------------------------------------
interface CurrencyOption {
  code: 'USD' | 'EUR' | 'GBP' | 'AUD' | 'AED' | 'INR';
  name: string;
  symbol: string;
  lkrPerUnit: number; // Approximate Sri Lanka market reference rate
}

const CURRENCIES: CurrencyOption[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', lkrPerUnit: 295 },
  { code: 'EUR', name: 'Euro', symbol: '€', lkrPerUnit: 318 },
  { code: 'GBP', name: 'British Pound', symbol: '£', lkrPerUnit: 375 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', lkrPerUnit: 192 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED ', lkrPerUnit: 80.3 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', lkrPerUnit: 3.5 },
];

type BudgetTierId = 'backpacker' | 'comfort' | 'luxury';

interface BudgetTier {
  id: BudgetTierId;
  label: string;
  subtitle: string;
  stayLkr: number;
  foodLkr: number;
  transportLkr: number;
  activitiesLkr: number;
}

const BUDGET_TIERS: BudgetTier[] = [
  {
    id: 'backpacker',
    label: 'Budget / Backpacker',
    subtitle: 'Clean guesthouses, buses & trains, rice & curry cafes',
    stayLkr: 7500,
    foodLkr: 3500,
    transportLkr: 2500,
    activitiesLkr: 3500,
  },
  {
    id: 'comfort',
    label: 'Mid-Range Comfort',
    subtitle: 'Boutique hotels, private tuk-tuks/car days, cafes & safari',
    stayLkr: 24000,
    foodLkr: 8500,
    transportLkr: 14000,
    activitiesLkr: 9500,
  },
  {
    id: 'luxury',
    label: 'Boutique & Luxury',
    subtitle: 'Heritage villas, private chauffeur-guide, fine dining',
    stayLkr: 68000,
    foodLkr: 18000,
    transportLkr: 26000,
    activitiesLkr: 16000,
  },
];

const REFERENCE_PRICES = [
  { item: 'Roadside King Coconut (Thambili)', price: 'Rs. 180 – 250' },
  { item: 'Chicken Kottu Roti (Local Diner)', price: 'Rs. 750 – 1,300' },
  { item: 'Kandy → Ella Scenic Train (2nd Class)', price: 'Rs. 1,500 – 3,000' },
  { item: 'Metered Tuk-Tuk Ride (per km)', price: 'Rs. 120 – 150' },
  { item: 'Airport (BIA) → Colombo Express Bus', price: 'Rs. 500 – 1,000' },
  { item: 'Private Car + Driver (Full Day)', price: 'Rs. 18,000 – 26,000' },
  { item: 'Yala / Udawalawe Shared Jeep Safari', price: 'Rs. 14,000 – 22,000' },
  { item: 'Sigiriya Rock Foreigner Entry (~$36)', price: 'Rs. 10,600' },
];

// ---------------------------------------------------------------------------
// 6. 12-Month Festivals, Poya & Wildlife Calendar
// ---------------------------------------------------------------------------
interface MonthGuide {
  monthIndex: number; // 0-11
  shortName: string;
  fullName: string;
  poyaName: string;
  bestCoasts: string;
  monsoonNote: string;
  festivals: Array<{ name: string; location: string; detail: string }>;
  wildlifeAndSurf: Array<{ tag: string; spot: string; note: string }>;
  heroImage: string;
}

const SRI_LANKA_CALENDAR: MonthGuide[] = [
  {
    monthIndex: 0,
    shortName: 'Jan',
    fullName: 'January',
    poyaName: 'Duruthu Full Moon Poya (Kelaniya)',
    bestCoasts: 'West Coast · South Coast · Hill Country',
    monsoonNote: 'Bright sunny skies across Bentota, Galle, Mirissa, Yala, Kandy & Ella.',
    festivals: [
      { name: 'Thai Pongal Harvest Festival', location: 'Islandwide (Jaffna, Kandy & Colombo)', detail: 'Colorful kolam rice-flour art and sweet pongal rice cooked in clay pots to thank the sun.' },
      { name: 'Duruthu Perahera', location: 'Kelaniya Raja Maha Vihara', detail: 'Vibrant cultural procession honoring the Buddha’s first visit to Sri Lanka.' },
      { name: 'Galle Literary Festival', location: 'Galle Dutch Fort', detail: 'International authors, heritage walks, and courtyard talks inside 17th-century Galle Fort.' },
    ],
    wildlifeAndSurf: [
      { tag: 'Blue Whales', spot: 'Mirissa (South)', note: 'Peak calm-sea sightings of Blue & Sperm Whales.' },
      { tag: 'Surfing', spot: 'Weligama & Hikkaduwa', note: 'Clean morning beach & reef swells for all levels.' },
      { tag: 'Pilgrimage', spot: 'Sri Pada (Adam’s Peak)', note: 'Crisp dawn skies along illuminated mountain steps.' },
    ],
    heroImage: galleFortImg,
  },
  {
    monthIndex: 1,
    shortName: 'Feb',
    fullName: 'February',
    poyaName: 'Navam Full Moon Poya',
    bestCoasts: 'South Coast · West Coast · Cultural Triangle',
    monsoonNote: 'One of the driest islandwide months — ideal for round-island circuits.',
    festivals: [
      { name: 'Navam Maha Perahera', location: 'Gangaramaya Temple, Colombo', detail: 'Spectacular two-night procession by Beira Lake featuring traditional dancers, drummers, and elephants.' },
      { name: 'Sri Lanka Independence Day (Feb 4)', location: 'Colombo Galle Face', detail: 'National celebrations, flag raisings, and cultural parades across towns.' },
    ],
    wildlifeAndSurf: [
      { tag: 'Leopards', spot: 'Yala & Wilpattu', note: 'Dry scrub brings big cats out along sandy tracks.' },
      { tag: 'Blue Whales', spot: 'Mirissa & Dondra', note: 'Prime ocean visibility and calm sea conditions.' },
      { tag: 'Dolphins', spot: 'Kalpitiya Peninsula', note: 'Hundreds of spinner dolphins gathering offshore.' },
    ],
    heroImage: safariElephantsImg,
  },
  {
    monthIndex: 2,
    shortName: 'Mar',
    fullName: 'March',
    poyaName: 'Medin Full Moon Poya',
    bestCoasts: 'South · West · Hill Country · Jaffna',
    monsoonNote: 'Warm dry weather nationwide; great visibility from mountain viewpoints.',
    festivals: [
      { name: 'Maha Shivaratri', location: 'Munneswaram, Koneswaram & Jaffna Kovils', detail: 'All-night sacred lamps, bells, and devotional chants at ancient Hindu shrines.' },
      { name: 'Colombo & Kandy Cultural Weeks', location: 'Colombo & Kandy', detail: 'Vibrant outdoor food nights and handicraft fairs before New Year.' },
    ],
    wildlifeAndSurf: [
      { tag: 'Blue Whales', spot: 'Mirissa South', note: 'Late-peak whale season alongside sea turtles.' },
      { tag: 'Birding', spot: 'Bundala & Kumana', note: 'Final weeks before migratory shorebirds depart north.' },
      { tag: 'Hiking', spot: 'Ella, Horton Plains & Knuckles', note: 'Clear dry morning ridge trails.' },
    ],
    heroImage: galleFortImg,
  },
  {
    monthIndex: 3,
    shortName: 'Apr',
    fullName: 'April',
    poyaName: 'Bak Full Moon Poya',
    bestCoasts: 'Hill Country · South Coast · Jaffna',
    monsoonNote: 'Festive atmosphere everywhere; Nuwara Eliya blooms during April season.',
    festivals: [
      { name: 'Sinhala & Tamil New Year (Aluth Avurudu / Puthandu)', location: 'Islandwide (Apr 13–14)', detail: 'Boiling milk (kiribath), traditional sweetmeats (kavum & kokis), drum games, and family visits.' },
      { name: 'Nuwara Eliya April Season', location: 'Nuwara Eliya', detail: 'Flower shows, lakeside picnics, and horse races in Sri Lanka’s cool hill station.' },
      { name: 'Ramadan / Eid Celebrations', location: 'Colombo, Beruwala & Kattankudy', detail: 'Evening street markets, dates, samosas, and festive Eid prayers (lunar calendar).' },
    ],
    wildlifeAndSurf: [
      { tag: 'Surf Shift', spot: 'Arugam Bay Starts', note: 'Early swells wake up Sri Lanka’s famous East Coast.' },
      { tag: 'Whales', spot: 'Mirissa Final Window', note: 'Last steady weeks of South Coast whale watching.' },
      { tag: 'Elephants', spot: 'Udawalawe & Minneriya', note: 'Lush green afternoon elephant herds across open grasslands.' },
    ],
    heroImage: kingCoconutTeaImg,
  },
  {
    monthIndex: 4,
    shortName: 'May',
    fullName: 'May',
    poyaName: 'Vesak Full Moon Poya',
    bestCoasts: 'East Coast (Trinco, Pasikudah, Arugam Bay) · Cultural Triangle',
    monsoonNote: 'East Coast turns sparkling dry & calm while Southwest rains nourish rainforests.',
    festivals: [
      { name: 'Vesak Lantern Festival', location: 'Colombo, Kandy & Islandwide', detail: 'Cities glow with towering illuminated Pandols (Thorana), lotus lanterns, and free Dansala food stalls.' },
      { name: 'Arugam Bay Surf Opening', location: 'Ampara East Coast', detail: 'Surf camps, beach cafes, and sunlit point breaks open for summer.' },
    ],
    wildlifeAndSurf: [
      { tag: 'Surfing', spot: 'Arugam Bay', note: 'Reliable chest-to-overhead right-hand point swells.' },
      { tag: 'Whales', spot: 'Trincomalee East Coast', note: 'Blue & sperm whales shift to deep Trinco canyon.' },
      { tag: 'Snorkeling', spot: 'Pigeon Island & Pasikudah', note: 'Crystal-clear turquoise lagoons return.' },
    ],
    heroImage: eggHoppersImg,
  },
  {
    monthIndex: 5,
    shortName: 'Jun',
    fullName: 'June',
    poyaName: 'Poson Full Moon Poya (Mihintale)',
    bestCoasts: 'East Coast · Cultural Triangle · Jaffna',
    monsoonNote: 'Sunny days across Trincomalee, Pasikudah, Sigiriya, Polonnaruwa & Jaffna.',
    festivals: [
      { name: 'Poson Poya Pilgrimage', location: 'Anuradhapura & Mihintale', detail: 'Hundreds of thousands ascend Mihintale’s mango-lined steps celebrating the arrival of Buddhism.' },
      { name: 'Poson Dansal Hospitality', location: 'North Central Province', detail: 'Generous community stalls offering free drinks, rice & curry, and ice cream.' },
    ],
    wildlifeAndSurf: [
      { tag: 'Whales', spot: 'Trincomalee', note: 'Sunny morning boat trips off Swami Rock.' },
      { tag: 'Surfing', spot: 'Arugam Bay & Peanut Farm', note: 'Consistent dry offshore winds every morning.' },
      { tag: 'Elephants', spot: 'Kaudulla & Udawalawe', note: 'Large herds gather around drying reservoirs.' },
    ],
    heroImage: safariElephantsImg,
  },
  {
    monthIndex: 6,
    shortName: 'Jul',
    fullName: 'July',
    poyaName: 'Esala Full Moon Poya',
    bestCoasts: 'East Coast · Cultural Triangle · Kandy Hills',
    monsoonNote: 'Peak dry season in the East & North Central plains.',
    festivals: [
      { name: 'Kataragama Esala Festival', location: 'Ruhunu Maha Kataragama Devalaya', detail: 'Deeply spiritual multi-faith desert pilgrimage with fire-walking, kavadi dancers, and twilight processions.' },
      { name: 'Colombo & East Coast Summer', location: 'Trinco & Batticaloa', detail: 'Warm evenings, coral diving, and coastal lagoon seafood.' },
    ],
    wildlifeAndSurf: [
      { tag: 'The Gathering', spot: 'Minneriya National Park', note: 'Hundreds of wild Asian elephants converge on receding grass plains.' },
      { tag: 'Surfing', spot: 'Arugam Bay Peak', note: 'International surf competitions & golden sunsets.' },
      { tag: 'Rainforest', spot: 'Kithulgala', note: 'Exciting water levels for white-water rafting.' },
    ],
    heroImage: safariElephantsImg,
  },
  {
    monthIndex: 7,
    shortName: 'Aug',
    fullName: 'August',
    poyaName: 'Nikini Full Moon Poya',
    bestCoasts: 'East Coast · Kandy · Jaffna · Cultural Triangle',
    monsoonNote: 'High season across Kandy, Jaffna, Trincomalee, Pasikudah & Arugam Bay.',
    festivals: [
      { name: 'Kandy Esala Perahera', location: 'Sri Dalada Maligawa, Kandy', detail: 'Asia’s grandest traditional torchlit pageant with Whip-crackers, Kandyan fire dancers, and caparisoned tuskers.' },
      { name: 'Nallur Kandaswamy Festival', location: 'Jaffna Peninsula', detail: '25-day grand Hindu festival turning Nallur’s ochre-red streets into a vibrant cultural celebration.' },
    ],
    wildlifeAndSurf: [
      { tag: 'Elephants', spot: 'Minneriya & Kaudulla', note: 'Peak month of The Gathering — up to 300 elephants visible together.' },
      { tag: 'Whales & Reefs', spot: 'Trincomalee & Pigeon Island', note: 'Calm glass-like sea conditions.' },
      { tag: 'Surfing', spot: 'Arugam Bay', note: 'Warm water, steady clean swells.' },
    ],
    heroImage: jaffnaCrabImg,
  },
  {
    monthIndex: 8,
    shortName: 'Sep',
    fullName: 'September',
    poyaName: 'Binara Full Moon Poya',
    bestCoasts: 'East Coast · Cultural Triangle · Jaffna',
    monsoonNote: 'Quiet shoulder value rates with glorious East Coast sun & elephant sightings.',
    festivals: [
      { name: 'Binara Poya Observances', location: 'Kelaniya & Anuradhapura', detail: 'Serene temple observances honoring the establishment of the Bhikkhuni order.' },
      { name: 'East Coast Cultural Nights', location: 'Batticaloa & Trincomalee', detail: 'Relaxed local music and lagoon dining before monsoon shift.' },
    ],
    wildlifeAndSurf: [
      { tag: 'Elephants', spot: 'Minneriya & Kaudulla', note: 'Continued large dry-season elephant congregations.' },
      { tag: 'Surfing', spot: 'Arugam Bay', note: 'Fewer crowds and long mellow point-break rides.' },
      { tag: 'Boat Safari', spot: 'Gal Oya National Park', note: 'Peak dry-season sightings of swimming elephants.' },
    ],
    heroImage: safariElephantsImg,
  },
  {
    monthIndex: 9,
    shortName: 'Oct',
    fullName: 'October',
    poyaName: 'Vap Full Moon Poya',
    bestCoasts: 'Cultural Triangle · Colombo · Yala Reopens',
    monsoonNote: 'Inter-monsoon showers pass quickly in the afternoon leaving emerald green hills.',
    festivals: [
      { name: 'Deepavali (Festival of Lights)', location: 'Colombo, Hatton, Nuwara Eliya & Jaffna', detail: 'Oil lamps, firecrackers, colorful sarees, and trays of homemade laddoo & murukku sweets.' },
      { name: 'Katina Robe Ceremonies', location: 'Islandwide Temples', detail: 'Colorful dawn processions marking the end of the traditional Buddhist rainy retreat.' },
    ],
    wildlifeAndSurf: [
      { tag: 'Bird Migration', spot: 'Bundala & Mannar', note: 'Flamingos and migratory waders arrive across Sri Lankan lagoons.' },
      { tag: 'Yala Park', spot: 'Yala Block 1', note: 'Reopens fresh after September maintenance closure.' },
      { tag: 'Kite & Surf', spot: 'South Coast Builds', note: 'First clean southern beach waves begin.' },
    ],
    heroImage: kottuRotiImg,
  },
  {
    monthIndex: 10,
    shortName: 'Nov',
    fullName: 'November',
    poyaName: 'Il Full Moon Poya',
    bestCoasts: 'West Coast · South Coast Starts · Cultural Triangle',
    monsoonNote: 'West & South Coast skies clear up steadily by mid-November.',
    festivals: [
      { name: 'Deepavali / St. Anthony’s Novenas', location: 'Kochchikade & Hill Estates', detail: 'Warm multi-faith celebrations and colorful temple lamps.' },
      { name: 'South Coast Season Opening', location: 'Galle, Weligama & Mirissa', detail: 'Beachfront villas, surf schools, and whale boats resume full schedules.' },
    ],
    wildlifeAndSurf: [
      { tag: 'Whales Return', spot: 'Mirissa South Coast', note: 'Early blue whale sightings resume off Dondra.' },
      { tag: 'Surfing', spot: 'Weligama & Hiriketiya', note: 'Clean glassy morning beginner & intermediate waves.' },
      { tag: 'Turtle Nesting', spot: 'Rekawa & Kosgoda', note: 'Green & Olive Ridley turtles come ashore nightly.' },
    ],
    heroImage: galleFortImg,
  },
  {
    monthIndex: 11,
    shortName: 'Dec',
    fullName: 'December',
    poyaName: 'Unduvap Full Moon Poya (Sri Pada Opens)',
    bestCoasts: 'South Coast · West Coast · Hill Country · Jaffna',
    monsoonNote: 'Peak sunny tropical escape across Galle, Mirissa, Bentota, Kandy & Ella.',
    festivals: [
      { name: 'Sri Pada (Adam’s Peak) Pilgrimage Opens', location: 'Nallathanniya / Ratnapura', detail: 'Sacred season begins on Unduvap Poya — pilgrims climb under lit mountain trails until May.' },
      { name: 'Christmas & New Year Celebrations', location: 'Colombo, Negombo & Galle Fort', detail: 'Galle Face festive lights, choral carols, Negombo beach feasts, and holiday fireworks.' },
    ],
    wildlifeAndSurf: [
      { tag: 'Blue Whales', spot: 'Mirissa', note: 'Blue whales, Bryde’s whales, and huge dolphin pods.' },
      { tag: 'Kitesurfing', spot: 'Kalpitiya Lagoon', note: 'Steady winter northeast breeze across flat water.' },
      { tag: 'Leopards', spot: 'Wilpattu & Yala', note: 'Lush green post-rain parks ideal for photography.' },
    ],
    heroImage: galleFortImg,
  },
];

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------
export const VisitSriLankaDiscoveryHub: React.FC<VisitSriLankaDiscoveryHubProps> = ({
  onSelectCategory,
  onToast,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<HubTab>('itinerary');

  // Tab 1: Itinerary Planner
  const [tripStyle, setTripStyle] = useState<TripStyleId>('cultural');
  const [tripDuration, setTripDuration] = useState<TripDuration>(7);
  const [copiedItinerary, setCopiedItinerary] = useState(false);

  const selectedStyleMeta = useMemo(
    () => TRIP_STYLES.find((s) => s.id === tripStyle) || TRIP_STYLES[0],
    [tripStyle]
  );

  const visibleItineraryDays = useMemo(
    () => selectedStyleMeta.days.slice(0, tripDuration),
    [selectedStyleMeta, tripDuration]
  );

  const handleCopyItinerary = async () => {
    const lines = [
      `Visit Sri Lanka — ${tripDuration}-Day ${selectedStyleMeta.label} Route`,
      `Best Window: ${selectedStyleMeta.bestWindow}`,
      '',
      ...visibleItineraryDays.map(
        (d) =>
          `Day ${d.day}: ${d.title} (${d.base} · ${d.driveInfo})\n- Morning: ${d.morning}\n- Afternoon: ${d.afternoon}\n- Evening: ${d.evening}\n- Tip: ${d.tip}`
      ),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      setCopiedItinerary(true);
      onToast?.(`${tripDuration}-day ${selectedStyleMeta.label} itinerary copied to clipboard.`, 'success');
      window.setTimeout(() => setCopiedItinerary(false), 2200);
    } catch {
      onToast?.('Could not copy itinerary.', 'error');
    }
  };

  // Tab 2: Cuisine & Street Food
  const [foodFilter, setFoodFilter] = useState<FoodFilter>('all');
  const [failedFoodIds, setFailedFoodIds] = useState<Record<string, boolean>>({});
  const filteredDishes = useMemo(
    () =>
      foodFilter === 'all'
        ? SRI_LANKAN_DISHES
        : SRI_LANKAN_DISHES.filter((d) => d.category === foodFilter),
    [foodFilter]
  );

  // Tab 3: 9 Provinces & 25 Districts
  const [selectedProvince, setSelectedProvince] = useState<string>('All Provinces');
  const [districtSearch, setDistrictSearch] = useState<string>('');
  const [activeDistrictName, setActiveDistrictName] = useState<string>('Colombo');

  const filteredDistricts = useMemo(() => {
    const q = districtSearch.trim().toLowerCase();
    return SRI_LANKA_DISTRICTS_DATA.filter((d) => {
      if (selectedProvince !== 'All Provinces' && d.province !== selectedProvince) return false;
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.province.toLowerCase().includes(q) &&
        !d.highlights.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [selectedProvince, districtSearch]);

  const activeDistrict = useMemo(
    () =>
      SRI_LANKA_DISTRICTS_DATA.find((d) => d.name === activeDistrictName) ||
      filteredDistricts[0] ||
      SRI_LANKA_DISTRICTS_DATA[0],
    [activeDistrictName, filteredDistricts]
  );

  // Tab 4: Trip Budget & LKR Currency Estimator
  const [foreignCode, setForeignCode] = useState<CurrencyOption['code']>('USD');
  const [converterMode, setConverterMode] = useState<'foreignToLkr' | 'lkrToForeign'>('foreignToLkr');
  const [converterAmount, setConverterAmount] = useState<string>('100');
  const [budgetTierId, setBudgetTierId] = useState<BudgetTierId>('comfort');
  const [budgetDays, setBudgetDays] = useState<number>(7);
  const [budgetTravelers, setBudgetTravelers] = useState<number>(2);

  const activeCurrency = useMemo(
    () => CURRENCIES.find((c) => c.code === foreignCode) || CURRENCIES[0],
    [foreignCode]
  );

  const convertedOutput = useMemo(() => {
    const raw = parseFloat(converterAmount);
    const amount = isNaN(raw) || raw < 0 ? 0 : raw;
    if (converterMode === 'foreignToLkr') {
      const lkr = Math.round(amount * activeCurrency.lkrPerUnit);
      return `Rs. ${lkr.toLocaleString()}`;
    }
    const foreignVal = amount / activeCurrency.lkrPerUnit;
    return `${activeCurrency.symbol}${foreignVal.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${activeCurrency.code}`;
  }, [converterAmount, converterMode, activeCurrency]);

  const activeBudgetTier = useMemo(
    () => BUDGET_TIERS.find((t) => t.id === budgetTierId) || BUDGET_TIERS[1],
    [budgetTierId]
  );

  const budgetEstimate = useMemo(() => {
    const dailyStay = activeBudgetTier.stayLkr * Math.ceil(budgetTravelers / 2);
    const dailyFood = activeBudgetTier.foodLkr * budgetTravelers;
    const dailyTransport = activeBudgetTier.transportLkr;
    const dailyActivities = activeBudgetTier.activitiesLkr * budgetTravelers;
    const totalDailyLkr = dailyStay + dailyFood + dailyTransport + dailyActivities;
    const grandTotalLkr = totalDailyLkr * budgetDays;
    const grandTotalForeign = grandTotalLkr / activeCurrency.lkrPerUnit;
    return {
      dailyStay,
      dailyFood,
      dailyTransport,
      dailyActivities,
      totalDailyLkr,
      grandTotalLkr,
      grandTotalForeign,
    };
  }, [activeBudgetTier, budgetDays, budgetTravelers, activeCurrency]);

  // Tab 5 (Feature #6): 12-Month Calendar
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(() => new Date().getMonth());
  const activeMonth = SRI_LANKA_CALENDAR[selectedMonthIdx] || SRI_LANKA_CALENDAR[0];

  const TABS: Array<{ id: HubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'itinerary', label: 'Itinerary Planner', icon: Compass },
    { id: 'cuisine', label: 'Food & Street Eats', icon: Utensils },
    { id: 'districts', label: '25 Districts Guide', icon: MapPin },
    { id: 'budget', label: 'Budget & LKR', icon: Wallet },
    { id: 'calendar', label: 'Festivals & Seasons', icon: CalendarDays },
  ];

  return (
    <div
      id="visit-srilanka-discovery-hub"
      className="mt-6 sm:mt-8 rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-[#151A25] p-4 sm:p-6 space-y-5"
    >
      {/* Clean Header & Single-Row Segmented Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-slate-800">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#FF5A36]">
            Interactive Island Travel Hub
          </p>
          <h3 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight mt-0.5 text-balance">
            Plan Every Detail of Sri Lanka
          </h3>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 mt-1">
            Day-by-day routes · Local street food · All 25 districts · Live LKR budget estimator · Monthly festivals & wildlife calendar
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Sri Lanka Travel Tools"
          className="flex items-center gap-1 bg-gray-100 dark:bg-[#0D1119] p-1 rounded-xl overflow-x-auto scrollbar-none shrink-0"
        >
          {TABS.map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-[#FF5A36] text-gray-900 dark:text-white shadow-xs'
                    : 'text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {/* ----------------------------------------------------------------- */}
        {/* 1. DAY-BY-DAY ITINERARY PLANNER                                   */}
        {/* ----------------------------------------------------------------- */}
        {activeTab === 'itinerary' && (
          <motion.div
            key="tab-itinerary"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >
            {/* Controls Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-gray-50 dark:bg-[#0E131F] border border-gray-200/80 dark:border-slate-800 rounded-xl p-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {TRIP_STYLES.map((style) => {
                  const active = tripStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setTripStyle(style.id)}
                      className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900'
                          : 'bg-white dark:bg-[#171B26] text-gray-700 dark:text-slate-300 border border-gray-200 dark:border-slate-800 hover:border-[#FF5A36]/50'
                      }`}
                    >
                      {style.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 bg-white dark:bg-[#171B26] border border-gray-200 dark:border-slate-800 p-1 rounded-lg">
                  {([3, 5, 7, 10] as TripDuration[]).map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setTripDuration(dur)}
                      className={`px-2.5 py-1.5 min-h-[34px] rounded-md text-xs font-bold whitespace-nowrap tabular-nums transition-colors cursor-pointer ${
                        tripDuration === dur
                          ? 'bg-[#FF5A36] text-white'
                          : 'text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
                      }`}
                    >
                      {dur} Days
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleCopyItinerary}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-gray-900 dark:bg-[#FF5A36] text-white text-xs font-bold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {copiedItinerary ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedItinerary ? 'Copied Route' : 'Copy Itinerary'}</span>
                </button>
              </div>
            </div>

            {/* Route Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
              <p className="text-xs sm:text-sm text-gray-700 dark:text-slate-300">
                <strong className="text-gray-900 dark:text-white">{tripDuration}-Day {selectedStyleMeta.label}:</strong>{' '}
                {selectedStyleMeta.summary}
              </p>
              <span className="text-xs font-mono text-gray-500 dark:text-slate-400 shrink-0 tabular-nums">
                Best: {selectedStyleMeta.bestWindow}
              </span>
            </div>

            {/* Day-by-Day Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
              {visibleItineraryDays.map((item) => (
                <article
                  key={`${tripStyle}-day-${item.day}`}
                  className="rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50/70 dark:bg-[#101521] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-slate-400">
                      <span className="font-black text-[#FF5A36] tabular-nums">
                        Day {String(item.day).padStart(2, '0')} · {item.base}
                      </span>
                      <span className="font-mono text-[11px] truncate">{item.driveInfo}</span>
                    </div>

                    <h4 className="font-black text-sm sm:text-base text-gray-900 dark:text-white leading-snug">
                      {item.title}
                    </h4>

                    <dl className="space-y-1.5 text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                      <div>
                        <dt className="inline font-bold text-gray-800 dark:text-slate-200">Morning: </dt>
                        <dd className="inline">{item.morning}</dd>
                      </div>
                      <div>
                        <dt className="inline font-bold text-gray-800 dark:text-slate-200">Afternoon: </dt>
                        <dd className="inline">{item.afternoon}</dd>
                      </div>
                      <div>
                        <dt className="inline font-bold text-gray-800 dark:text-slate-200">Evening: </dt>
                        <dd className="inline">{item.evening}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="pt-2.5 border-t border-gray-200/80 dark:border-slate-800 space-y-2.5">
                    <p className="text-[11px] text-gray-500 dark:text-slate-400">
                      <span className="font-bold text-gray-700 dark:text-slate-300">Local Tip: </span>
                      {item.tip}
                    </p>
                    {onSelectCategory && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectCategory('Holiday Homes', item.district)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-white dark:bg-[#171B26] border border-gray-200 dark:border-slate-700 hover:border-[#FF5A36] text-[11px] font-bold text-gray-800 dark:text-slate-200 whitespace-nowrap cursor-pointer transition-colors"
                        >
                          <Home className="w-3.5 h-3.5 text-[#FF5A36]" />
                          <span>Stays in {item.district}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectCategory('Cars for Rent', item.district)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-white dark:bg-[#171B26] border border-gray-200 dark:border-slate-700 hover:border-[#FF5A36] text-[11px] font-bold text-gray-800 dark:text-slate-200 whitespace-nowrap cursor-pointer transition-colors"
                        >
                          <Car className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                          <span>Rent Car</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </motion.div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* 2. SRI LANKAN CUISINE & STREET FOOD GUIDE                         */}
        {/* ----------------------------------------------------------------- */}
        {activeTab === 'cuisine' && (
          <motion.div
            key="tab-cuisine"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-gray-600 dark:text-slate-300">
                Essential flavors from Pettah’s sizzling griddles and Galle Fort cafes to Jaffna’s coastal clay pots.
              </p>
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                {[
                  { id: 'all', label: 'All Dishes' },
                  { id: 'street', label: 'Street Food' },
                  { id: 'curry', label: 'Rice & Curries' },
                  { id: 'breakfast', label: 'Breakfast' },
                  { id: 'sweet_drink', label: 'Sweets & Tea' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFoodFilter(f.id as FoodFilter)}
                    className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      foodFilter === f.id
                        ? 'bg-gray-900 dark:bg-[#FF5A36] text-white'
                        : 'bg-gray-100 dark:bg-[#0D1119] text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDishes.map((dish) => {
                const imgFailed = failedFoodIds[dish.id];
                return (
                  <article
                    key={dish.id}
                    className="rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50/70 dark:bg-[#101521] overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-slate-900 overflow-hidden">
                      {imgFailed ? (
                        <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex flex-col items-center justify-center p-4 text-center text-white">
                          <Utensils className="w-8 h-8 text-[#FF5A36] mb-2" />
                          <span className="font-bold text-sm">{dish.name}</span>
                        </div>
                      ) : (
                        <img
                          src={dish.image}
                          alt={`${dish.name} — Sri Lankan cuisine`}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={() => setFailedFoodIds((prev) => ({ ...prev, [dish.id]: true }))}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <div className="absolute bottom-2.5 left-3 right-3 text-white">
                        <div className="text-[11px] font-medium text-slate-200 truncate">
                          {dish.categoryLabel} · Spice: {dish.spiceLevel}
                        </div>
                        <h4 className="font-black text-base leading-tight mt-0.5">{dish.name}</h4>
                        <div className="text-[11px] text-slate-300 truncate">{dish.localName}</div>
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-extrabold text-[#FF5A36] tabular-nums">{dish.priceLkr}</span>
                          <span className="text-gray-500 dark:text-slate-400 truncate">{dish.dietary}</span>
                        </div>
                        <p className="text-xs text-gray-700 dark:text-slate-300 leading-relaxed">
                          {dish.description}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-gray-200/80 dark:border-slate-800 space-y-1.5 text-[11px] text-gray-600 dark:text-slate-400">
                        <div>
                          <span className="font-bold text-gray-800 dark:text-slate-200">Where to Try: </span>
                          {dish.bestCities.join(' · ')}
                        </div>
                        <div>
                          <span className="font-bold text-gray-800 dark:text-slate-200">Order Tip: </span>
                          {dish.howToOrder}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* 3. 9 PROVINCES & 25 DISTRICTS EXPLORER                            */}
        {/* ----------------------------------------------------------------- */}
        {activeTab === 'districts' && (
          <motion.div
            key="tab-districts"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-4"
          >
            {/* Province Tabs & Search */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
                {PROVINCE_NAMES.map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setSelectedProvince(prov)}
                    className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedProvince === prov
                        ? 'bg-gray-900 dark:bg-[#FF5A36] text-white'
                        : 'bg-gray-100 dark:bg-[#0D1119] text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    {prov}
                  </button>
                ))}
              </div>

              <div className="relative w-full lg:w-64 shrink-0">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={districtSearch}
                  onChange={(e) => setDistrictSearch(e.target.value)}
                  placeholder="Search any of 25 districts..."
                  className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-xl bg-gray-50 dark:bg-[#0E131F] border border-gray-200 dark:border-slate-800 text-xs text-gray-900 dark:text-white outline-none focus:border-[#FF5A36]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Clickable 25-District Grid */}
              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {filteredDistricts.length === 0 ? (
                  <div className="col-span-full py-8 text-center text-xs text-gray-500 dark:text-slate-400 border border-dashed border-gray-200 dark:border-slate-800 rounded-xl">
                    No districts match &ldquo;{districtSearch}&rdquo;. Try clearing your search.
                  </div>
                ) : (
                  filteredDistricts.map((d) => {
                    const isSelected = activeDistrict.name === d.name;
                    return (
                      <button
                        key={d.name}
                        type="button"
                        onClick={() => setActiveDistrictName(d.name)}
                        className={`text-left p-3 min-h-[60px] rounded-xl border transition-colors cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-gray-900 dark:bg-[#FF5A36] text-white border-gray-900 dark:border-[#FF5A36]'
                            : 'bg-gray-50 dark:bg-[#0E131F] text-gray-900 dark:text-white border-gray-200 dark:border-slate-800 hover:border-[#FF5A36]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-extrabold text-xs sm:text-sm truncate">{d.name}</span>
                          <ChevronRight
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isSelected ? 'text-white' : 'text-gray-400'
                            }`}
                          />
                        </div>
                        <span
                          className={`text-[11px] truncate mt-0.5 ${
                            isSelected ? 'text-white/80' : 'text-gray-500 dark:text-slate-400'
                          }`}
                        >
                          {d.province} Province
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Selected District Spotlight */}
              <div className="lg:col-span-5 rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-[#0E131F] p-4 sm:p-5 space-y-4">
                <div className="space-y-1 pb-3 border-b border-gray-200 dark:border-slate-800">
                  <div className="text-xs font-bold text-[#FF5A36]">
                    {activeDistrict.province} Province · {activeDistrict.fromColombo}
                  </div>
                  <h4 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                    {activeDistrict.name} District
                  </h4>
                  <div className="text-xs text-gray-500 dark:text-slate-400">
                    Best Season: {activeDistrict.bestWindow}
                  </div>
                </div>

                <div className="space-y-3 text-xs sm:text-sm text-gray-700 dark:text-slate-300">
                  <div>
                    <div className="text-xs font-bold text-gray-900 dark:text-white mb-0.5">
                      Top Landmarks & Experiences
                    </div>
                    <p className="leading-relaxed">{activeDistrict.highlights}</p>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-gray-900 dark:text-white mb-0.5">
                      Local Specialty & Flavors
                    </div>
                    <p className="leading-relaxed">{activeDistrict.specialty}</p>
                  </div>
                </div>

                {onSelectCategory && (
                  <div className="pt-3 border-t border-gray-200 dark:border-slate-800 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectCategory('All', activeDistrict.marketplaceQuery)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#FF5A36] hover:bg-[#e54b28] text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Browse Ads in {activeDistrict.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectCategory('Holiday Homes', activeDistrict.marketplaceQuery)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-white dark:bg-[#171B26] border border-gray-200 dark:border-slate-700 hover:border-[#FF5A36] text-gray-900 dark:text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Home className="w-3.5 h-3.5 text-[#FF5A36]" />
                      <span>Find Stays</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* 4. SRI LANKA TRIP BUDGET & LKR CURRENCY ESTIMATOR                 */}
        {/* ----------------------------------------------------------------- */}
        {activeTab === 'budget' && (
          <motion.div
            key="tab-budget"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-5"
          >
            {/* Left: Currency Converter + Local Price Reference */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-[#0E131F] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-black text-sm sm:text-base text-gray-900 dark:text-white">
                      LKR Currency Converter
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-slate-400 tabular-nums">
                      Reference: 1 {activeCurrency.code} ≈ Rs. {activeCurrency.lkrPerUnit.toLocaleString()} LKR
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setConverterMode((m) => (m === 'foreignToLkr' ? 'lkrToForeign' : 'foreignToLkr'))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-white dark:bg-[#171B26] border border-gray-200 dark:border-slate-700 text-xs font-bold text-gray-800 dark:text-slate-200 hover:border-[#FF5A36] whitespace-nowrap cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5 text-[#FF5A36]" />
                    <span>Swap</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 dark:text-slate-400 mb-1">
                      {converterMode === 'foreignToLkr' ? `Amount (${activeCurrency.code})` : 'Amount (LKR)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={converterAmount}
                      onChange={(e) => setConverterAmount(e.target.value)}
                      className="w-full px-3 py-2 min-h-[42px] rounded-xl bg-white dark:bg-[#171B26] border border-gray-200 dark:border-slate-800 text-sm font-bold tabular-nums text-gray-900 dark:text-white outline-none focus:border-[#FF5A36]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 dark:text-slate-400 mb-1">
                      Currency
                    </label>
                    <select
                      aria-label="Select foreign currency"
                      value={foreignCode}
                      onChange={(e) => setForeignCode(e.target.value as CurrencyOption['code'])}
                      className="w-full px-3 py-2 min-h-[42px] rounded-xl bg-white dark:bg-[#171B26] border border-gray-200 dark:border-slate-800 text-sm font-bold text-gray-900 dark:text-white outline-none focus:border-[#FF5A36]"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} · {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-[#171B26] border border-gray-200 dark:border-slate-800 p-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500 dark:text-slate-400">
                    Estimated Value
                  </span>
                  <span className="text-lg sm:text-xl font-black text-[#FF5A36] tabular-nums">
                    {convertedOutput}
                  </span>
                </div>
              </div>

              {/* Typical Sri Lanka Reference Costs */}
              <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-[#0E131F] p-4 space-y-2.5">
                <h4 className="font-black text-sm text-gray-900 dark:text-white">
                  Typical Everyday Prices in Sri Lanka
                </h4>
                <div className="divide-y divide-gray-200/70 dark:divide-slate-800">
                  {REFERENCE_PRICES.map((row) => (
                    <div
                      key={row.item}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-gray-700 dark:text-slate-300">{row.item}</span>
                      <span className="font-mono font-bold text-gray-900 dark:text-white tabular-nums shrink-0">
                        {row.price}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Interactive Trip Budget Estimator */}
            <div className="lg:col-span-7 rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-[#0E131F] p-4 sm:p-5 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div>
                  <h4 className="font-black text-base sm:text-lg text-gray-900 dark:text-white">
                    Trip Cost Estimator (LKR & {activeCurrency.code})
                  </h4>
                  <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                    Select your comfort style, trip length, and group size for a realistic Sri Lanka daily budget.
                  </p>
                </div>

                {/* Tier Selection */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {BUDGET_TIERS.map((tier) => {
                    const active = budgetTierId === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setBudgetTierId(tier.id)}
                        className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-gray-900 dark:bg-[#FF5A36] text-white border-gray-900 dark:border-[#FF5A36]'
                            : 'bg-white dark:bg-[#171B26] text-gray-900 dark:text-white border-gray-200 dark:border-slate-800 hover:border-[#FF5A36]/60'
                        }`}
                      >
                        <div className="font-extrabold text-xs sm:text-sm">{tier.label}</div>
                        <div
                          className={`text-[11px] mt-1 leading-snug ${
                            active ? 'text-white/80' : 'text-gray-500 dark:text-slate-400'
                          }`}
                        >
                          {tier.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white dark:bg-[#171B26] border border-gray-200 dark:border-slate-800 rounded-xl p-4">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-2">
                      <span className="text-gray-700 dark:text-slate-300">Trip Duration</span>
                      <span className="text-[#FF5A36] tabular-nums">{budgetDays} Days</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={21}
                      value={budgetDays}
                      onChange={(e) => setBudgetDays(Number(e.target.value))}
                      className="w-full accent-[#FF5A36] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold mb-2">
                      <span className="text-gray-700 dark:text-slate-300">Travelers</span>
                      <span className="text-[#FF5A36] tabular-nums">
                        {budgetTravelers} {budgetTravelers === 1 ? 'Person' : 'People'}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={6}
                      value={budgetTravelers}
                      onChange={(e) => setBudgetTravelers(Number(e.target.value))}
                      className="w-full accent-[#FF5A36] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Daily Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { label: 'Stays / Night', value: budgetEstimate.dailyStay },
                    { label: 'Food & Drinks / Day', value: budgetEstimate.dailyFood },
                    { label: 'Transport / Day', value: budgetEstimate.dailyTransport },
                    { label: 'Safaris & Sites / Day', value: budgetEstimate.dailyActivities },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl bg-white dark:bg-[#171B26] border border-gray-200 dark:border-slate-800 p-3"
                    >
                      <div className="text-[11px] text-gray-500 dark:text-slate-400 truncate">
                        {item.label}
                      </div>
                      <div className="text-sm font-black text-gray-900 dark:text-white mt-1 tabular-nums">
                        Rs. {item.value.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Total Output Banner */}
              <div className="rounded-xl bg-gray-900 dark:bg-[#171B26] border border-gray-800 dark:border-slate-700 p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-300">
                    Estimated Total ({budgetDays} days · {budgetTravelers}{' '}
                    {budgetTravelers === 1 ? 'traveler' : 'travelers'} · {activeBudgetTier.label})
                  </div>
                  <div className="text-2xl sm:text-3xl font-black tabular-nums mt-0.5">
                    Rs. {budgetEstimate.grandTotalLkr.toLocaleString()}
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="text-xs text-slate-400">Approx. in {activeCurrency.code}</div>
                  <div className="text-xl font-black text-[#FF5A36] tabular-nums">
                    {activeCurrency.symbol}
                    {Math.round(budgetEstimate.grandTotalForeign).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    Rs. {budgetEstimate.totalDailyLkr.toLocaleString()} / day
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* 5 (Feature #6). FESTIVALS, POYA & WILDLIFE SEASON CALENDAR        */}
        {/* ----------------------------------------------------------------- */}
        {activeTab === 'calendar' && (
          <motion.div
            key="tab-calendar"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-4"
          >
            {/* 12-Month Strip */}
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
              {SRI_LANKA_CALENDAR.map((m) => {
                const isSelected = selectedMonthIdx === m.monthIndex;
                const isCurrentMonth = new Date().getMonth() === m.monthIndex;
                return (
                  <button
                    key={m.shortName}
                    type="button"
                    onClick={() => setSelectedMonthIdx(m.monthIndex)}
                    className={`py-2 px-2 min-h-[42px] rounded-xl text-xs font-bold transition-colors cursor-pointer flex flex-col items-center justify-center ${
                      isSelected
                        ? 'bg-gray-900 dark:bg-[#FF5A36] text-white'
                        : 'bg-gray-100 dark:bg-[#0D1119] text-gray-700 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-[#1B2233]'
                    }`}
                  >
                    <span>{m.shortName}</span>
                    {isCurrentMonth && (
                      <span
                        className={`text-[9px] leading-none mt-0.5 ${
                          isSelected ? 'text-white/90' : 'text-[#FF5A36]'
                        }`}
                      >
                        Now
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Month Details */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Left Visual & Weather Card */}
              <div className="lg:col-span-4 rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-[#0E131F] overflow-hidden flex flex-col">
                <div className="relative aspect-[16/9] bg-slate-900">
                  <img
                    src={activeMonth.heroImage}
                    alt={`${activeMonth.fullName} in Sri Lanka`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                  <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                    <div className="text-[11px] font-medium text-cyan-300">
                      {activeMonth.poyaName}
                    </div>
                    <h4 className="text-xl font-black leading-tight mt-0.5">
                      {activeMonth.fullName} in Sri Lanka
                    </h4>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#FF5A36]">
                      <Sun className="w-4 h-4 shrink-0" />
                      <span>Where to Go This Month</span>
                    </div>
                    <div className="text-sm font-bold text-gray-900 dark:text-white">
                      {activeMonth.bestCoasts}
                    </div>
                    <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                      {activeMonth.monsoonNote}
                    </p>
                  </div>

                  {onSelectCategory && (
                    <button
                      type="button"
                      onClick={() => onSelectCategory('Holiday Homes')}
                      className="w-full py-2 px-4 min-h-[40px] rounded-xl bg-gray-900 dark:bg-[#FF5A36] text-white text-xs font-bold whitespace-nowrap cursor-pointer hover:opacity-90 transition-opacity"
                    >
                      Explore Stays for {activeMonth.fullName}
                    </button>
                  )}
                </div>
              </div>

              {/* Middle: Festivals & Cultural Events */}
              <div className="lg:col-span-4 rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-[#0E131F] p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-900 dark:text-white pb-2.5 border-b border-gray-200 dark:border-slate-800">
                  <Sparkles className="w-4 h-4 text-[#FF5A36]" />
                  <span>Festivals & Poya Highlights</span>
                </div>
                <div className="space-y-3">
                  {activeMonth.festivals.map((fest) => (
                    <div
                      key={fest.name}
                      className="rounded-xl bg-white dark:bg-[#171B26] border border-gray-200/80 dark:border-slate-800 p-3 space-y-1"
                    >
                      <div className="font-extrabold text-xs sm:text-sm text-gray-900 dark:text-white">
                        {fest.name}
                      </div>
                      <div className="text-[11px] font-semibold text-[#FF5A36]">{fest.location}</div>
                      <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                        {fest.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Wildlife, Whales & Surf Windows */}
              <div className="lg:col-span-4 rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-[#0E131F] p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-900 dark:text-white pb-2.5 border-b border-gray-200 dark:border-slate-800">
                  <Binoculars className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Wildlife, Whales & Surf Tracker</span>
                </div>
                <div className="space-y-3">
                  {activeMonth.wildlifeAndSurf.map((w) => (
                    <div
                      key={`${w.tag}-${w.spot}`}
                      className="rounded-xl bg-white dark:bg-[#171B26] border border-gray-200/80 dark:border-slate-800 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                          {w.tag}
                        </span>
                        <span className="font-semibold text-gray-500 dark:text-slate-400 truncate">
                          {w.spot}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                        {w.note}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-gray-200 dark:border-slate-800 text-[11px] text-gray-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Waves className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                  <span>Sri Lanka stays warm year-round — simply follow the dry coast!</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
