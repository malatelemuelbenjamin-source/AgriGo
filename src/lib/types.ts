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

export type VehicleCategory =
  | 'motorcycle'
  | 'tricycle'
  | 'bicycle'
  | 'multicab'
  | 'pickup'
  | 'van'
  | 'other';

export type RiderApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'suspended';

export type RiderAvailabilityStatus = 'online' | 'offline' | 'busy' | 'suspended';

export type DeliveryStatus =
  | 'open'
  | 'accepted'
  | 'awaiting_assignment'
  | 'assigned'
  | 'rider_accepted'
  | 'going_to_pickup'
  | 'arrived_at_pickup'
  | 'picked_up'
  | 'in_transit'
  | 'arrived_at_destination'
  | 'delivered'
  | 'failed_delivery'
  | 'cancelled'
  | 'returned';

export interface Delivery {
  id: string;
  deliveryRefCode?: string;
  orderId: string;
  orderCode: string;
  buyerId: string;
  buyerName?: string;
  buyerPhone?: string;
  sellerId: string;
  sellerName?: string;
  riderId?: string;
  riderName?: string;
  vehicleType?: VehicleCategory | string;
  pickupMunicipality?: string;
  destinationMunicipality?: string;
  pickupLocation: string;
  destination: string;
  fee: number;
  status: DeliveryStatus;
  assignmentId?: string;
  assignedBy?: string;
  proofMediaId?: string;
  proofNote?: string;
  recipientName?: string;
  pickupConfirmedAt?: string;
  deliveredAt?: string;
  failedReason?: string;
  returnNote?: string;
  disputeReason?: string;
  gpsConsent?: boolean;
  lastLat?: number;
  lastLng?: number;
  lastGpsAt?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RiderApplication {
  id: string;
  userId: string;
  fullName: string;
  contactNumber: string;
  email: string;
  municipality: string;
  completeAddress: string;
  vehicleType: VehicleCategory;
  vehicleDescription: string;
  vehicleRegistration?: string;
  profilePhotoDataUrl?: string;
  validIdDataUrl?: string;
  additionalDocDataUrl?: string;
  status: RiderApplicationStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  submittedAt?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RiderProfile {
  userId: string;
  fullName: string;
  municipality: string;
  vehicleType: VehicleCategory;
  vehicleDescription?: string;
  verificationStatus: RiderApplicationStatus;
  availabilityStatus: RiderAvailabilityStatus;
  activeDeliveryCount: number;
  completedDeliveryCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DeliveryAssignment {
  id: string;
  deliveryId: string;
  orderId: string;
  orderCode: string;
  riderId: string;
  riderName: string;
  assignedBy: string;
  method: 'admin_assign' | 'rider_offer_accept' | 'farmer_request';
  status: 'active' | 'accepted' | 'rejected' | 'reassigned' | 'completed' | 'cancelled';
  reason?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DeliveryStatusHistory {
  id: string;
  deliveryId: string;
  orderId: string;
  fromStatus: string;
  toStatus: string;
  actorUid: string;
  actorRole: string;
  note?: string;
  at: number;
  createdAt: Timestamp;
}

export interface DeliveryEvidence {
  id: string;
  deliveryId: string;
  orderId: string;
  buyerId: string;
  sellerId: string;
  riderId?: string;
  kind: 'pickup' | 'delivery' | 'failed' | 'return';
  photoDataUrl?: string;
  recipientName?: string;
  note?: string;
  actorUid: string;
  actorRole: string;
  capturedAt: string;
  createdAt: Timestamp;
}

export interface RiderLocation {
  deliveryId: string;
  riderId: string;
  buyerId: string;
  sellerId: string;
  lat: number;
  lng: number;
  accuracyMeters?: number;
  consented: boolean;
  active: boolean;
  updatedAtIso: string;
  updatedAt: Timestamp;
}

export interface RiderEarning {
  id: string;
  deliveryId: string;
  orderId: string;
  orderCode: string;
  riderId: string;
  grossAmount: number;
  adjustmentAmount: number;
  netAmount: number;
  status: 'pending' | 'paid' | 'held' | 'adjusted';
  payoutId?: string;
  note?: string;
  earnedAt: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RiderPayout {
  id: string;
  riderId: string;
  riderName: string;
  earningIds: string[];
  amount: number;
  reference: string;
  note?: string;
  confirmedBy: string;
  status: 'confirmed';
  paidAt: string;
  createdAt: Timestamp;
}

export interface MunicipalityRule {
  municipality: string;
  enabled: boolean;
  zone: string;
  baseFee: number;
  crossFee: number;
  specialHandlingNote?: string;
}

export interface DeliveryFeeRule {
  id: string;
  province: string;
  sameMunicipalityBaseFee: number;
  crossMunicipalityBaseFee: number;
  vehicleSurcharges: Record<VehicleCategory, number>;
  fragileHandlingFee: number;
  bulkyHandlingFee: number;
  pairOverrides: Record<string, number>;
  municipalityCoverage: Record<string, MunicipalityRule>;
  changeHistory: { actorUid: string; note: string; at: string }[];
  updatedBy?: string;
  updatedAt: Timestamp;
}

export type CropCategory =
  | 'coconut'
  | 'banana'
  | 'pineapple'
  | 'root_crops'
  | 'vegetables'
  | 'legumes'
  | 'fruit_trees'
  | 'corn'
  | 'rice'
  | 'other';

export type CropPlanStatus =
  | 'planned'
  | 'land_preparation'
  | 'planted'
  | 'growing'
  | 'flowering'
  | 'fruiting'
  | 'ready_for_harvest'
  | 'harvested'
  | 'completed'
  | 'cancelled';

export type CropRoleType =
  | 'primary'
  | 'secondary'
  | 'seasonal'
  | 'short_term'
  | 'long_term';

export interface FarmPlan {
  id: string;
  ownerId: string;
  plotName: string;
  crop: string;
  category?: CropCategory;
  roleType?: CropRoleType;
  plantingMethod?: string;
  intercrop?: string;
  areaSqm?: number;
  plantingDate: string;
  expectedHarvestDate: string;
  estimatedYieldKg?: number;
  actualYieldKg?: number;
  unit?: string;
  rotationNext?: string;
  status: CropPlanStatus;
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type FarmExpenseCategory =
  | 'seeds'
  | 'fertilizer'
  | 'soil_preparation'
  | 'labor'
  | 'tools'
  | 'equipment'
  | 'transport'
  | 'irrigation'
  | 'pest_management'
  | 'harvesting'
  | 'packaging'
  | 'other';

export interface FarmExpense {
  id: string;
  ownerId: string;
  category: FarmExpenseCategory;
  description: string;
  crop?: string;
  amount: number;
  entryDate: string;
  entryType: 'expense' | 'activity' | 'harvest_income';
  receiptMediaId?: string;
  activityRef?: string;
  notes?: string;
  createdAt: Timestamp;
  updatedAt?: Timestamp;
}

export type HarvestRecordStatus =
  | 'scheduled'
  | 'harvesting'
  | 'harvested'
  | 'partially_harvested'
  | 'completed';

export interface HarvestRecord {
  id: string;
  ownerId: string;
  crop: string;
  planId?: string;
  harvestDate: string;
  estimatedQty?: number;
  actualQty: number;
  unit: string;
  quality?: 'grade_a' | 'standard' | 'processing' | 'mixed';
  actualSellingPrice?: number;
  listedQty?: number;
  soldQty?: number;
  buyerInfo?: string;
  productId?: string;
  status: HarvestRecordStatus;
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type CalendarEventType =
  | 'planting'
  | 'fertilizer'
  | 'maintenance'
  | 'harvest'
  | 'custom';

export interface CropCalendarEvent {
  id: string;
  ownerId: string;
  title: string;
  eventType: CalendarEventType;
  relatedCrop?: string;
  planId?: string;
  scheduledDate: string;
  status: 'upcoming' | 'completed' | 'cancelled';
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type FarmActivityType =
  | 'land_preparation'
  | 'planting'
  | 'watering'
  | 'fertilizer_application'
  | 'pruning'
  | 'weed_management'
  | 'crop_monitoring'
  | 'pest_observation'
  | 'disease_observation'
  | 'harvesting'
  | 'farm_maintenance'
  | 'other';

export interface FarmActivity {
  id: string;
  ownerId: string;
  activityType: FarmActivityType;
  activityDate: string;
  activityTime?: string;
  relatedCrop?: string;
  description: string;
  notes?: string;
  photoMediaId?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface FarmLearningProgress {
  userId: string;
  completedModuleIds: string[];
  savedLessonIds: string[];
  quizScores?: Record<string, number>;
  preferredLang?: PreferredLanguage;
  updatedAt: Timestamp;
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

export type AiAssistantMode =
  | 'chat'
  | 'crop_recommendation'
  | 'multi_cropping'
  | 'coconut'
  | 'pest_disease'
  | 'image_analysis'
  | 'farm_insights';

export interface AiConversation {
  id: string;
  ownerId: string;
  title: string;
  mode: AiAssistantMode;
  language: PreferredLanguage;
  messageCount: number;
  lastMessagePreview?: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface AiKnowledgeCitation {
  id: string;
  title: string;
  category: string;
  source: string;
}

export interface AiMessage {
  id: string;
  conversationId: string;
  ownerId: string;
  role: 'user' | 'assistant';
  text: string;
  mode: AiAssistantMode;
  language: PreferredLanguage;
  hasImage?: boolean;
  disclaimer?: string;
  citations?: AiKnowledgeCitation[];
  model?: string;
  createdAt: Timestamp | string;
}

export interface AiFeedback {
  id: string;
  conversationId: string;
  messageId: string;
  ownerId: string;
  rating: 'helpful' | 'not_helpful';
  comment?: string;
  createdAt: Timestamp | string;
}

export type KnowledgeCategory =
  | 'coconut'
  | 'crops'
  | 'multi_cropping'
  | 'pest_disease'
  | 'soil_water'
  | 'business'
  | 'faq';

export interface KnowledgeArticle {
  id: string;
  title: string;
  category: KnowledgeCategory;
  language: PreferredLanguage;
  summary: string;
  content: string;
  tags: string[];
  source: string;
  status: 'draft' | 'published';
  createdBy?: string;
  updatedBy?: string;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface AiConfig {
  id: string;
  enabled: boolean;
  model: string;
  allowImageInput: boolean;
  maxRequestsPerMinute: number;
  maxDailyRequestsPerUser: number;
  updatedBy?: string;
  updatedAt?: Timestamp | string;
}

export interface AiUsageLog {
  id: string;
  userId: string;
  mode: string;
  model: string;
  status: 'ok' | 'error' | 'rate_limited';
  latencyMs?: number;
  hasImage?: boolean;
  kbHits?: number;
  errorCode?: string;
  errorMessage?: string;
  createdAt: Timestamp | string;
}

// ---------- PHASE 8: REVENUE & MONETIZATION ----------

export type RevenueSourceType =
  | 'commission'
  | 'subscription'
  | 'featured_product'
  | 'featured_farm'
  | 'advertisement'
  | 'logistics_service_fee'
  | 'refund_adjustment'
  | 'commission_adjustment';

export interface MonetizationConfig {
  id: string;
  commissionRatePct: number;
  logisticsPlatformFeeEnabled: boolean;
  logisticsPlatformFeeFlat: number;
  logisticsPlatformFeePct: number;
  gracePeriodDays: number;
  featuredProductPrice: number;
  featuredFarmPrice: number;
  featuredDefaultDays: number;
  adDefaultPrice: number;
  adDefaultDays: number;
  onlinePaymentsStatus: 'not_configured' | 'sandbox' | 'live';
  updatedBy?: string;
  updatedAt?: Timestamp | string;
}

export interface SubscriptionTierLimits {
  maxListings: number;
  aiDailyLimit: number;
  advancedAnalytics: boolean;
  enhancedPlanning: boolean;
  businessDashboard: boolean;
  promotionTools: boolean;
}

export interface SubscriptionTierConfig {
  id: 'free_farmer' | 'agrigo_plus' | 'agrigo_business' | string;
  name: string;
  description: string;
  price: number;
  billingPeriod: 'monthly' | 'quarterly' | 'annual';
  durationDays: number;
  active: boolean;
  isBaselineFree?: boolean;
  features: string[];
  limits: SubscriptionTierLimits;
  updatedBy?: string;
  updatedAt?: Timestamp | string;
}

export type FarmerSubscriptionStatus =
  | 'pending_payment'
  | 'active'
  | 'grace_period'
  | 'expired'
  | 'cancelled'
  | 'refunded';

export interface FarmerSubscription {
  id: string;
  ownerId: string;
  ownerName: string;
  tierId: string;
  tierName: string;
  price: number;
  billingPeriod: string;
  durationDays: number;
  gracePeriodDays: number;
  status: FarmerSubscriptionStatus;
  paymentMethod: 'offline' | 'admin_confirmed' | 'free';
  paymentReference?: string;
  paymentEvidenceNote?: string;
  paymentVerifiedBy?: string;
  startedAt?: string;
  expiresAt?: string;
  graceEndsAt?: string;
  cancelledAt?: string;
  refundAmount?: number;
  renewalCount?: number;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export type PlacementStatus =
  | 'pending_review'
  | 'approved_active'
  | 'rejected'
  | 'expired'
  | 'cancelled'
  | 'refunded';

export interface FeaturedPlacement {
  id: string;
  type: 'product' | 'farm';
  targetId: string;
  targetTitle: string;
  ownerId: string;
  ownerName: string;
  municipality: string;
  durationDays: number;
  price: number;
  status: PlacementStatus;
  sponsoredLabel: string;
  paymentReference?: string;
  paymentVerified: boolean;
  startsAt?: string;
  expiresAt?: string;
  reviewNote?: string;
  reviewedBy?: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export type AdCampaignStatus =
  | 'pending_review'
  | 'approved_active'
  | 'paused'
  | 'rejected'
  | 'expired'
  | 'refunded';

export interface AdCampaign {
  id: string;
  advertiserId: string;
  advertiserName: string;
  businessName: string;
  title: string;
  description: string;
  category: string;
  imageDataUrl?: string;
  targetUrl?: string;
  municipality: string;
  budget: number;
  durationDays: number;
  status: AdCampaignStatus;
  sponsoredLabel: string;
  paymentReference?: string;
  paymentVerified: boolean;
  impressions: number;
  clicks: number;
  startsAt?: string;
  expiresAt?: string;
  reviewNote?: string;
  reviewedBy?: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface RevenueLedgerEntry {
  id: string;
  sourceType: RevenueSourceType;
  entryType: 'revenue' | 'adjustment';
  amount: number;
  currency: 'PHP';
  referenceId: string;
  orderCode?: string;
  partyUid?: string;
  municipality?: string;
  paymentMethod?: string;
  paymentReference?: string;
  note: string;
  actorUid: string;
  createdAt: Timestamp | string;
}

export interface RevenueAuditLog {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  actorUid: string;
  note: string;
  metadata?: Record<string, unknown>;
  createdAt: Timestamp | string;
}

// ---------- PHASE 9: COMMUNITY, ORGANIZATIONS & GOVERNMENT PORTAL ----------

export type CommunityPostCategory =
  | 'coconut_farming'
  | 'crop_diversification'
  | 'multi_cropping'
  | 'pest_disease'
  | 'farm_business'
  | 'marketplace'
  | 'agricultural_education'
  | 'general_discussion';

export type ProgramCategory =
  | 'coconut_farming'
  | 'crop_diversification'
  | 'multi_cropping'
  | 'sustainable_agriculture'
  | 'agricultural_entrepreneurship'
  | 'farm_technology'
  | 'financial_literacy'
  | 'agricultural_marketing';

export type AssistanceStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'info_required'
  | 'approved'
  | 'rejected'
  | 'completed';

export interface CommunityComment {
  id: string;
  postId: string;
  parentCommentId?: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  body: string;
  status: 'active' | 'removed';
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface CommunityReport {
  id: string;
  targetType: 'post' | 'comment';
  targetId: string;
  postId: string;
  reporterId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'dismissed' | 'action_taken';
  reviewedBy?: string;
  resolutionNote?: string;
  createdAt: Timestamp | string;
}

export interface CooperativeMembership {
  id: string;
  coopId: string;
  coopName: string;
  userId: string;
  memberName: string;
  role: 'owner' | 'admin' | 'officer' | 'member';
  status: 'pending' | 'approved' | 'rejected' | 'removed';
  note?: string;
  showInDirectory: boolean;
  reviewedBy?: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface OrganizationProfile {
  id: string;
  ownerId: string;
  name: string;
  orgType: 'cooperative' | 'association' | 'ngo' | 'farmer_group';
  municipality: string;
  province: string;
  description: string;
  contactEmail?: string;
  contactPhone?: string;
  logoDataUrl?: string;
  coverDataUrl?: string;
  focusCrops: string[];
  verificationStatus: 'unverified' | 'pending_review' | 'verified' | 'rejected';
  verifiedBy?: string;
  memberCount: number;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface GovernmentOfficeProfile {
  id: string;
  ownerId: string;
  officeName: string;
  officeType: 'mao' | 'pao' | 'other_office';
  municipality: string;
  province: string;
  description: string;
  contactEmail?: string;
  contactPhone?: string;
  verificationStatus: 'pending_review' | 'approved' | 'rejected' | 'suspended';
  verifiedBy?: string;
  disclaimerNote: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface OrganizationProgram {
  id: string;
  orgId: string;
  orgName: string;
  orgVerified: boolean;
  ownerId: string;
  title: string;
  category: ProgramCategory;
  description: string;
  municipality: string;
  province: string;
  scheduleDate: string;
  venue: string;
  onlineLink?: string;
  capacity: number;
  registeredCount: number;
  status: 'published' | 'closed' | 'cancelled' | 'completed';
  certificatesEnabled: boolean;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface AssistanceProgram {
  id: string;
  orgId: string;
  orgName: string;
  orgVerified: boolean;
  ownerId: string;
  title: string;
  description: string;
  eligibility: string;
  municipality: string;
  province: string;
  deadline?: string;
  status: 'published' | 'closed';
  disclaimer: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface AssistanceApplication {
  id: string;
  referenceCode: string;
  programId: string;
  programTitle: string;
  orgId: string;
  orgName: string;
  programOwnerId: string;
  applicantId: string;
  applicantName: string;
  municipality: string;
  province: string;
  summary: string;
  documentNote?: string;
  documentDataUrl?: string;
  status: AssistanceStatus;
  history: { status: string; actorUid: string; note: string; at: string }[];
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface AgriculturalEvent {
  id: string;
  organizerId: string;
  organizerName: string;
  organizerVerified: boolean;
  title: string;
  eventType:
    | 'farmers_fair'
    | 'coconut_festival'
    | 'agricultural_exhibit'
    | 'training_event'
    | 'cooperative_meeting'
    | 'farm_demonstration'
    | 'competition';
  description: string;
  municipality: string;
  province: string;
  eventDate: string;
  venue: string;
  capacity: number;
  registeredCount: number;
  status: 'published' | 'cancelled' | 'completed';
  cancellationNote?: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface FarmerGroup {
  id: string;
  ownerId: string;
  name: string;
  groupType: 'municipality' | 'crop' | 'coconut' | 'multi_cropping' | 'cooperative';
  municipality: string;
  province: string;
  description: string;
  focusCrop?: string;
  memberCount: number;
  moderatorIds: string[];
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface VerifiedAnnouncement {
  id: string;
  authorId: string;
  sourceName: string;
  sourceType: 'organization' | 'government_office' | 'agrigo_admin';
  sourceVerified: boolean;
  title: string;
  body: string;
  category: 'advisory' | 'training' | 'program_update' | 'event' | 'official_notice';
  municipality: string;
  province: string;
  publishDate: string;
  expiresAt?: string;
  status: 'published' | 'archived';
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}



