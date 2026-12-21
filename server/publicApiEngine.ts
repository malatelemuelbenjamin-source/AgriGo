import type { Request, Response, NextFunction } from 'express';
import { adminDb } from './firebaseAdmin';

const PUBLIC_USER_ROLES = ['farmer', 'buyer', 'seller', 'rider', 'cooperative', 'organization'];
const COOP_ORG_TYPES = ['cooperative', 'association', 'lgu_partner', 'ngo'];

interface RateBucket {
  count: number;
  resetAt: number;
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;
const buckets = new Map<string, RateBucket>();

export function publicApiRateLimit(req: Request, res: Response, next: NextFunction): void {
  const rawIp =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
      : undefined) ||
    req.socket.remoteAddress ||
    'unknown';
  const now = Date.now();
  const entry = buckets.get(rawIp);
  if (!entry || now >= entry.resetAt) {
    buckets.set(rawIp, { count: 1, resetAt: now + RATE_WINDOW_MS });
    res.setHeader('X-RateLimit-Limit', String(RATE_MAX_REQUESTS));
    res.setHeader('X-RateLimit-Remaining', String(RATE_MAX_REQUESTS - 1));
    next();
    return;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    res.setHeader('X-RateLimit-Limit', String(RATE_MAX_REQUESTS));
    res.setHeader('X-RateLimit-Remaining', '0');
    res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
    res.status(429).json({
      error: 'Rate limit exceeded. Please wait before sending more requests.',
    });
    return;
  }
  entry.count += 1;
  res.setHeader('X-RateLimit-Limit', String(RATE_MAX_REQUESTS));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, RATE_MAX_REQUESTS - entry.count)));
  next();
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return null;
    }
  }
  return null;
}

function sanitizeProduct(id: string, d: Record<string, unknown>) {
  const unit =
    (d.unit === 'other' || d.unit === 'custom') && typeof d.customUnit === 'string' && d.customUnit.trim()
      ? d.customUnit.trim()
      : String(d.unit ?? 'kg');
  return {
    id,
    title: String(d.title ?? '').slice(0, 140),
    category: String(d.category ?? 'other'),
    pricePhp: typeof d.price === 'number' && Number.isFinite(d.price) ? d.price : 0,
    unit,
    availableQty: typeof d.availableQty === 'number' ? d.availableQty : 0,
    minOrderQty: typeof d.minOrderQty === 'number' ? d.minOrderQty : 1,
    harvestStatus: String(d.harvestStatus ?? 'available_now'),
    harvestDate: typeof d.harvestDate === 'string' ? d.harvestDate : null,
    status: String(d.status ?? 'active'),
    municipality: String(d.municipality ?? 'Marinduque'),
    barangay: typeof d.barangay === 'string' ? d.barangay : null,
    province: String(d.province ?? 'Marinduque'),
    sellerId: String(d.sellerId ?? ''),
    sellerName: typeof d.sellerName === 'string' ? d.sellerName : null,
    farmId: typeof d.farmId === 'string' ? d.farmId : null,
    farmName: typeof d.farmName === 'string' ? d.farmName : null,
    sellerVerified: Boolean(d.sellerVerified),
    condition: typeof d.condition === 'string' ? d.condition : null,
    featured: Boolean(d.featured),
    updatedAt: toIso(d.updatedAt),
  };
}

export async function getPublicApiOverview() {
  try {
    const [prodSnap, farmerSnap, coopSnap] = await Promise.all([
      adminDb.collection('products').where('status', 'in', ['active', 'sold_out']).limit(500).get(),
      adminDb.collection('publicProfiles').where('role', 'in', PUBLIC_USER_ROLES).limit(500).get(),
      adminDb.collection('cooperatives').where('orgType', 'in', COOP_ORG_TYPES).limit(200).get(),
    ]);
    const activeProducts = prodSnap.docs.filter((d) => d.data().status === 'active').length;
    const readyNowProducts = prodSnap.docs.filter(
      (d) => d.data().status === 'active' && d.data().harvestStatus === 'available_now'
    ).length;
    const farmers = farmerSnap.docs.filter((d) => d.data().role === 'farmer');
    const verifiedFarmers = farmers.filter(
      (d) => d.data().verificationStatus === 'verified'
    ).length;
    const municipalities = Array.from(
      new Set(
        prodSnap.docs
          .map((d) => String(d.data().municipality ?? '').trim())
          .filter(Boolean)
      )
    ).sort();

    return {
      apiVersion: 'v1',
      platform: 'AgriGo',
      coverage: 'Marinduque, Philippines',
      updatedAt: new Date().toISOString(),
      metrics: {
        activeListings: activeProducts,
        readyNowListings: readyNowProducts,
        registeredFarmers: farmers.length,
        verifiedFarmers,
        cooperatives: coopSnap.size,
        municipalitiesActive: municipalities.length,
        municipalities,
      },
    };
  } catch (err) {
    console.warn('publicApi overview read error:', err instanceof Error ? err.message : err);
    return {
      apiVersion: 'v1',
      platform: 'AgriGo',
      coverage: 'Marinduque, Philippines',
      updatedAt: new Date().toISOString(),
      metrics: {
        activeListings: 0,
        readyNowListings: 0,
        registeredFarmers: 0,
        verifiedFarmers: 0,
        cooperatives: 0,
        municipalitiesActive: 0,
        municipalities: [],
      },
    };
  }
}

export async function getPublicApiProducts(filters: {
  category?: string;
  municipality?: string;
  harvestStatus?: string;
  q?: string;
  limit?: number;
}) {
  const maxItems = Math.max(1, Math.min(100, Number(filters.limit) || 40));
  try {
    const snap = await adminDb
      .collection('products')
      .where('status', 'in', ['active', 'sold_out'])
      .limit(250)
      .get();

    const search = (filters.q ?? '').trim().toLowerCase();
    const cat = (filters.category ?? '').trim().toLowerCase();
    const muni = (filters.municipality ?? '').trim().toLowerCase();
    const hs = (filters.harvestStatus ?? '').trim().toLowerCase();

    const items = snap.docs
      .map((doc) => sanitizeProduct(doc.id, doc.data() as Record<string, unknown>))
      .filter((item) => {
        if (cat && cat !== 'all' && item.category.toLowerCase() !== cat) return false;
        if (muni && muni !== 'all' && item.municipality.toLowerCase() !== muni) return false;
        if (hs && hs !== 'all' && item.harvestStatus.toLowerCase() !== hs) return false;
        if (search) {
          const hay = `${item.title} ${item.category} ${item.municipality} ${item.farmName ?? ''} ${item.sellerName ?? ''}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .slice(0, maxItems);

    return {
      apiVersion: 'v1',
      count: items.length,
      updatedAt: new Date().toISOString(),
      products: items,
    };
  } catch (err) {
    console.warn('publicApi products read error:', err instanceof Error ? err.message : err);
    return {
      apiVersion: 'v1',
      count: 0,
      updatedAt: new Date().toISOString(),
      products: [],
    };
  }
}

export async function getPublicApiPrices(filters: {
  category?: string;
  municipality?: string;
  harvestStatus?: string;
  q?: string;
}) {
  const { products } = await getPublicApiProducts({ ...filters, limit: 100 });
  const activeOnly = products.filter((p) => p.pricePhp > 0);

  interface Bucket {
    key: string;
    produce: string;
    category: string;
    unit: string;
    prices: number[];
    sellerIds: Set<string>;
    municipalities: Set<string>;
    readyNowCount: number;
    upcomingCount: number;
  }

  const map = new Map<string, Bucket>();
  for (const p of activeOnly) {
    const normTitle = p.title.trim().replace(/\s+/g, ' ');
    const key = `${normTitle.toLowerCase()}__${p.category.toLowerCase()}__${p.unit.toLowerCase()}`;
    let b = map.get(key);
    if (!b) {
      b = {
        key,
        produce: normTitle,
        category: p.category,
        unit: p.unit,
        prices: [],
        sellerIds: new Set<string>(),
        municipalities: new Set<string>(),
        readyNowCount: 0,
        upcomingCount: 0,
      };
      map.set(key, b);
    }
    b.prices.push(p.pricePhp);
    if (p.sellerId) b.sellerIds.add(p.sellerId);
    if (p.municipality) b.municipalities.add(p.municipality);
    if (p.harvestStatus === 'available_now') b.readyNowCount += 1;
    else b.upcomingCount += 1;
  }

  const entries = Array.from(map.values())
    .map((b) => {
      const sorted = [...b.prices].sort((a, z) => a - z);
      const sum = sorted.reduce((acc, v) => acc + v, 0);
      return {
        produce: b.produce,
        category: b.category,
        unit: b.unit,
        minPricePhp: Math.round(sorted[0] * 100) / 100,
        avgPricePhp: Math.round((sum / sorted.length) * 100) / 100,
        maxPricePhp: Math.round(sorted[sorted.length - 1] * 100) / 100,
        listingCount: sorted.length,
        farmCount: b.sellerIds.size,
        readyNowCount: b.readyNowCount,
        upcomingCount: b.upcomingCount,
        municipalities: Array.from(b.municipalities).sort(),
      };
    })
    .sort((a, b) => b.listingCount - a.listingCount || a.produce.localeCompare(b.produce));

  return {
    apiVersion: 'v1',
    currency: 'PHP',
    source: 'Direct farmer-set active listings on AgriGo (no middleman markup)',
    updatedAt: new Date().toISOString(),
    totalListingsAnalyzed: activeOnly.length,
    count: entries.length,
    prices: entries,
  };
}

export async function getPublicApiFarms(filters: {
  municipality?: string;
  verifiedOnly?: boolean;
  limit?: number;
}) {
  const maxItems = Math.max(1, Math.min(100, Number(filters.limit) || 40));
  try {
    const snap = await adminDb
      .collection('publicProfiles')
      .where('role', 'in', ['farmer', 'cooperative', 'seller'])
      .limit(200)
      .get();

    const muni = (filters.municipality ?? '').trim().toLowerCase();
    const farms = snap.docs
      .map((doc) => {
        const d = doc.data() as Record<string, unknown>;
        return {
          uid: doc.id,
          displayName: String(d.displayName ?? ''),
          role: String(d.role ?? 'farmer'),
          farmId: typeof d.farmId === 'string' && d.farmId ? d.farmId : null,
          farmName: typeof d.farmName === 'string' && d.farmName ? d.farmName : null,
          municipality: String(d.municipality ?? 'Marinduque'),
          province: String(d.province ?? 'Marinduque'),
          primaryCrops: Array.isArray(d.primaryCrops) ? d.primaryCrops.slice(0, 12) : [],
          farmingMethods: Array.isArray(d.farmingMethods) ? d.farmingMethods.slice(0, 8) : [],
          verificationStatus: d.verificationStatus === 'verified' ? 'verified' : 'unverified',
          featured: Boolean(d.featured),
        };
      })
      .filter((f) => {
        if (muni && muni !== 'all' && f.municipality.toLowerCase() !== muni) return false;
        if (filters.verifiedOnly && f.verificationStatus !== 'verified') return false;
        return true;
      })
      .slice(0, maxItems);

    return {
      apiVersion: 'v1',
      count: farms.length,
      updatedAt: new Date().toISOString(),
      farms,
    };
  } catch (err) {
    console.warn('publicApi farms read error:', err instanceof Error ? err.message : err);
    return {
      apiVersion: 'v1',
      count: 0,
      updatedAt: new Date().toISOString(),
      farms: [],
    };
  }
}

export async function getPublicApiTrace(productId: string) {
  const safeId = String(productId || '').trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(safeId)) {
    return null;
  }
  const prodSnap = await adminDb.collection('products').doc(safeId).get();
  if (!prodSnap.exists) return null;
  const prodRaw = prodSnap.data() as Record<string, unknown>;
  if (prodRaw.status !== 'active' && prodRaw.status !== 'sold_out') {
    return null;
  }

  const product = sanitizeProduct(prodSnap.id, prodRaw);
  const sellerUid = product.sellerId;
  const [sellerSnap, farmSnap] = await Promise.all([
    sellerUid ? adminDb.collection('publicProfiles').doc(sellerUid).get().catch(() => null) : null,
    sellerUid ? adminDb.collection('farms').doc(`farm_${sellerUid}`).get().catch(() => null) : null,
  ]);
  const seller = sellerSnap && sellerSnap.exists ? (sellerSnap.data() as Record<string, unknown>) : null;
  const farm = farmSnap && farmSnap.exists ? (farmSnap.data() as Record<string, unknown>) : null;

  return {
    apiVersion: 'v1',
    traceId: `TRC-${prodSnap.id.slice(-8).toUpperCase()}`,
    verifiedAt: new Date().toISOString(),
    product,
    origin: {
      farmName:
        (farm && typeof farm.farmName === 'string' && farm.farmName) ||
        (seller && typeof seller.farmName === 'string' && seller.farmName) ||
        product.farmName ||
        product.sellerName ||
        'Local AgriGo Farm',
      growerName:
        (seller && typeof seller.displayName === 'string' && seller.displayName) ||
        product.sellerName ||
        'AgriGo Grower',
      verificationStatus:
        seller?.verificationStatus === 'verified' || product.sellerVerified
          ? 'verified'
          : 'unverified',
      municipality:
        (farm && typeof farm.municipality === 'string' && farm.municipality) ||
        (seller && typeof seller.municipality === 'string' && seller.municipality) ||
        product.municipality,
      barangay:
        (farm && typeof farm.barangay === 'string' && farm.barangay) ||
        (seller && typeof seller.barangay === 'string' && seller.barangay) ||
        product.barangay,
      province:
        (farm && typeof farm.province === 'string' && farm.province) ||
        product.province ||
        'Marinduque',
      farmingMethods: Array.isArray(farm?.farmingMethods)
        ? farm.farmingMethods.slice(0, 8)
        : Array.isArray(seller?.farmingMethods)
        ? seller.farmingMethods.slice(0, 8)
        : [],
      primaryCrops: Array.isArray(farm?.primaryCrops)
        ? farm.primaryCrops.slice(0, 10)
        : Array.isArray(seller?.primaryCrops)
        ? seller.primaryCrops.slice(0, 10)
        : [],
      yearsExperience:
        typeof farm?.yearsExperience === 'number'
          ? farm.yearsExperience
          : typeof seller?.farmingYears === 'number'
          ? seller.farmingYears
          : null,
    },
    fulfillment: {
      model: 'Direct farm-to-buyer via AgriGo (zero intermediaries)',
      deliveryOptions: ['Local AgriGo Rider Delivery', 'Direct Farm Pickup'],
    },
  };
}
