import type {
  HarvestStatus,
  OrderStatus,
  PlatformSettings,
  ProductCategory,
  UserRole,
  VerificationStatus,
} from './types';

export const HERO_IMAGE = '/src/assets/images/hero_ph_agritech_1797855537463.jpg';
export const INTERCROPPING_IMAGE = '/src/assets/images/coconut_intercropping_guide_1797823880745.jpg';
export const COMMUNITY_IMAGE = '/src/assets/images/community_coop_gathering_1797855538777.jpg';
export const LANDSCAPE_IMAGE = '/src/assets/images/hero_marinduque_farm_1797823879465.jpg';

export const CATEGORY_IMAGES: Partial<Record<ProductCategory, string>> = {
  coconut: '/src/assets/images/cat_coconut_products_1797823878704.jpg',
  vegetables: '/src/assets/images/cat_fresh_vegetables_1797823878859.jpg',
  fruits: '/src/assets/images/cat_tropical_fruits_1797823880964.jpg',
  root_crops: '/src/assets/images/cat_root_crops_1797823880771.jpg',
  rice_grains: '/src/assets/images/cat_rice_grains_1797855536260.jpg',
  poultry_eggs: '/src/assets/images/cat_poultry_eggs_1797855539413.jpg',
};

export const MARINDUQUE_MUNICIPALITIES = [
  'Boac',
  'Buenavista',
  'Gasan',
  'Mogpog',
  'Santa Cruz',
  'Torrijos',
] as const;

export const PROVINCES = [
  'Marinduque',
  'Oriental Mindoro',
  'Occidental Mindoro',
  'Romblon',
  'Palawan',
  'Quezon',
  'Batangas',
  'Laguna',
  'Cavite',
  'Metro Manila',
  'Other Province',
] as const;

export const ROLE_META: Record<UserRole, { label: string; description: string }> = {
  farmer: {
    label: 'Farmer',
    description: 'Sell harvests directly, manage farm plots, and learn intercropping.',
  },
  buyer: {
    label: 'Buyer',
    description: 'Source fresh Marinduque produce directly from local growers.',
  },
  seller: {
    label: 'Agricultural Seller',
    description: 'Offer seeds, seedlings, tools, and value-added farm products.',
  },
  rider: {
    label: 'Delivery Rider',
    description: 'Accept local farm-to-buyer delivery requests across municipalities.',
  },
  cooperative: {
    label: 'Cooperative',
    description: 'Coordinate member farmers, group listings, and collective harvests.',
  },
  organization: {
    label: 'Organization',
    description: 'Share training events, agricultural programs, and member updates.',
  },
};

export const PUBLIC_USER_ROLES = [
  'farmer',
  'buyer',
  'seller',
  'rider',
  'cooperative',
  'organization',
] as const;

export const COMMUNITY_POST_KINDS = [
  'discussion',
  'tip',
  'story',
  'event',
  'announcement',
  'group_harvest',
] as const;

export const COOP_ORG_TYPES = [
  'cooperative',
  'association',
  'lgu_partner',
  'ngo',
] as const;

export const PRODUCT_CATEGORIES: {
  id: ProductCategory;
  label: string;
  shortLabel: string;
  image?: string;
}[] = [
  { id: 'coconut', label: 'Coconut and Coconut Products', shortLabel: 'Coconut', image: CATEGORY_IMAGES.coconut },
  { id: 'fruits', label: 'Fruits', shortLabel: 'Fruits', image: CATEGORY_IMAGES.fruits },
  { id: 'vegetables', label: 'Vegetables', shortLabel: 'Vegetables', image: CATEGORY_IMAGES.vegetables },
  { id: 'rice_grains', label: 'Rice and Grains', shortLabel: 'Rice & Grains', image: CATEGORY_IMAGES.rice_grains },
  { id: 'root_crops', label: 'Root Crops', shortLabel: 'Root Crops', image: CATEGORY_IMAGES.root_crops },
  { id: 'livestock', label: 'Livestock', shortLabel: 'Livestock' },
  { id: 'poultry_eggs', label: 'Poultry and Eggs', shortLabel: 'Poultry & Eggs', image: CATEGORY_IMAGES.poultry_eggs },
  { id: 'fish_seafood', label: 'Fish and Seafood', shortLabel: 'Fish & Seafood' },
  { id: 'herbs_spices', label: 'Herbs and Spices', shortLabel: 'Herbs & Spices' },
  { id: 'processed', label: 'Processed Agricultural Products', shortLabel: 'Processed Goods' },
  { id: 'seeds', label: 'Seeds and Planting Materials', shortLabel: 'Seeds & Plants' },
  { id: 'other', label: 'Other Agricultural Products', shortLabel: 'Other Products' },
];

export const PRODUCT_UNITS = [
  'kg',
  'gram',
  'piece',
  'bundle',
  'sack',
  'basket',
  'box',
  'liter',
  'dozen',
  'other',
] as const;

export const PRODUCT_UNIT_LABEL: Record<string, string> = {
  kg: 'Per kilogram (kg)',
  gram: 'Per gram (g)',
  piece: 'Per piece',
  bundle: 'Per bundle',
  sack: 'Per sack',
  basket: 'Per basket',
  box: 'Per box',
  liter: 'Per liter (L)',
  dozen: 'Per dozen',
  other: 'Other custom unit',
};

export const HARVEST_STATUS_LABEL: Record<HarvestStatus, string> = {
  available_now: 'Available now · Confirmed stock',
  ready_to_harvest: 'Ready to harvest · Estimated',
  pre_harvest: 'Pre-harvest · Expected date',
};

export const HARVEST_META: Record<
  HarvestStatus,
  {
    shortLabel: string;
    stockQualifier: string;
    priceQualifier: string;
    badgeTone: string;
    description: string;
  }
> = {
  available_now: {
    shortLabel: 'Available Now',
    stockQualifier: 'Confirmed stock',
    priceQualifier: 'Current price',
    badgeTone: 'text-[#14532D] bg-[#ECFDF3] border-[#14532D]/20',
    description: 'Harvested and ready for direct buyer inquiry and pickup/coordination.',
  },
  ready_to_harvest: {
    shortLabel: 'Ready to Harvest',
    stockQualifier: 'Estimated quantity',
    priceQualifier: 'Estimated price',
    badgeTone: 'text-[#713F12] bg-[#FEF9C3] border-[#EAB308]/40',
    description: 'Approaching harvest window. Quantities and dates are estimates until confirmed by the farmer.',
  },
  pre_harvest: {
    shortLabel: 'Pre-Harvest',
    stockQualifier: 'Estimated quantity',
    priceQualifier: 'Estimated price',
    badgeTone: 'text-[#795548] bg-[#F5F0EB] border-[#795548]/25',
    description: 'Still growing. Never automatically treated as confirmed available inventory.',
  },
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready_for_pickup: 'Ready for Pickup',
  out_for_delivery: 'Out for Delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
  disputed: 'Disputed',
};

export const ORDER_STATUS_TONE: Record<OrderStatus, string> = {
  pending: 'border-[#EAB308]/50 bg-[#FEF9C3] text-[#713F12]',
  accepted: 'border-[#14532D]/25 bg-[#ECFDF3] text-[#14532D]',
  preparing: 'border-[#14532D]/30 bg-[#ECFDF3] text-[#14532D]',
  ready_for_pickup: 'border-[#22C55E]/40 bg-[#F0FDF4] text-[#14532D]',
  out_for_delivery: 'border-[#22C55E]/40 bg-[#F0FDF4] text-[#14532D]',
  completed: 'border-[#14532D]/30 bg-[#14532D] text-white',
  cancelled: 'border-[#9B2C2C]/30 bg-[#FFF5F5] text-[#9B2C2C]',
  disputed: 'border-[#9A3412]/35 bg-[#FFF7ED] text-[#9A3412]',
};

export const PAYMENT_STATUS_META: Record<
  string,
  { label: string; tone: string }
> = {
  pending: { label: 'Pending', tone: 'border-[#EAB308]/40 bg-[#FEF9C3] text-[#713F12]' },
  awaiting_payment: { label: 'Awaiting Payment', tone: 'border-[#EAB308]/40 bg-[#FEF9C3] text-[#713F12]' },
  payment_submitted: { label: 'Payment Submitted', tone: 'border-[#0369A1]/30 bg-[#F0F9FF] text-[#0369A1]' },
  paid: { label: 'Paid (Confirmed)', tone: 'border-[#14532D]/30 bg-[#ECFDF3] text-[#14532D]' },
  confirmed: { label: 'Paid (Confirmed)', tone: 'border-[#14532D]/30 bg-[#ECFDF3] text-[#14532D]' },
  unpaid: { label: 'Pending', tone: 'border-[#EAB308]/40 bg-[#FEF9C3] text-[#713F12]' },
  pending_confirmation: { label: 'Payment Submitted', tone: 'border-[#0369A1]/30 bg-[#F0F9FF] text-[#0369A1]' },
  failed: { label: 'Failed', tone: 'border-[#9B2C2C]/30 bg-[#FFF5F5] text-[#9B2C2C]' },
  refunded: { label: 'Refunded', tone: 'border-[#795548]/30 bg-[#F5F0EB] text-[#795548]' },
  partially_refunded: { label: 'Partially Refunded', tone: 'border-[#795548]/30 bg-[#F5F0EB] text-[#795548]' },
};

export const PAYMENT_METHOD_LABEL: Record<'cod' | 'agreed_offline', { title: string; description: string }> = {
  cod: {
    title: 'Cash on Delivery / Pickup',
    description: 'Pay in cash directly upon successful delivery or pickup. Payment remains Pending until confirmed.',
  },
  agreed_offline: {
    title: 'Agreed Offline Payment',
    description: 'Follow an explicitly agreed offline payment arrangement (e.g., bank transfer or mobile wallet arranged with the farmer). Upload proof so the seller can confirm receipt—never automatically marked paid.',
  },
};

export const DELIVERY_METHOD_META: Record<
  'delivery' | 'farm_pickup' | 'seller_pickup',
  { label: string; description: string }
> = {
  delivery: {
    label: 'Local Delivery',
    description: 'Delivered to your specified barangay and address in Marinduque. Standard same-town / cross-town fee applies.',
  },
  farm_pickup: {
    label: 'Farm Pickup (₱0 fee)',
    description: 'Pick up directly at the farmer’s location after the seller marks the order Ready for Pickup.',
  },
  seller_pickup: {
    label: 'Seller-Arranged Pickup (₱0 fee)',
    description: 'Coordinate a convenient meeting point or market drop-off directly with the farmer.',
  },
};

export const VERIFICATION_STATUS_META: Record<
  Exclude<VerificationStatus, 'unverified' | 'pending'>,
  { label: string; description: string }
> = {
  not_applied: {
    label: 'Not Applied',
    description: 'Submit an application when your farm details are ready for manual review.',
  },
  pending_review: {
    label: 'Pending Review',
    description: 'Your verification application is waiting in the administrator review queue.',
  },
  under_review: {
    label: 'Under Review',
    description: 'An AgriGo administrator is currently reviewing your submitted farm details.',
  },
  verified: {
    label: 'Verified Farmer',
    description: 'Manually reviewed and verified by an AgriGo administrator.',
  },
  info_required: {
    label: 'Additional Info Required',
    description: 'Please update the requested information below and resubmit for review.',
  },
  rejected: {
    label: 'Needs Revision / Rejected',
    description: 'Your previous application was not approved. Review admin notes before reapplying.',
  },
};

export function normalizeVerificationStatus(
  status?: VerificationStatus | null
): Exclude<VerificationStatus, 'unverified' | 'pending'> {
  if (!status || status === 'unverified') return 'not_applied';
  if (status === 'pending') return 'pending_review';
  return status;
}

export const LAND_OWNERSHIP_OPTIONS = [
  'Owned',
  'Tenant / Shared',
  'Leased',
  'Family Land',
  'Cooperative Managed',
  'Agrarian Reform Beneficiary (ARB)',
  'Other',
] as const;

export const AGRICULTURAL_ACTIVITY_OPTIONS = [
  'Crop Farming',
  'Coconut Production',
  'Vegetable Gardening',
  'Fruit Orchards',
  'Rice & Grains',
  'Root Crop Production',
  'Livestock Raising',
  'Poultry & Eggs',
  'Fisheries & Aquaculture',
  'Food Processing / Value-Adding',
  'Seedling Nursery',
] as const;

export const FARMING_METHOD_OPTIONS = [
  'Conventional',
  'Organic / Natural',
  'Intercropping / Multi-cropping',
  'Integrated Farming',
  'Low-input Sustainable',
  'Hydroponics / Urban',
] as const;

export const HARVEST_PERIOD_OPTIONS = [
  'Year-round',
  'Quarterly (Every 3 months)',
  'Every 45–60 days (Coconut cycle)',
  'Dry Season (Dec–May)',
  'Wet Season (Jun–Nov)',
  'Q1 (Jan–Mar)',
  'Q2 (Apr–Jun)',
  'Q3 (Jul–Sep)',
  'Q4 (Oct–Dec)',
] as const;

export const DEFAULT_SETTINGS: PlatformSettings = {
  commissionRatePct: 3,
  featuredFarmMonthly: 99,
  premiumDashboardMonthly: 149,
  farmBusinessMonthly: 99,
  adPlacementMonthly: 199,
  baseDeliveryFee: 45,
  crossMunicipalityFee: 85,
};

export interface LearningGuide {
  id: string;
  category: string;
  title: string;
  readTime: string;
  summary: string;
  conditions: string;
  steps: string[];
  caution: string;
}

export const COCONUT_AND_FARM_GUIDES: LearningGuide[] = [
  {
    id: 'coconut-root-intercrop',
    category: 'Coconut Intercropping',
    title: 'Root crops beneath mature coconut palms',
    readTime: '5 min read',
    summary:
      'Utilize partial sunlight between coconut rows spaced 8–10 meters apart by establishing kamote, cassava, or purple ube yam.',
    conditions: 'Best under mature palms (8+ years) with filtered light, well-drained loam soil, and clear drainage canals.',
    steps: [
      'Measure and keep a 1.5–2 m clear ring around each coconut trunk to protect feeder roots and allow safe nut collection.',
      'Loosen inter-row soil gently without deep plowing near the palm base; incorporate composted coconut husks or dried manure where available.',
      'Match shade tolerance: gabi (taro) and ginger thrive in heavier shade, while kamote and cassava prefer wider sunlight windows.',
      'Rotate root crops with nitrogen-fixing legumes (munggo or sitao) after harvest to help preserve soil fertility.',
    ],
    caution: 'Yields vary widely with rainfall, soil pH, coconut spacing, and pest pressure. Treat sample budgets strictly as planning estimates.',
  },
  {
    id: 'coconut-banana-system',
    category: 'Multi-Cropping Systems',
    title: 'Coconut and banana layered canopy system',
    readTime: '4 min read',
    summary:
      'Introduce Saba or Lakatan bananas between wider palm rows to generate steadier harvests between 45–60 day coconut picking cycles.',
    conditions: 'Requires consistent moisture, wind protection, and clean, disease-free planting suckers.',
    steps: [
      'Inspect coconut spacing first: avoid crowding bananas under young (under 6 years) or tightly planted groves.',
      'Maintain at least 2.5–3 m distance from coconut trunks and prune yellowing banana leaves to encourage airflow.',
      'Use fallen coconut fronds as mulch between strips to reduce moisture loss during dry months in Marinduque.',
      'Monitor regularly for leaf spots or bunchy top symptoms and remove affected material carefully with local technician advice.',
    ],
    caution: 'Avoid planting unverified suckers from distant areas; ask your Municipal Agriculture Office about clean planting materials.',
  },
  {
    id: 'coconut-spices-veg',
    category: 'Vegetables & Spices',
    title: 'High-value spices and lowland vegetables under canopy',
    readTime: '4 min read',
    summary:
      'Ginger, turmeric (luyang dilaw), sili, okra, and leafy greens can diversify monthly household cash flow while protecting soil cover.',
    conditions: 'Well-drained raised beds, reliable watering during dry season, and organic mulching.',
    steps: [
      'Start with raised beds aligned perpendicular to gentle slopes to reduce rainwater erosion.',
      'Grow ginger and turmeric in shadier inner strips while placing sun-loving eggplant, okra, and sitao along clearer edges.',
      'Log seed, labor, water, and transport costs in the AgriGo Farm Expense Log to compute your true break-even price.',
      'Stagger planting dates by 2–3 weeks so harvests align with local market day demand.',
    ],
    caution: 'Do not apply unlabelled chemical sprays. Practice field sanitation, manual weeding, and early monitoring first.',
  },
  {
    id: 'coconut-livestock-value',
    category: 'Livestock & Value-Adding',
    title: 'Small livestock integration and value-added coconut products',
    readTime: '6 min read',
    summary:
      'Combine native chickens or goats responsibly with coconut groves, and explore small-batch coconut vinegar, copra quality grading, or virgin coconut oil.',
    conditions: 'Fenced rotational grazing zones away from young palm shoots and hygienic processing space for food products.',
    steps: [
      'Protect young coconut seedlings with sturdy fencing before introducing goats or free-range poultry.',
      'Collect manure for composting before applying away from active water runoff.',
      'Compare net returns of selling fresh husked nuts versus dried copra, coco vinegar, or cold-pressed oil after labor and packaging costs.',
      'Check local sanitation and labeling requirements before selling processed food products to broader markets.',
    ],
    caution: 'Always consult food safety rules and veterinary guidance for animal health and processed food sales.',
  },
  {
    id: 'pricing-basics',
    category: 'Farm Business Education',
    title: 'Setting fair farm-gate prices without selling at a loss',
    readTime: '4 min read',
    summary:
      'Simple cost-plus and market-check method so farmers know their exact break-even per kilogram, sack, or bundle.',
    conditions: 'Record all direct expenses (seeds, labor, sacks, hauling, platform fees) in each harvest cycle.',
    steps: [
      'Sum total cycle expenses plus a fair allowance for your own family labor.',
      'Divide total cost by conservative marketable harvest volume (after spoilage/grading losses).',
      'Factor in AgriGo’s 3% commission only on completed sales (e.g., ₱1,000 sale = ₱30 fee, ₱970 proceeds before other costs).',
      'Review local Boac, Santa Cruz, or municipal public market prices weekly to keep listings competitive.',
    ],
    caution: 'Market prices fluctuate seasonally. This formula is an educational decision tool, not a profit guarantee.',
  },
];

export function formatPHP(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatDate(value?: string | { toDate?: () => Date } | null): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value.toDate?.();
  if (!date || Number.isNaN(date.getTime())) return typeof value === 'string' ? value : '—';
  return date.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export interface CompletionCheck {
  key: string;
  label: string;
  done: boolean;
  section: 'personal' | 'farm' | 'crops' | 'photos';
}

export function getProfileCompletionDetails(p: {
  displayName?: string;
  farmName?: string;
  bio?: string;
  municipality?: string;
  barangay?: string;
  farmSizeHa?: number;
  landTenure?: string;
  primaryCrops?: string[];
  farmingMethods?: string[];
  expectedHarvestPeriods?: string[];
  farmingYears?: number;
  avatarMediaId?: string;
  role?: string;
}): { percent: number; checklist: CompletionCheck[] } {
  const checklist: CompletionCheck[] =
    p.role === 'farmer'
      ? [
          { key: 'name', label: 'Full name', done: !!p.displayName?.trim(), section: 'personal' },
          { key: 'avatar', label: 'Profile photograph', done: !!p.avatarMediaId, section: 'photos' },
          { key: 'location', label: 'Municipality & barangay', done: !!p.municipality?.trim() && !!p.barangay?.trim(), section: 'personal' },
          { key: 'farmName', label: 'Farm name', done: !!p.farmName?.trim(), section: 'farm' },
          { key: 'bio', label: 'Farm description', done: !!p.bio?.trim(), section: 'farm' },
          { key: 'size', label: 'Farm size', done: typeof p.farmSizeHa === 'number' && p.farmSizeHa > 0, section: 'farm' },
          { key: 'tenure', label: 'Land arrangement', done: !!p.landTenure?.trim(), section: 'farm' },
          { key: 'years', label: 'Farming experience', done: typeof p.farmingYears === 'number' && p.farmingYears >= 0, section: 'farm' },
          { key: 'crops', label: 'Primary crops', done: Array.isArray(p.primaryCrops) && p.primaryCrops.length > 0, section: 'crops' },
          { key: 'methods', label: 'Farming methods', done: Array.isArray(p.farmingMethods) && p.farmingMethods.length > 0, section: 'crops' },
          { key: 'harvest', label: 'Expected harvest period', done: Array.isArray(p.expectedHarvestPeriods) && p.expectedHarvestPeriods.length > 0, section: 'crops' },
        ]
      : [
          { key: 'name', label: 'Full name', done: !!p.displayName?.trim(), section: 'personal' },
          { key: 'avatar', label: 'Profile photograph', done: !!p.avatarMediaId, section: 'photos' },
          { key: 'location', label: 'Municipality & barangay', done: !!p.municipality?.trim() && !!p.barangay?.trim(), section: 'personal' },
          { key: 'bio', label: 'Short introduction', done: !!p.bio?.trim(), section: 'farm' },
        ];
  const done = checklist.filter((c) => c.done).length;
  return {
    percent: Math.round((done / checklist.length) * 100),
    checklist,
  };
}

export function calculateProfileCompletion(p: Parameters<typeof getProfileCompletionDetails>[0]): number {
  return getProfileCompletionDetails(p).percent;
}
