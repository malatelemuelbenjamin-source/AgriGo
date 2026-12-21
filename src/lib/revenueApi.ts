import { auth } from './firebase';

async function authHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (user) {
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function reqJson<T>(method: string, path: string, body?: unknown, requireAuth = true): Promise<T> {
  const headers = requireAuth ? await authHeaders() : { 'Content-Type': 'application/json' };
  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text);
  } catch {
    // non-json error
  }
  if (!res.ok) {
    throw new Error(String(json.error || `Request failed (${res.status}).`));
  }
  return json as T;
}

export const revenueApi = {
  getConfig: () => reqJson<Record<string, unknown>>('GET', '/api/revenue/config', undefined, false),
  getActivePlacements: () => reqJson<{ placements: Record<string, unknown>[] }>('GET', '/api/revenue/featured', undefined, false),
  getActiveAds: () => reqJson<{ campaigns: Record<string, unknown>[] }>('GET', '/api/revenue/ads', undefined, false),
  trackAdEvent: (campaignId: string, event: 'impression' | 'click') =>
    reqJson('POST', `/api/revenue/ads/${encodeURIComponent(campaignId)}/track`, { event }, false),

  getFarmerDashboard: () => reqJson<Record<string, unknown>>('GET', '/api/revenue/farmer-dashboard'),
  getMyEntitlements: () => reqJson<Record<string, unknown>>('GET', '/api/revenue/entitlements'),
  requestSubscription: (payload: {
    tierId: string;
    paymentReference?: string;
    paymentEvidenceNote?: string;
    idempotencyKey?: string;
  }) => reqJson<Record<string, unknown>>('POST', '/api/revenue/subscriptions/request', payload),
  cancelSubscription: (subId: string, note?: string) =>
    reqJson<Record<string, unknown>>('POST', `/api/revenue/subscriptions/${encodeURIComponent(subId)}/cancel`, { note }),

  applyFeatured: (payload: {
    type: 'product' | 'farm';
    targetId: string;
    durationDays?: number;
    paymentReference?: string;
    idempotencyKey?: string;
  }) => reqJson<Record<string, unknown>>('POST', '/api/revenue/featured/apply', payload),

  createAdCampaign: (payload: {
    businessName: string;
    title: string;
    description: string;
    category: string;
    municipality: string;
    imageDataUrl?: string;
    targetUrl?: string;
    durationDays?: number;
    budget?: number;
    paymentReference?: string;
  }) => reqJson<Record<string, unknown>>('POST', '/api/revenue/ads/create', payload),

  // Admin
  getAdminOverview: () => reqJson<Record<string, unknown>>('GET', '/api/revenue/admin/overview'),
  saveAdminConfig: (payload: Record<string, unknown>) =>
    reqJson<Record<string, unknown>>('PUT', '/api/revenue/admin/config', payload),
  saveTier: (tierId: string, payload: Record<string, unknown>) =>
    reqJson<Record<string, unknown>>('PUT', `/api/revenue/admin/tiers/${encodeURIComponent(tierId)}`, payload),
  verifySubscription: (subId: string, payload: { paymentReference: string; note?: string }) =>
    reqJson<Record<string, unknown>>('POST', `/api/revenue/admin/subscriptions/${encodeURIComponent(subId)}/verify`, payload),
  refundSubscription: (subId: string, payload: { refundAmount?: number; note?: string }) =>
    reqJson<Record<string, unknown>>('POST', `/api/revenue/admin/subscriptions/${encodeURIComponent(subId)}/refund`, payload),
  runMaintenance: () => reqJson<Record<string, unknown>>('POST', '/api/revenue/admin/subscriptions/maintenance', {}),
  reviewFeatured: (placementId: string, payload: { decision: string; paymentReference?: string; reviewNote?: string }) =>
    reqJson<Record<string, unknown>>('POST', `/api/revenue/admin/featured/${encodeURIComponent(placementId)}/review`, payload),
  reviewAd: (campaignId: string, payload: { decision: string; paymentReference?: string; reviewNote?: string }) =>
    reqJson<Record<string, unknown>>('POST', `/api/revenue/admin/ads/${encodeURIComponent(campaignId)}/review`, payload),
};
