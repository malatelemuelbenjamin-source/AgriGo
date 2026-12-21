import { auth } from './firebase';
import type {
  Delivery,
  DeliveryEvidence,
  DeliveryFeeRule,
  DeliveryStatus,
  DeliveryStatusHistory,
  RiderApplication,
  RiderAvailabilityStatus,
  RiderEarning,
  RiderLocation,
  RiderPayout,
  RiderProfile,
  VehicleCategory,
} from './types';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in first.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function handleJson<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Request failed.');
  }
  return data as T;
}

export async function fetchFeeQuote(payload: {
  destinationMunicipality: string;
  pickupMunicipalities: string[];
  vehicleType?: VehicleCategory;
  fragile?: boolean;
  bulky?: boolean;
}): Promise<{
  province: string;
  disclaimer: string;
  totalFee: number;
  quotes: {
    pickupMunicipality: string;
    destinationMunicipality: string;
    covered: boolean;
    fee: number;
    reason?: string;
  }[];
}> {
  const res = await fetch('/api/logistics/fees/quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function fetchMyRiderState(): Promise<{
  application: RiderApplication | null;
  profile: RiderProfile | null;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/logistics/riders/me', { headers });
  return handleJson(res);
}

export async function submitRiderApplication(payload: {
  action: 'draft' | 'submit';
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
}): Promise<{ status: string; userId: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/logistics/riders/apply', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function setRiderAvailability(
  availabilityStatus: Exclude<RiderAvailabilityStatus, 'suspended'>
): Promise<{ userId: string; availabilityStatus: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/logistics/riders/availability', {
    method: 'POST',
    headers,
    body: JSON.stringify({ availabilityStatus }),
  });
  return handleJson(res);
}

export interface RedactedOffer {
  id: string;
  deliveryRefCode: string;
  orderCode: string;
  pickupMunicipality: string;
  destinationMunicipality: string;
  pickupLocationGeneral: string;
  destinationGeneral: string;
  fee: number;
  status: string;
}

export async function fetchAvailableDeliveryOffers(): Promise<{ offers: RedactedOffer[] }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/logistics/offers', { headers });
  return handleJson(res);
}

export async function acceptDeliveryOffer(deliveryId: string): Promise<{ deliveryId: string; status: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/logistics/deliveries/${encodeURIComponent(deliveryId)}/accept`, {
    method: 'POST',
    headers,
  });
  return handleJson(res);
}

export async function rejectDeliveryOffer(deliveryId: string, reason: string): Promise<{ deliveryId: string; status: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/logistics/deliveries/${encodeURIComponent(deliveryId)}/reject`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ reason }),
  });
  return handleJson(res);
}

export async function updateDeliveryStatusApi(
  deliveryId: string,
  payload: {
    status: DeliveryStatus;
    note?: string;
    recipientName?: string;
    photoDataUrl?: string;
  }
): Promise<{ deliveryId: string; status: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/logistics/deliveries/${encodeURIComponent(deliveryId)}/status`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function fetchDeliveryTracking(deliveryId: string): Promise<{
  delivery: Delivery;
  history: DeliveryStatusHistory[];
  evidence: DeliveryEvidence[];
  location: RiderLocation | null;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/logistics/deliveries/${encodeURIComponent(deliveryId)}`, { headers });
  return handleJson(res);
}

export async function reportDeliveryDispute(deliveryId: string, reason: string) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/logistics/deliveries/${encodeURIComponent(deliveryId)}/dispute`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ reason }),
  });
  return handleJson(res);
}

export async function shareConsentedRiderLocation(
  deliveryId: string,
  payload: { consent: true; lat: number; lng: number; accuracyMeters?: number }
) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/logistics/deliveries/${encodeURIComponent(deliveryId)}/location`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function fetchMyRiderEarnings(): Promise<{
  earnings: RiderEarning[];
  payouts: RiderPayout[];
  summary: {
    completedDeliveries: number;
    grossEarnings: number;
    adjustments: number;
    pendingPayouts: number;
    confirmedPayouts: number;
  };
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/logistics/riders/earnings', { headers });
  return handleJson(res);
}

export async function requestOrderDeliveryAssignment(orderId: string) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/logistics/orders/${encodeURIComponent(orderId)}/request`, {
    method: 'POST',
    headers,
  });
  return handleJson(res);
}

// ---------- ADMIN ----------

export async function fetchAdminLogisticsOverview(): Promise<{
  applications: RiderApplication[];
  riders: RiderProfile[];
  deliveries: Delivery[];
  earnings: RiderEarning[];
  payouts: RiderPayout[];
  feeConfig: DeliveryFeeRule & { configured?: boolean };
  analytics: {
    totalDeliveries: number;
    awaitingAssignment: number;
    activeDeliveries: number;
    completedDeliveries: number;
    failedDeliveries: number;
    cancelledOrReturned: number;
    averageDurationMinutes: number | null;
    volumeByMunicipality: Record<string, number>;
  };
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/logistics/admin/overview', { headers });
  return handleJson(res);
}

export async function adminReviewRider(
  riderUid: string,
  status: 'under_review' | 'approved' | 'rejected' | 'suspended',
  reviewNotes: string
) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/logistics/admin/riders/${encodeURIComponent(riderUid)}/review`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ status, reviewNotes }),
  });
  return handleJson(res);
}

export async function adminAssignRider(deliveryId: string, riderId: string, note?: string) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/logistics/admin/deliveries/${encodeURIComponent(deliveryId)}/assign`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ riderId, note: note || '' }),
  });
  return handleJson(res);
}

export async function adminSaveFeeRules(payload: Record<string, unknown>) {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/logistics/admin/fees', {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function adminConfirmPayout(payload: {
  riderId: string;
  earningIds: string[];
  reference: string;
  note?: string;
}) {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/logistics/admin/payouts', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}
