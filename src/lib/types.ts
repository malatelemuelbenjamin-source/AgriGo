import type { Timestamp } from 'firebase/firestore';

export type UserRole =
  | 'farmer'
  | 'buyer'
  | 'seller'
  | 'rider'
  | 'cooperative'
  | 'organization';

export type VerificationStatus =
  | 'not_applied'
  | 'pending_review'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'info_required'
  | 'unverified'
  | 'pending';

export type AccountStatus = 'active' | 'restricted' | 'suspended';

export type PreferredLanguage = 'en' | 'fil';

export type FarmSizeUnit = 'hectares' | 'sqm';

export type ProfileSection = 'personal' | 'addresses' | 'farm' | 'crops' | 'photos' | 'verification';

export type ProductCategory =
  | 'coconut'
  | 'vegetables'
  | 'fruits'
  | 'rice_grains'
  | 'root_crops'
  | 'livestock'
  | 'poultry_eggs'
  | 'fish_seafood'
  | 'herbs_spices'
  | 'processed'
  | 'seeds'
  | 'other';

export type HarvestStatus = 'pre_harvest' | 'ready_to_harvest' | 'available_now';

export type ProductListingStatus = 'active' | 'draft' | 'paused' | 'archived' | 'sold_out';

export type AvailabilityStatus = 'confirmed' | 'estimated' | 'unavailable';

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export type PaymentStatus =
  | 'pending'
  | 'awaiting_payment'
  | 'payment_submitted'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded'
  | 'unpaid'
  | 'pending_confirmation'
  | 'confirmed';

export type DeliveryMethod = 'delivery' | 'farm_pickup' | 'seller_pickup';

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  contactPhone: string;
  municipality: string;
  barangay: string;
  addressLine: string;
  instructions?: string;
  isDefault?: boolean;
}

export type SubscriptionTier =
  | 'free'
  | 'featured_farm'
  | 'premium_dashboard'
  | 'farm_business';

export interface UserPrivate {
  uid: string;
  email: string;
  phone?: string;
  address?: string;
  savedAddresses?: SavedAddress[];
  role: UserRole;
  displayName: string;
  preferredLanguage?: PreferredLanguage;
  accountStatus?: AccountStatus;
  privacyPublicPhone?: boolean;
  privacyPublicLocation?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PublicProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  farmId?: string;
  farmName?: string;
  bio?: string;
  municipality?: string;
  barangay?: string;
  province?: string;
  preferredLanguage?: PreferredLanguage;
  farmSizeHa?: number;
  sizeUnit?: FarmSizeUnit;
  landTenure?: string;
  primaryActivities?: string[];
  primaryCrops?: string[];
  secondaryCrops?: string[];
  agriculturalProducts?: string[];
  farmingMethods?: string[];
  expectedHarvestPeriods?: string[];
  farmingYears?: number;
  vehicleType?: string;
  serviceMunicipalities?: string[];
  riderAvailable?: boolean;
  avatarMediaId?: string;
  coverMediaId?: string;
  farmGalleryIds?: string[];
  verificationStatus: VerificationStatus;
  verificationNote?: string;
  featured?: boolean;
  subscriptionTier?: SubscriptionTier;
  profileCompletion?: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface FarmProfile {
  id: string;
  ownerId: string;
  farmName: string;
  description?: string;
  locationText?: string;
  municipality?: string;
  barangay?: string;
  province?: string;
  farmSize?: number;
  sizeUnit?: FarmSizeUnit;
  landOwnership?: string;
  yearsExperience?: number;
  primaryActivities?: string[];
  primaryCrops?: string[];
  secondaryCrops?: string[];
  agriculturalProducts?: string[];
  farmingMethods?: string[];
  expectedHarvestPeriods?: string[];
  productionInfo?: string;
  coverMediaId?: string;
  galleryIds?: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface FarmerVerification {
  id: string;
  userId: string;
  applicantName: string;
  farmName?: string;
  municipality?: string;
  barangay?: string;
  province?: string;
  applicationStatus: Exclude<VerificationStatus, 'unverified' | 'pending'>;
  applicantNotes?: string;
  farmingSummary?: string;
  cropSummary?: string;
  requestedInfo?: string;
  reviewedBy?: string;
  reviewedAt?: Timestamp;
  reviewNotes?: string;
  submittedAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Product {
  id: string;
  sellerId: string;
  sellerName?: string;
  farmId?: string;
  farmName?: string;
  sellerVerified?: boolean;
  title: string;
  description?: string;
  category: ProductCategory;
  price: number;
  unit: string;
  customUnit?: string;
  availableQty: number;
  minOrderQty: number;
  municipality?: string;
  barangay?: string;
  province?: string;
  harvestStatus: HarvestStatus;
  harvestType?: HarvestStatus;
  availabilityStatus?: AvailabilityStatus;
  harvestDate?: string;
  condition?: string;
  status: ProductListingStatus;
  featured?: boolean;
  isGroupListing?: boolean;
  coopId?: string;
  mainImageId?: string;
  imageIds?: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CartItem {
  productId: string;
  title: string;
  unit: string;
  price: number;
  quantity: number;
  minOrderQty: number;
  availableQty: number;
  sellerId: string;
  sellerName: string;
  farmName?: string;
  municipality: string;
  category: ProductCategory;
  harvestStatus?: HarvestStatus;
  availabilityStatus?: AvailabilityStatus;
  imageId?: string;
}

export interface OrderItemSnapshot {
  productId: string;
  title: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  lineSubtotal: number;
  category?: string;
  imageId?: string;
  municipality?: string;
}

export interface OrderStatusHistoryEntry {
  status: string;
  actorUid: string;
  actorRole: string;
  note?: string;
  at: number;
}

export interface OrderDeliveryDetails {
  buyerName: string;
  contactPhone: string;
  municipality: string;
  barangay: string;
  addressLine: string;
  instructions?: string;
}

export interface Order {
  id: string;
  orderCode: string;
  checkoutGroupId?: string;
  checkoutRefCode?: string;
  buyerId: string;
  buyerName?: string;
  buyerPhone?: string;
  sellerId: string;
  sellerName?: string;
  farmName?: string;
  riderId?: string;
  productId: string;
  productTitle: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  items?: OrderItemSnapshot[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  commissionRate?: number;
  commissionAmount?: number;
  farmerProceeds?: number;
  fulfillmentType: 'delivery' | 'pickup';
  deliveryMethod?: DeliveryMethod;
  paymentId?: string;
  paymentMethod: 'cod' | 'agreed_offline';
  paymentStatus: PaymentStatus;
  pickupMunicipality?: string;
  deliveryMunicipality?: string;
  deliveryBarangay?: string;
  deliveryAddress?: string;
  deliveryDetails?: OrderDeliveryDetails;
  notes?: string;
  disputeReason?: string;
  cancelReason?: string;
  status: OrderStatus;
  statusHistory?: OrderStatusHistoryEntry[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CheckoutGroup {
  id: string;
  groupId: string;
  groupRefCode: string;
  buyerUid: string;
  buyerName: string;
  sellerOrderIds: string[];
  sellerCount: number;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  deliveryMethod: DeliveryMethod;
  paymentMethod: 'cod' | 'agreed_offline';
  overallStatus: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PaymentHistoryEntry {
  status: string;
  action?: string;
  actorUid: string;
  actorRole: string;
  note?: string;
  evidenceReference?: string;
  refundAmount?: number;
  at: number;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderCode: string;
  checkoutGroupId?: string;
  buyerUid: string;
  sellerUid: string;
  paymentMethod: 'cod' | 'agreed_offline';
  amount: number;
  status: PaymentStatus;
  evidenceReference?: string;
  evidenceNote?: string;
  evidenceId?: string;
  confirmedBy?: string;
  history: PaymentHistoryEntry[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PaymentEvidence {
  id: string;
  orderId: string;
  paymentId: string;
  buyerUid: string;
  sellerUid: string;
  dataUrl: string;
  reference?: string;
  note?: string;
  createdAt: Timestamp;
}

export interface InventoryEvent {
  id: string;
  productId: string;
  sellerUid: string;
  orderId: string;
  orderCode: string;
  eventType: 'reserve' | 'release';
  quantityDelta: number;
  previousQty: number;
  newQty: number;
  createdAt: Timestamp;
}

export interface CommissionRecord {
  id: string;
  orderId: string;
  orderCode: string;
  sellerId: string;
  buyerId: string;
  grossAmount: number;
  commissionRate: number;
  commissionAmount: number;
  farmerProceeds: number;
  adjustmentAmount?: number;
  adjustmentNote?: string;
  status: 'recorded' | 'adjusted' | 'refunded';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Delivery {
  id: string;
  orderId: string;
  orderCode: string;
  buyerId: string;
  sellerId: string;
  riderId?: string;
  riderName?: string;
  pickupLocation: string;
  destination: string;
  fee: number;
  status: 'open' | 'accepted' | 'picked_up' | 'delivered' | 'cancelled';
  proofMediaId?: string;
  proofNote?: string;
  gpsConsent?: boolean;
  lastLat?: number;
  lastLng?: number;
  lastGpsAt?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface FarmPlan {
  id: string;
  ownerId: string;
  plotName: string;
  crop: string;
  intercrop?: string;
  areaSqm?: number;
  plantingDate: string;
  expectedHarvestDate: string;
  estimatedYieldKg?: number;
  rotationNext?: string;
  status: 'planned' | 'planted' | 'growing' | 'harvested';
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface FarmExpense {
  id: string;
  ownerId: string;
  category: 'seeds' | 'fertilizer' | 'labor' | 'tools' | 'transport' | 'irrigation' | 'other';
  description: string;
  crop?: string;
  amount: number;
  entryDate: string;
  entryType: 'expense' | 'activity' | 'harvest_income';
  createdAt: Timestamp;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorRole?: string;
  kind: 'discussion' | 'tip' | 'story' | 'event' | 'announcement' | 'group_harvest';
  title: string;
  body: string;
  municipality?: string;
  eventDate?: string;
  imageMediaId?: string;
  flagged: boolean;
  flagReason?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Cooperative {
  id: string;
  ownerId: string;
  name: string;
  orgType: 'cooperative' | 'association' | 'lgu_partner' | 'ngo';
  municipality: string;
  description?: string;
  focusCrops?: string[];
  verificationStatus: VerificationStatus;
  memberCount?: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface CoopMember {
  id: string;
  coopId: string;
  userId: string;
  memberName: string;
  role?: string;
  note?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SubscriptionRequest {
  id: string;
  userId: string;
  userName: string;
  planId: 'featured_farm' | 'premium_dashboard' | 'farm_business' | 'ag_ad';
  monthlyFee: number;
  note?: string;
  status: 'requested' | 'approved' | 'active' | 'cancelled' | 'rejected';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  kind: 'order' | 'delivery' | 'verification' | 'community' | 'system';
  read: boolean;
  createdAt: Timestamp;
}

export interface PlatformSettings {
  commissionRatePct: number;
  featuredFarmMonthly: number;
  premiumDashboardMonthly: number;
  farmBusinessMonthly: number;
  adPlacementMonthly: number;
  baseDeliveryFee: number;
  crossMunicipalityFee: number;
  updatedAt?: Timestamp;
}

export type AppView =
  | 'landing'
  | 'marketplace'
  | 'my_products'
  | 'farmers'
  | 'dashboard'
  | 'farm_manager'
  | 'orders'
  | 'delivery'
  | 'assistant'
  | 'community'
  | 'revenue'
  | 'profile'
  | 'admin';
