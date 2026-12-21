import crypto from 'crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminDb, checkServerFirestoreReady, type VerifiedCaller } from './firebaseAdmin';
import { HttpError } from './orderEngine';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{3,128}$/;
const VALID_IDEM_RE = /^[a-zA-Z0-9_-]{8,80}$/;
const MARINDUQUE_MUNICIPALITIES = new Set([
  'Boac',
  'Buenavista',
  'Gasan',
  'Mogpog',
  'Santa Cruz',
  'Torrijos',
]);
const ALLOWED_BILLING_PERIODS = new Set(['monthly', 'quarterly', 'annual']);
const ALLOWED_AD_CATEGORIES = new Set([
  'seeds_inputs',
  'equipment_tools',
  'training_events',
  'cooperative_services',
  'agritech',
  'local_business',
]);
const PROHIBITED_AD_TERMS = [
  'miracle cure',
  'guaranteed 100% profit',
  'illegal pesticide',
  'get rich quick',
  'double your money',
];

const adTrackBuckets = new Map<string, number[]>();

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function cleanSafeImageDataUrl(val: unknown): string {
  if (typeof val !== 'string' || !val) return '';
  if (val.length > 350_000) {
    throw new HttpError(400, 'Ad image must be compressed under 350 KB.');
  }
  if (!/^data:image\/(jpeg|webp|png);base64,/.test(val)) {
    throw new HttpError(400, 'Ad images must be JPEG, PNG, or WebP format.');
  }
  return val;
}

function cleanSafeTargetUrl(val: unknown): string {
  const s = cleanStr(val, 300);
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  throw new HttpError(400, 'Target URL must be a valid https:// link or internal AgriGo path starting with /.');
}

async function ensureReady() {
  const probe = await checkServerFirestoreReady();
  if (!probe.ready) {
    throw new HttpError(
      503,
      probe.reason || 'Trusted revenue backend is currently unavailable.',
      'SERVER_FIRESTORE_UNAVAILABLE'
    );
  }
}

async function appendAuditLog(
  tx: FirebaseFirestore.Transaction | null,
  entry: {
    action: string;
    targetType: string;
    targetId: string;
    actorUid: string;
    note: string;
    metadata?: Record<string, unknown>;
  }
) {
  const ref = adminDb.collection('revenueAuditLogs').doc(makeId('raud'));
  const docData = {
    id: ref.id,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    actorUid: entry.actorUid,
    note: entry.note.slice(0, 400),
    metadata: entry.metadata ?? {},
    createdAt: FieldValue.serverTimestamp(),
  };
  if (tx) {
    tx.set(ref, docData);
  } else {
    await ref.set(docData);
  }
}

export function buildDefaultMonetizationConfig(settingsData?: FirebaseFirestore.DocumentData | null) {
  const s = settingsData || {};
  return {
    id: 'default',
    commissionRatePct: Number.isFinite(Number(s.commissionRatePct))
      ? Math.max(0, Math.min(25, Number(s.commissionRatePct)))
      : 5,
    logisticsPlatformFeeEnabled: false,
    logisticsPlatformFeeFlat: 0,
    logisticsPlatformFeePct: 0,
    gracePeriodDays: 7,
    featuredProductPrice: 0,
    featuredFarmPrice: Number.isFinite(Number(s.featuredFarmMonthly))
      ? Math.max(0, Number(s.featuredFarmMonthly))
      : 0,
    featuredDefaultDays: 30,
    adDefaultPrice: Number.isFinite(Number(s.adPlacementMonthly))
      ? Math.max(0, Number(s.adPlacementMonthly))
      : 0,
    adDefaultDays: 30,
    onlinePaymentsStatus: 'not_configured' as const,
  };
}

export function buildDefaultTiers(settingsData?: FirebaseFirestore.DocumentData | null) {
  const s = settingsData || {};
  const plusPrice = Number.isFinite(Number(s.premiumDashboardMonthly))
    ? Math.max(0, Number(s.premiumDashboardMonthly))
    : 0;
  const bizPrice = Number.isFinite(Number(s.farmBusinessMonthly))
    ? Math.max(0, Number(s.farmBusinessMonthly))
    : 0;

  return [
    {
      id: 'free_farmer',
      name: 'Free Farmer',
      description: 'Essential farmer profile, marketplace listings, basic farm management, and standard AI limits.',
      price: 0,
      billingPeriod: 'monthly' as const,
      durationDays: 3650,
      active: true,
      isBaselineFree: true,
      features: [
        'Digital farmer profile & storefront',
        'Basic marketplace listings (up to 25 active)',
        'Core farm management & coconut guide',
        'Standard AI Assistant daily limit',
      ],
      limits: {
        maxListings: 25,
        aiDailyLimit: 80,
        advancedAnalytics: false,
        enhancedPlanning: false,
        businessDashboard: false,
        promotionTools: false,
      },
    },
    {
      id: 'agrigo_plus',
      name: 'AgriGo Plus',
      description: 'Advanced farm analytics, business insights, enhanced planning tools, and configurable AI allowance.',
      price: plusPrice,
      billingPeriod: 'monthly' as const,
      durationDays: 30,
      active: true,
      isBaselineFree: false,
      features: [
        'Everything in Free Farmer',
        'Advanced farm analytics & seasonal summaries',
        'Enhanced multi-cropping planning tools',
        'Higher configurable AI Assistant daily limit',
        'Up to 100 active marketplace listings',
      ],
      limits: {
        maxListings: 100,
        aiDailyLimit: 200,
        advancedAnalytics: true,
        enhancedPlanning: true,
        businessDashboard: false,
        promotionTools: false,
      },
    },
    {
      id: 'agrigo_business',
      name: 'AgriGo Business',
      description: 'Expanded storefront tools, business performance dashboard, promotion eligibility, and enhanced reporting.',
      price: bizPrice,
      billingPeriod: 'monthly' as const,
      durationDays: 30,
      active: true,
      isBaselineFree: false,
      features: [
        'Everything in AgriGo Plus',
        'Business performance dashboard & exportable statements',
        'Additional product promotion tools',
        'Expanded AI Assistant daily limit',
        'Up to 500 active marketplace listings',
      ],
      limits: {
        maxListings: 500,
        aiDailyLimit: 400,
        advancedAnalytics: true,
        enhancedPlanning: true,
        businessDashboard: true,
        promotionTools: true,
      },
    },
  ];
}

export function getPaymentProviderStatus() {
  return {
    offlinePaymentsActive: true,
    supportedMethods: ['cod', 'agreed_offline', 'admin_confirmed'],
    onlineGatewayReady: false,
    onlineProvider: null,
    cardStorageAllowed: false,
    notice:
      'Cash on Delivery, agreed offline payments, and admin-confirmed billing are active. No live online payment gateway is connected in this environment, and card details are never stored.',
  };
}

export async function getMonetizationConfigAndTiers() {
  await ensureReady();
  const [cfgSnap, settingsSnap, tierSnap] = await Promise.all([
    adminDb.collection('monetizationConfig').doc('default').get(),
    adminDb.collection('settings').doc('platform').get(),
    adminDb.collection('subscriptionTiers').limit(20).get(),
  ]);
  const sData = settingsSnap.exists ? settingsSnap.data() : null;
  const defaults = buildDefaultMonetizationConfig(sData);
  const config = cfgSnap.exists
    ? {
        ...defaults,
        ...cfgSnap.data(),
        id: 'default',
        onlinePaymentsStatus: 'not_configured',
      }
    : defaults;

  const defaultTiers = buildDefaultTiers(sData);
  const tierMap = new Map<string, ReturnType<typeof buildDefaultTiers>[number]>();
  for (const t of defaultTiers) tierMap.set(t.id, t);
  for (const d of tierSnap.docs) {
    tierMap.set(d.id, {
      ...(tierMap.get(d.id) ?? defaultTiers[0]),
      ...(d.data() as Record<string, unknown>),
      id: d.id,
    } as ReturnType<typeof buildDefaultTiers>[number]);
  }

  return {
    config,
    tiers: Array.from(tierMap.values()),
    paymentStatus: getPaymentProviderStatus(),
    pricingSource: cfgSnap.exists
      ? 'admin_configured'
      : settingsSnap.exists
      ? 'platform_settings_baseline'
      : 'defaults_pending_admin_review',
  };
}

export async function saveMonetizationConfig(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Administrator access required to update monetization configuration.');
  }

  const current = (await getMonetizationConfigAndTiers()).config;
  const commissionRatePct = Number(body.commissionRatePct ?? current.commissionRatePct);
  if (!Number.isFinite(commissionRatePct) || commissionRatePct < 0 || commissionRatePct > 25) {
    throw new HttpError(400, 'Commission rate must be between 0% and 25%.');
  }
  const logisticsPlatformFeeEnabled =
    typeof body.logisticsPlatformFeeEnabled === 'boolean'
      ? body.logisticsPlatformFeeEnabled
      : current.logisticsPlatformFeeEnabled;
  const logisticsPlatformFeeFlat = Math.max(0, Math.min(500, Number(body.logisticsPlatformFeeFlat ?? current.logisticsPlatformFeeFlat) || 0));
  const logisticsPlatformFeePct = Math.max(0, Math.min(30, Number(body.logisticsPlatformFeePct ?? current.logisticsPlatformFeePct) || 0));
  const gracePeriodDays = Math.max(0, Math.min(30, Math.round(Number(body.gracePeriodDays ?? current.gracePeriodDays) || 7)));
  const featuredProductPrice = Math.max(0, Math.min(100_000, Number(body.featuredProductPrice ?? current.featuredProductPrice) || 0));
  const featuredFarmPrice = Math.max(0, Math.min(100_000, Number(body.featuredFarmPrice ?? current.featuredFarmPrice) || 0));
  const featuredDefaultDays = Math.max(1, Math.min(365, Math.round(Number(body.featuredDefaultDays ?? current.featuredDefaultDays) || 30)));
  const adDefaultPrice = Math.max(0, Math.min(250_000, Number(body.adDefaultPrice ?? current.adDefaultPrice) || 0));
  const adDefaultDays = Math.max(1, Math.min(365, Math.round(Number(body.adDefaultDays ?? current.adDefaultDays) || 30)));
  const note = cleanStr(body.note, 300) || 'Updated monetization configuration.';

  const next = {
    id: 'default',
    commissionRatePct: roundMoney(commissionRatePct),
    logisticsPlatformFeeEnabled,
    logisticsPlatformFeeFlat: roundMoney(logisticsPlatformFeeFlat),
    logisticsPlatformFeePct: roundMoney(logisticsPlatformFeePct),
    gracePeriodDays,
    featuredProductPrice: roundMoney(featuredProductPrice),
    featuredFarmPrice: roundMoney(featuredFarmPrice),
    featuredDefaultDays,
    adDefaultPrice: roundMoney(adDefaultPrice),
    adDefaultDays,
    onlinePaymentsStatus: 'not_configured',
    updatedBy: caller.uid,
    updatedAt: FieldValue.serverTimestamp(),
  };

  await adminDb.runTransaction(async (tx) => {
    tx.set(adminDb.collection('monetizationConfig').doc('default'), next, { merge: true });
    // Keep Phase 4 settings/platform commissionRatePct synchronized safely
    tx.set(
      adminDb.collection('settings').doc('platform'),
      {
        commissionRatePct: next.commissionRatePct,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    await appendAuditLog(tx, {
      action: 'update_monetization_config',
      targetType: 'monetizationConfig',
      targetId: 'default',
      actorUid: caller.uid,
      note,
      metadata: {
        commissionRatePct: next.commissionRatePct,
        logisticsPlatformFeeEnabled: next.logisticsPlatformFeeEnabled,
        logisticsPlatformFeeFlat: next.logisticsPlatformFeeFlat,
        logisticsPlatformFeePct: next.logisticsPlatformFeePct,
        gracePeriodDays: next.gracePeriodDays,
      },
    });
  });

  return { ok: true, config: { ...next, updatedAt: new Date().toISOString() } };
}

export async function saveSubscriptionTier(
  caller: VerifiedCaller,
  tierId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Administrator access required to configure subscription tiers.');
  }
  if (!VALID_ID_RE.test(tierId)) {
    throw new HttpError(400, 'Invalid tier ID.');
  }
  const name = cleanStr(body.name, 80);
  const description = cleanStr(body.description, 300);
  const price = Number(body.price);
  const billingPeriod = cleanStr(body.billingPeriod, 20) || 'monthly';
  const durationDays = Math.round(Number(body.durationDays ?? 30));
  const active = typeof body.active === 'boolean' ? body.active : true;
  const features = Array.isArray(body.features)
    ? body.features.map((f) => cleanStr(f, 120)).filter(Boolean).slice(0, 12)
    : [];

  if (name.length < 2) throw new HttpError(400, 'Tier name is required.');
  if (!Number.isFinite(price) || price < 0 || price > 100_000) {
    throw new HttpError(400, 'Tier price must be between 0 and 100,000 PHP.');
  }
  if (!ALLOWED_BILLING_PERIODS.has(billingPeriod)) {
    throw new HttpError(400, 'Billing period must be monthly, quarterly, or annual.');
  }
  if (!Number.isFinite(durationDays) || durationDays < 1 || durationDays > 3650) {
    throw new HttpError(400, 'Duration must be between 1 and 3,650 days.');
  }

  const rawLimits = (body.limits && typeof body.limits === 'object' ? body.limits : {}) as Record<string, unknown>;
  const limits = {
    maxListings: Math.max(1, Math.min(5000, Math.round(Number(rawLimits.maxListings ?? 25) || 25))),
    aiDailyLimit: Math.max(5, Math.min(2000, Math.round(Number(rawLimits.aiDailyLimit ?? 80) || 80))),
    advancedAnalytics: Boolean(rawLimits.advancedAnalytics),
    enhancedPlanning: Boolean(rawLimits.enhancedPlanning),
    businessDashboard: Boolean(rawLimits.businessDashboard),
    promotionTools: Boolean(rawLimits.promotionTools),
  };

  const docData = {
    id: tierId,
    name,
    description,
    price: roundMoney(price),
    billingPeriod,
    durationDays,
    active,
    isBaselineFree: tierId === 'free_farmer' || price === 0,
    features,
    limits,
    updatedBy: caller.uid,
    updatedAt: FieldValue.serverTimestamp(),
  };

  await adminDb.runTransaction(async (tx) => {
    tx.set(adminDb.collection('subscriptionTiers').doc(tierId), docData, { merge: true });
    await appendAuditLog(tx, {
      action: 'save_subscription_tier',
      targetType: 'subscriptionTiers',
      targetId: tierId,
      actorUid: caller.uid,
      note: `Saved subscription tier ${name} (₱${docData.price}/${billingPeriod}).`,
      metadata: { price: docData.price, active, durationDays },
    });
  });

  return { ok: true, tier: { ...docData, updatedAt: new Date().toISOString() } };
}

// ---------- SUBSCRIPTION ENTITLEMENTS & LIFECYCLE ----------

export async function getUserEntitlements(uid: string) {
  try {
    const { tiers } = await getMonetizationConfigAndTiers();
    const freeTier = tiers.find((t) => t.id === 'free_farmer') ?? tiers[0];
    const snap = await adminDb
      .collection('farmerSubscriptions')
      .where('ownerId', '==', uid)
      .limit(20)
      .get();

    const nowMs = Date.now();
    let bestSub: FirebaseFirestore.DocumentData | null = null;
    for (const d of snap.docs) {
      const s = d.data();
      if (s.status !== 'active' && s.status !== 'grace_period') continue;
      const expMs = s.expiresAt ? Date.parse(String(s.expiresAt)) : 0;
      const graceMs = s.graceEndsAt ? Date.parse(String(s.graceEndsAt)) : expMs;
      if (graceMs > nowMs) {
        if (!bestSub || (Number(s.price || 0) >= Number(bestSub.price || 0))) {
          bestSub = { id: d.id, ...s };
        }
      }
    }

    if (!bestSub) {
      return {
        tierId: freeTier.id,
        tierName: freeTier.name,
        status: 'active',
        subscriptionId: null,
        expiresAt: null,
        inGracePeriod: false,
        limits: freeTier.limits,
      };
    }

    const matchedTier = tiers.find((t) => t.id === bestSub!.tierId) ?? freeTier;
    const expMs = bestSub.expiresAt ? Date.parse(String(bestSub.expiresAt)) : 0;
    return {
      tierId: matchedTier.id,
      tierName: matchedTier.name,
      status: String(bestSub.status),
      subscriptionId: String(bestSub.id),
      expiresAt: bestSub.expiresAt ? String(bestSub.expiresAt) : null,
      inGracePeriod: bestSub.status === 'grace_period' || (expMs > 0 && expMs <= nowMs),
      limits: matchedTier.limits,
    };
  } catch {
    return {
      tierId: 'free_farmer',
      tierName: 'Free Farmer',
      status: 'active',
      subscriptionId: null,
      expiresAt: null,
      inGracePeriod: false,
      limits: {
        maxListings: 25,
        aiDailyLimit: 80,
        advancedAnalytics: false,
        enhancedPlanning: false,
        businessDashboard: false,
        promotionTools: false,
      },
    };
  }
}

export async function requestSubscription(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const tierId = cleanStr(body.tierId, 64);
  const paymentReference = cleanStr(body.paymentReference, 120);
  const paymentEvidenceNote = cleanStr(body.paymentEvidenceNote, 400);
  const idempotencyKey = cleanStr(body.idempotencyKey, 80) || '';

  if (idempotencyKey && !VALID_IDEM_RE.test(idempotencyKey)) {
    throw new HttpError(400, 'Invalid idempotency key.');
  }
  const { config, tiers } = await getMonetizationConfigAndTiers();
  const tier = tiers.find((t) => t.id === tierId);
  if (!tier || !tier.active) {
    throw new HttpError(404, 'Selected subscription tier is not available.');
  }
  if (tier.id === 'free_farmer' || tier.price === 0) {
    throw new HttpError(400, 'Free Farmer is already active on every account. Choose a paid tier to subscribe.');
  }

  const idemDocId = idempotencyKey ? `sub_${caller.uid}_${idempotencyKey}` : null;
  const subId = makeId('fsub');

  return await adminDb.runTransaction(async (tx) => {
    if (idemDocId) {
      const idemSnap = await tx.get(adminDb.collection('idempotencyKeys').doc(idemDocId));
      if (idemSnap.exists) {
        return { ...(idemSnap.data()?.response as Record<string, unknown>), deduplicated: true };
      }
    }

    const now = FieldValue.serverTimestamp();
    const docData = {
      id: subId,
      ownerId: caller.uid,
      ownerName: (caller.name || caller.email || 'Farmer').slice(0, 120),
      tierId: tier.id,
      tierName: tier.name,
      price: roundMoney(tier.price),
      billingPeriod: tier.billingPeriod,
      durationDays: tier.durationDays,
      gracePeriodDays: config.gracePeriodDays,
      status: 'pending_payment',
      paymentMethod: 'offline',
      paymentReference,
      paymentEvidenceNote,
      paymentVerifiedBy: '',
      renewalCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    tx.set(adminDb.collection('farmerSubscriptions').doc(subId), docData);
    await appendAuditLog(tx, {
      action: 'subscription_requested',
      targetType: 'farmerSubscriptions',
      targetId: subId,
      actorUid: caller.uid,
      note: `Requested ${tier.name} (₱${docData.price}/${tier.billingPeriod}). Offline verification required; no automatic charge.`,
    });

    const response = {
      ok: true,
      id: subId,
      status: 'pending_payment',
      tierId: tier.id,
      tierName: tier.name,
      price: docData.price,
      message: 'Subscription request created. Benefits activate only after admin confirms offline payment verification.',
    };
    if (idemDocId) {
      tx.set(adminDb.collection('idempotencyKeys').doc(idemDocId), {
        uid: caller.uid,
        response,
        createdAt: now,
      });
    }
    return response;
  });
}

export async function verifyAndActivateSubscription(
  caller: VerifiedCaller,
  subId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Administrator verification is required to activate paid subscriptions.');
  }
  if (!VALID_ID_RE.test(subId)) {
    throw new HttpError(400, 'Invalid subscription ID.');
  }
  const paymentReference = cleanStr(body.paymentReference, 120);
  const note = cleanStr(body.note, 300) || 'Offline payment verified and subscription activated.';
  if (!paymentReference || paymentReference.length < 3) {
    throw new HttpError(400, 'A payment verification reference number is required.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const subRef = adminDb.collection('farmerSubscriptions').doc(subId);
    const subSnap = await tx.get(subRef);
    if (!subSnap.exists) throw new HttpError(404, 'Subscription record not found.');
    const sub = subSnap.data()!;
    const ledgerRef = adminDb.collection('revenueLedger').doc(`rev_sub_${subId}_r${Number(sub.renewalCount || 0) + 1}`);
    const ledgerSnap = await tx.get(ledgerRef);
    const ownerProfileSnap = await tx.get(adminDb.collection('publicProfiles').doc(String(sub.ownerId)));

    if (sub.status === 'active') {
      return { ok: true, id: subId, status: 'active', deduplicated: true };
    }
    if (!['pending_payment', 'grace_period', 'expired'].includes(String(sub.status))) {
      throw new HttpError(409, `Cannot activate subscription while status is "${sub.status}".`);
    }
    if (ledgerSnap.exists) {
      throw new HttpError(409, 'Duplicate billing ledger entry prevented for this subscription cycle.');
    }

    const durationDays = Math.max(1, Number(sub.durationDays || 30));
    const graceDays = Math.max(0, Number(sub.gracePeriodDays ?? 7));
    const startMs = Date.now();
    const expiresMs = startMs + durationDays * 86_400_000;
    const graceEndsMs = expiresMs + graceDays * 86_400_000;
    const startedAt = new Date(startMs).toISOString();
    const expiresAt = new Date(expiresMs).toISOString();
    const graceEndsAt = new Date(graceEndsMs).toISOString();
    const municipality = ownerProfileSnap.exists ? String(ownerProfileSnap.data()?.municipality || 'Boac') : 'Boac';
    const nextRenewal = Number(sub.renewalCount || 0) + 1;
    const amount = roundMoney(Number(sub.price || 0));

    const now = FieldValue.serverTimestamp();
    tx.update(subRef, {
      status: 'active',
      paymentMethod: 'admin_confirmed',
      paymentReference,
      paymentVerifiedBy: caller.uid,
      startedAt,
      expiresAt,
      graceEndsAt,
      renewalCount: nextRenewal,
      updatedAt: now,
    });

    if (amount > 0) {
      tx.set(ledgerRef, {
        id: ledgerRef.id,
        sourceType: 'subscription',
        entryType: 'revenue',
        amount,
        currency: 'PHP',
        referenceId: subId,
        partyUid: String(sub.ownerId),
        municipality,
        paymentMethod: 'admin_confirmed',
        paymentReference,
        note: `${sub.tierName} subscription activated (cycle #${nextRenewal}).`,
        actorUid: caller.uid,
        createdAt: now,
      });
    }

    tx.set(adminDb.collection('notifications').doc(`ntf_sub_act_${subId}_${nextRenewal}`), {
      recipientId: String(sub.ownerId),
      title: `${sub.tierName} is now active`,
      message: `Your subscription payment (${paymentReference}) was verified. Active until ${expiresAt.slice(0, 10)}.`,
      kind: 'system',
      read: false,
      createdAt: now,
    });

    await appendAuditLog(tx, {
      action: 'subscription_activated',
      targetType: 'farmerSubscriptions',
      targetId: subId,
      actorUid: caller.uid,
      note,
      metadata: { amount, paymentReference, expiresAt },
    });

    return { ok: true, id: subId, status: 'active', startedAt, expiresAt, graceEndsAt, ledgerId: ledgerRef.id };
  });
}

export async function cancelOrRefundSubscription(
  caller: VerifiedCaller,
  subId: string,
  action: 'cancel' | 'refund',
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!VALID_ID_RE.test(subId)) throw new HttpError(400, 'Invalid subscription ID.');
  const note = cleanStr(body.note, 300) || (action === 'refund' ? 'Subscription refunded by admin.' : 'Subscription cancelled.');
  const refundAmountRaw = body.refundAmount != null ? Number(body.refundAmount) : undefined;

  return await adminDb.runTransaction(async (tx) => {
    const subRef = adminDb.collection('farmerSubscriptions').doc(subId);
    const subSnap = await tx.get(subRef);
    if (!subSnap.exists) throw new HttpError(404, 'Subscription not found.');
    const sub = subSnap.data()!;
    const isOwner = sub.ownerId === caller.uid;

    if (action === 'refund' && !caller.isAdmin) {
      throw new HttpError(403, 'Only administrators can issue subscription refunds.');
    }
    if (action === 'cancel' && !isOwner && !caller.isAdmin) {
      throw new HttpError(403, 'You can only cancel your own subscription.');
    }
    if (action === 'refund' && sub.status === 'refunded') {
      return { ok: true, id: subId, status: 'refunded', deduplicated: true };
    }

    const adjRef = adminDb.collection('revenueLedger').doc(`adj_sub_${subId}`);
    const adjSnap = action === 'refund' ? await tx.get(adjRef) : null;
    const now = FieldValue.serverTimestamp();

    if (action === 'cancel') {
      tx.update(subRef, {
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
        updatedAt: now,
      });
      await appendAuditLog(tx, {
        action: 'subscription_cancelled',
        targetType: 'farmerSubscriptions',
        targetId: subId,
        actorUid: caller.uid,
        note,
      });
      return { ok: true, id: subId, status: 'cancelled' };
    }

    const maxPrice = roundMoney(Number(sub.price || 0));
    const amount = refundAmountRaw != null ? roundMoney(refundAmountRaw) : maxPrice;
    if (!Number.isFinite(amount) || amount <= 0 || amount > maxPrice) {
      throw new HttpError(400, `Refund amount must be between ₱0.01 and ₱${maxPrice}.`);
    }

    tx.update(subRef, {
      status: 'refunded',
      refundAmount: amount,
      updatedAt: now,
    });

    if (adjSnap && !adjSnap.exists) {
      tx.set(adjRef, {
        id: adjRef.id,
        sourceType: 'refund_adjustment',
        entryType: 'adjustment',
        amount: -amount,
        currency: 'PHP',
        referenceId: subId,
        partyUid: String(sub.ownerId),
        paymentMethod: 'admin_confirmed',
        note: `Subscription refund: ${note}`,
        actorUid: caller.uid,
        createdAt: now,
      });
    }

    await appendAuditLog(tx, {
      action: 'subscription_refunded',
      targetType: 'farmerSubscriptions',
      targetId: subId,
      actorUid: caller.uid,
      note,
      metadata: { refundAmount: amount },
    });

    return { ok: true, id: subId, status: 'refunded', refundAmount: amount };
  });
}

export async function runSubscriptionMaintenance(caller: VerifiedCaller) {
  await ensureReady();
  if (!caller.isAdmin) throw new HttpError(403, 'Administrator access required.');

  const snap = await adminDb
    .collection('farmerSubscriptions')
    .where('status', 'in', ['active', 'grace_period'])
    .limit(200)
    .get();

  const nowMs = Date.now();
  let movedToGrace = 0;
  let movedToExpired = 0;

  for (const d of snap.docs) {
    const s = d.data();
    const expMs = s.expiresAt ? Date.parse(String(s.expiresAt)) : 0;
    const graceMs = s.graceEndsAt ? Date.parse(String(s.graceEndsAt)) : expMs;
    if (expMs <= 0) continue;

    if (graceMs <= nowMs) {
      await d.ref.update({ status: 'expired', updatedAt: FieldValue.serverTimestamp() });
      await adminDb.collection('notifications').doc(`ntf_sub_exp_${d.id}`).set({
        recipientId: String(s.ownerId),
        title: `${s.tierName} expired`,
        message: 'Your subscription period and grace window have ended. Your account remains active on Free Farmer with no automatic charges.',
        kind: 'system',
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      });
      movedToExpired++;
    } else if (expMs <= nowMs && s.status === 'active') {
      await d.ref.update({ status: 'grace_period', updatedAt: FieldValue.serverTimestamp() });
      await adminDb.collection('notifications').doc(`ntf_sub_grc_${d.id}`).set({
        recipientId: String(s.ownerId),
        title: `${s.tierName} entered grace period`,
        message: `Your subscription ended and is in grace period until ${String(s.graceEndsAt).slice(0, 10)}. No automatic charges will occur.`,
        kind: 'system',
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      });
      movedToGrace++;
    }
  }

  return { ok: true, checked: snap.size, movedToGrace, movedToExpired };
}

// ---------- FEATURED PRODUCTS & FARMS ----------

export async function applyFeaturedPlacement(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const type = body.type === 'farm' ? 'farm' : 'product';
  const targetId = cleanStr(body.targetId, 128);
  const paymentReference = cleanStr(body.paymentReference, 120);
  const idempotencyKey = cleanStr(body.idempotencyKey, 80);

  if (!VALID_ID_RE.test(targetId)) {
    throw new HttpError(400, 'A valid product or farm ID is required.');
  }
  if (idempotencyKey && !VALID_IDEM_RE.test(idempotencyKey)) {
    throw new HttpError(400, 'Invalid idempotency key.');
  }

  const { config } = await getMonetizationConfigAndTiers();
  const durationDays = Math.max(1, Math.min(365, Math.round(Number(body.durationDays ?? config.featuredDefaultDays) || 30)));
  const price = type === 'farm' ? roundMoney(config.featuredFarmPrice) : roundMoney(config.featuredProductPrice);

  let targetTitle = '';
  let municipality = 'Boac';
  if (type === 'product') {
    const pSnap = await adminDb.collection('products').doc(targetId).get();
    if (!pSnap.exists) throw new HttpError(404, 'Product not found.');
    const p = pSnap.data()!;
    if (p.sellerId !== caller.uid && !caller.isAdmin) {
      throw new HttpError(403, 'You can only apply featured placement to your own products.');
    }
    targetTitle = String(p.title || targetId);
    municipality = String(p.municipality || 'Boac');
  } else {
    const fSnap = await adminDb.collection('farms').doc(targetId).get();
    if (!fSnap.exists) throw new HttpError(404, 'Farm profile not found.');
    const f = fSnap.data()!;
    if (f.ownerId !== caller.uid && !caller.isAdmin) {
      throw new HttpError(403, 'You can only apply featured placement to your own farm.');
    }
    targetTitle = String(f.farmName || targetId);
    municipality = String(f.municipality || 'Boac');
  }

  const placementId = makeId('feat');
  const idemDocId = idempotencyKey ? `feat_${caller.uid}_${idempotencyKey}` : null;

  return await adminDb.runTransaction(async (tx) => {
    if (idemDocId) {
      const idemSnap = await tx.get(adminDb.collection('idempotencyKeys').doc(idemDocId));
      if (idemSnap.exists) {
        return { ...(idemSnap.data()?.response as Record<string, unknown>), deduplicated: true };
      }
    }

    const now = FieldValue.serverTimestamp();
    const docData = {
      id: placementId,
      type,
      targetId,
      targetTitle: targetTitle.slice(0, 140),
      ownerId: caller.uid,
      ownerName: (caller.name || caller.email || 'Farmer').slice(0, 120),
      municipality,
      durationDays,
      price,
      status: 'pending_review',
      sponsoredLabel: 'Sponsored',
      paymentReference,
      paymentVerified: false,
      createdAt: now,
      updatedAt: now,
    };
    tx.set(adminDb.collection('featuredPlacements').doc(placementId), docData);
    await appendAuditLog(tx, {
      action: 'featured_placement_applied',
      targetType: 'featuredPlacements',
      targetId: placementId,
      actorUid: caller.uid,
      note: `Applied featured ${type} placement for ${targetTitle} (${durationDays} days).`,
    });

    const response = {
      ok: true,
      id: placementId,
      status: 'pending_review',
      price,
      durationDays,
    };
    if (idemDocId) {
      tx.set(adminDb.collection('idempotencyKeys').doc(idemDocId), { uid: caller.uid, response, createdAt: now });
    }
    return response;
  });
}

export async function reviewFeaturedPlacement(
  caller: VerifiedCaller,
  placementId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Administrator approval is required for featured placements.');
  }
  if (!VALID_ID_RE.test(placementId)) throw new HttpError(400, 'Invalid placement ID.');
  const decision = cleanStr(body.decision, 20);
  const paymentReference = cleanStr(body.paymentReference, 120);
  const reviewNote = cleanStr(body.reviewNote, 300);

  if (!['approve', 'reject', 'expire', 'refund'].includes(decision)) {
    throw new HttpError(400, 'Decision must be approve, reject, expire, or refund.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const ref = adminDb.collection('featuredPlacements').doc(placementId);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, 'Placement not found.');
    const p = snap.data()!;
    const revRef = adminDb.collection('revenueLedger').doc(`rev_feat_${placementId}`);
    const adjRef = adminDb.collection('revenueLedger').doc(`adj_feat_${placementId}`);
    const [revSnap, adjSnap] = await Promise.all([tx.get(revRef), tx.get(adjRef)]);
    const now = FieldValue.serverTimestamp();

    if (decision === 'approve') {
      if (Number(p.price || 0) > 0 && (!paymentReference || paymentReference.length < 3)) {
        throw new HttpError(400, 'Verified payment reference is required before activating a paid featured placement.');
      }
      const startMs = Date.now();
      const expMs = startMs + Math.max(1, Number(p.durationDays || 30)) * 86_400_000;
      const startsAt = new Date(startMs).toISOString();
      const expiresAt = new Date(expMs).toISOString();

      tx.update(ref, {
        status: 'approved_active',
        paymentVerified: true,
        paymentReference: paymentReference || p.paymentReference || 'ADMIN_APPROVED',
        startsAt,
        expiresAt,
        reviewNote,
        reviewedBy: caller.uid,
        updatedAt: now,
      });

      const amt = roundMoney(Number(p.price || 0));
      if (amt > 0 && !revSnap.exists) {
        tx.set(revRef, {
          id: revRef.id,
          sourceType: p.type === 'farm' ? 'featured_farm' : 'featured_product',
          entryType: 'revenue',
          amount: amt,
          currency: 'PHP',
          referenceId: placementId,
          partyUid: String(p.ownerId),
          municipality: String(p.municipality || 'Boac'),
          paymentMethod: 'admin_confirmed',
          paymentReference: paymentReference || 'ADMIN_APPROVED',
          note: `Featured ${p.type} approved: ${p.targetTitle} (${p.durationDays} days).`,
          actorUid: caller.uid,
          createdAt: now,
        });
      }
      await appendAuditLog(tx, {
        action: 'featured_placement_approved',
        targetType: 'featuredPlacements',
        targetId: placementId,
        actorUid: caller.uid,
        note: reviewNote || `Approved featured ${p.type} (${p.targetTitle}).`,
        metadata: { amount: amt, expiresAt },
      });
      return { ok: true, id: placementId, status: 'approved_active', startsAt, expiresAt };
    }

    if (decision === 'refund') {
      const amt = roundMoney(Number(p.price || 0));
      tx.update(ref, { status: 'refunded', reviewNote, reviewedBy: caller.uid, updatedAt: now });
      if (amt > 0 && revSnap.exists && !adjSnap.exists) {
        tx.set(adjRef, {
          id: adjRef.id,
          sourceType: 'refund_adjustment',
          entryType: 'adjustment',
          amount: -amt,
          currency: 'PHP',
          referenceId: placementId,
          partyUid: String(p.ownerId),
          municipality: String(p.municipality || 'Boac'),
          note: `Featured placement refunded: ${reviewNote || p.targetTitle}`,
          actorUid: caller.uid,
          createdAt: now,
        });
      }
      await appendAuditLog(tx, {
        action: 'featured_placement_refunded',
        targetType: 'featuredPlacements',
        targetId: placementId,
        actorUid: caller.uid,
        note: reviewNote || 'Featured placement refunded.',
      });
      return { ok: true, id: placementId, status: 'refunded' };
    }

    const nextStatus = decision === 'reject' ? 'rejected' : 'expired';
    tx.update(ref, { status: nextStatus, reviewNote, reviewedBy: caller.uid, updatedAt: now });
    await appendAuditLog(tx, {
      action: `featured_placement_${nextStatus}`,
      targetType: 'featuredPlacements',
      targetId: placementId,
      actorUid: caller.uid,
      note: reviewNote || `Placement marked ${nextStatus}.`,
    });
    return { ok: true, id: placementId, status: nextStatus };
  });
}

export async function listActiveFeaturedPlacements() {
  await ensureReady();
  const snap = await adminDb
    .collection('featuredPlacements')
    .where('status', '==', 'approved_active')
    .limit(50)
    .get();
  const nowMs = Date.now();
  const placements = snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as Record<string, unknown>))
    .filter((p) => !p.expiresAt || Date.parse(String(p.expiresAt)) > nowMs);
  return { placements };
}

// ---------- SPONSORED AGRICULTURAL ADVERTISEMENTS ----------

export async function createAdCampaign(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const businessName = cleanStr(body.businessName, 120);
  const title = cleanStr(body.title, 100);
  const description = cleanStr(body.description, 400);
  const category = cleanStr(body.category, 40) || 'local_business';
  const municipality = cleanStr(body.municipality, 60) || 'Boac';
  const imageDataUrl = cleanSafeImageDataUrl(body.imageDataUrl);
  const targetUrl = cleanSafeTargetUrl(body.targetUrl);
  const paymentReference = cleanStr(body.paymentReference, 120);
  const { config } = await getMonetizationConfigAndTiers();
  const durationDays = Math.max(1, Math.min(365, Math.round(Number(body.durationDays ?? config.adDefaultDays) || 30)));
  const budget = roundMoney(Math.max(0, Math.min(250_000, Number(body.budget ?? config.adDefaultPrice) || 0)));

  if (businessName.length < 2 || title.length < 3 || description.length < 10) {
    throw new HttpError(400, 'Business name, ad title, and description are required.');
  }
  if (!ALLOWED_AD_CATEGORIES.has(category)) {
    throw new HttpError(400, 'Please select a valid agricultural advertisement category.');
  }
  if (!MARINDUQUE_MUNICIPALITIES.has(municipality) && municipality !== 'All Marinduque') {
    throw new HttpError(400, 'Invalid municipality target.');
  }
  const combinedText = `${title} ${description}`.toLowerCase();
  if (PROHIBITED_AD_TERMS.some((t) => combinedText.includes(t))) {
    throw new HttpError(400, 'Advertisement contains prohibited or misleading promotional claims.');
  }

  const campaignId = makeId('ad');
  const now = FieldValue.serverTimestamp();
  await adminDb.collection('adCampaigns').doc(campaignId).set({
    id: campaignId,
    advertiserId: caller.uid,
    advertiserName: (caller.name || caller.email || 'Advertiser').slice(0, 120),
    businessName,
    title,
    description,
    category,
    imageDataUrl,
    targetUrl,
    municipality,
    budget,
    durationDays,
    status: 'pending_review',
    sponsoredLabel: 'Sponsored Advertisement',
    paymentReference,
    paymentVerified: false,
    impressions: 0,
    clicks: 0,
    createdAt: now,
    updatedAt: now,
  });

  await appendAuditLog(null, {
    action: 'ad_campaign_submitted',
    targetType: 'adCampaigns',
    targetId: campaignId,
    actorUid: caller.uid,
    note: `Submitted ad campaign "${title}" by ${businessName}.`,
    metadata: { budget, durationDays },
  });

  return { ok: true, id: campaignId, status: 'pending_review' };
}

export async function reviewAdCampaign(
  caller: VerifiedCaller,
  campaignId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Administrator access required to review advertisements.');
  }
  if (!VALID_ID_RE.test(campaignId)) throw new HttpError(400, 'Invalid campaign ID.');
  const decision = cleanStr(body.decision, 20);
  const paymentReference = cleanStr(body.paymentReference, 120);
  const reviewNote = cleanStr(body.reviewNote, 300);
  if (!['approve', 'reject', 'pause', 'refund'].includes(decision)) {
    throw new HttpError(400, 'Decision must be approve, reject, pause, or refund.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const ref = adminDb.collection('adCampaigns').doc(campaignId);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, 'Ad campaign not found.');
    const c = snap.data()!;
    const revRef = adminDb.collection('revenueLedger').doc(`rev_ad_${campaignId}`);
    const adjRef = adminDb.collection('revenueLedger').doc(`adj_ad_${campaignId}`);
    const [revSnap, adjSnap] = await Promise.all([tx.get(revRef), tx.get(adjRef)]);
    const now = FieldValue.serverTimestamp();

    if (decision === 'approve') {
      if (Number(c.budget || 0) > 0 && (!paymentReference || paymentReference.length < 3)) {
        throw new HttpError(400, 'Verified payment reference is required before publishing a paid campaign.');
      }
      const startMs = Date.now();
      const expMs = startMs + Math.max(1, Number(c.durationDays || 30)) * 86_400_000;
      const startsAt = new Date(startMs).toISOString();
      const expiresAt = new Date(expMs).toISOString();

      tx.update(ref, {
        status: 'approved_active',
        paymentVerified: true,
        paymentReference: paymentReference || c.paymentReference || 'ADMIN_APPROVED',
        startsAt,
        expiresAt,
        reviewNote,
        reviewedBy: caller.uid,
        updatedAt: now,
      });

      const amt = roundMoney(Number(c.budget || 0));
      if (amt > 0 && !revSnap.exists) {
        tx.set(revRef, {
          id: revRef.id,
          sourceType: 'advertisement',
          entryType: 'revenue',
          amount: amt,
          currency: 'PHP',
          referenceId: campaignId,
          partyUid: String(c.advertiserId),
          municipality: String(c.municipality || 'Boac'),
          paymentMethod: 'admin_confirmed',
          paymentReference: paymentReference || 'ADMIN_APPROVED',
          note: `Sponsored ad approved: ${c.title} (${c.businessName}).`,
          actorUid: caller.uid,
          createdAt: now,
        });
      }
      await appendAuditLog(tx, {
        action: 'ad_campaign_approved',
        targetType: 'adCampaigns',
        targetId: campaignId,
        actorUid: caller.uid,
        note: reviewNote || `Approved campaign "${c.title}".`,
        metadata: { amount: amt, expiresAt },
      });
      return { ok: true, id: campaignId, status: 'approved_active', startsAt, expiresAt };
    }

    if (decision === 'refund') {
      const amt = roundMoney(Number(c.budget || 0));
      tx.update(ref, { status: 'refunded', reviewNote, reviewedBy: caller.uid, updatedAt: now });
      if (amt > 0 && revSnap.exists && !adjSnap.exists) {
        tx.set(adjRef, {
          id: adjRef.id,
          sourceType: 'refund_adjustment',
          entryType: 'adjustment',
          amount: -amt,
          currency: 'PHP',
          referenceId: campaignId,
          partyUid: String(c.advertiserId),
          municipality: String(c.municipality || 'Boac'),
          note: `Ad campaign refunded: ${reviewNote || c.title}`,
          actorUid: caller.uid,
          createdAt: now,
        });
      }
      await appendAuditLog(tx, {
        action: 'ad_campaign_refunded',
        targetType: 'adCampaigns',
        targetId: campaignId,
        actorUid: caller.uid,
        note: reviewNote || 'Ad campaign refunded.',
      });
      return { ok: true, id: campaignId, status: 'refunded' };
    }

    const nextStatus = decision === 'reject' ? 'rejected' : 'paused';
    tx.update(ref, { status: nextStatus, reviewNote, reviewedBy: caller.uid, updatedAt: now });
    await appendAuditLog(tx, {
      action: `ad_campaign_${nextStatus}`,
      targetType: 'adCampaigns',
      targetId: campaignId,
      actorUid: caller.uid,
      note: reviewNote || `Campaign marked ${nextStatus}.`,
    });
    return { ok: true, id: campaignId, status: nextStatus };
  });
}

export async function listActiveAdCampaigns() {
  await ensureReady();
  const snap = await adminDb
    .collection('adCampaigns')
    .where('status', '==', 'approved_active')
    .limit(30)
    .get();
  const nowMs = Date.now();
  const campaigns = snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as Record<string, unknown>))
    .filter((c) => !c.expiresAt || Date.parse(String(c.expiresAt)) > nowMs);
  return { campaigns };
}

export async function trackAdEvent(campaignId: string, event: string, actorKey: string) {
  await ensureReady();
  if (!VALID_ID_RE.test(campaignId)) throw new HttpError(400, 'Invalid campaign ID.');
  if (event !== 'impression' && event !== 'click') throw new HttpError(400, 'Invalid event type.');

  const now = Date.now();
  const key = `${actorKey}:${campaignId}:${event}`;
  const bucket = (adTrackBuckets.get(key) || []).filter((ts) => ts > now - 60_000);
  if (bucket.length >= 10) {
    return { ok: true, rateLimited: true };
  }
  bucket.push(now);
  adTrackBuckets.set(key, bucket);

  const ref = adminDb.collection('adCampaigns').doc(campaignId);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.status !== 'approved_active') {
    throw new HttpError(404, 'Active campaign not found.');
  }
  await ref.update({
    [event === 'impression' ? 'impressions' : 'clicks']: FieldValue.increment(1),
  });
  return { ok: true };
}

// ---------- FARMER FINANCIAL DASHBOARD (STRICT SELLER ISOLATION) ----------

export async function getFarmerFinancialDashboard(caller: VerifiedCaller) {
  await ensureReady();
  const [ordersSnap, commsSnap, subsSnap, featSnap, adsSnap, ledgerSnap, entitlements, publicCfg] =
    await Promise.all([
      adminDb.collection('orders').where('sellerId', '==', caller.uid).limit(200).get(),
      adminDb.collection('commissions').where('sellerId', '==', caller.uid).limit(200).get(),
      adminDb.collection('farmerSubscriptions').where('ownerId', '==', caller.uid).limit(50).get(),
      adminDb.collection('featuredPlacements').where('ownerId', '==', caller.uid).limit(50).get(),
      adminDb.collection('adCampaigns').where('advertiserId', '==', caller.uid).limit(50).get(),
      adminDb.collection('revenueLedger').where('partyUid', '==', caller.uid).limit(100).get(),
      getUserEntitlements(caller.uid),
      getMonetizationConfigAndTiers(),
    ]);

  let grossMarketplaceSales = 0;
  let completedOrderCount = 0;
  let riderDeliveryCharges = 0;
  let commissionDeductions = 0;
  let refunds = 0;

  for (const d of ordersSnap.docs) {
    const o = d.data();
    if (o.status === 'completed') {
      completedOrderCount++;
      grossMarketplaceSales += Number(o.subtotal || 0);
      riderDeliveryCharges += Number(o.deliveryFee || 0);
      commissionDeductions += Number(o.commissionAmount || 0);
    }
    if (o.paymentStatus === 'refunded') {
      refunds += Number(o.subtotal || 0);
    } else if (o.paymentStatus === 'partially_refunded') {
      refunds += Number(o.refundAmount || 0);
    }
  }

  let subscriptionCharges = 0;
  for (const d of subsSnap.docs) {
    const s = d.data();
    if (['active', 'grace_period', 'expired'].includes(String(s.status))) {
      subscriptionCharges += Number(s.price || 0);
    }
  }

  let promotionExpenses = 0;
  for (const d of featSnap.docs) {
    const f = d.data();
    if (['approved_active', 'expired'].includes(String(f.status))) {
      promotionExpenses += Number(f.price || 0);
    }
  }
  for (const d of adsSnap.docs) {
    const a = d.data();
    if (['approved_active', 'paused', 'expired'].includes(String(a.status))) {
      promotionExpenses += Number(a.budget || 0);
    }
  }

  const netSellerProceeds = roundMoney(grossMarketplaceSales - commissionDeductions - refunds);

  return {
    generatedAt: new Date().toISOString(),
    entitlements,
    config: publicCfg.config,
    tiers: publicCfg.tiers,
    paymentStatus: publicCfg.paymentStatus,
    summary: {
      grossMarketplaceSales: roundMoney(grossMarketplaceSales),
      completedOrderCount,
      commissionDeductions: roundMoney(commissionDeductions),
      riderDeliveryCharges: roundMoney(riderDeliveryCharges),
      refunds: roundMoney(refunds),
      netSellerProceeds,
      subscriptionCharges: roundMoney(subscriptionCharges),
      promotionExpenses: roundMoney(promotionExpenses),
    },
    commissions: commsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    subscriptions: subsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    featuredPlacements: featSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    adCampaigns: adsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    ledger: ledgerSnap.docs
      .map((d) => ({ id: d.id, ...d.data(), ms: d.data().createdAt?.toMillis?.() ?? 0 }))
      .sort((a, b) => b.ms - a.ms)
      .map(({ ms: _m, ...rest }) => rest),
  };
}

// ---------- ADMIN REVENUE DASHBOARD (/admin/revenue) ----------

export async function getAdminRevenueOverview(caller: VerifiedCaller) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Administrator access required for platform revenue reports.');
  }

  const [ledgerSnap, subsSnap, featSnap, adsSnap, auditSnap, publicCfg, ordersSnap] =
    await Promise.all([
      adminDb.collection('revenueLedger').limit(500).get(),
      adminDb.collection('farmerSubscriptions').limit(200).get(),
      adminDb.collection('featuredPlacements').limit(200).get(),
      adminDb.collection('adCampaigns').limit(200).get(),
      adminDb.collection('revenueAuditLogs').limit(100).get(),
      getMonetizationConfigAndTiers(),
      adminDb.collection('orders').limit(300).get(),
    ]);

  const totals = {
    totalPlatformRevenue: 0,
    grossRevenue: 0,
    marketplaceCommissions: 0,
    subscriptionRevenue: 0,
    featuredListingRevenue: 0,
    advertisingRevenue: 0,
    logisticsServiceRevenue: 0,
    refundsAndAdjustments: 0,
  };
  const byMunicipality: Record<string, number> = {};
  const byPeriod: Record<string, number> = {};

  const ledgerEntries = ledgerSnap.docs
    .map((d) => {
      const data = d.data();
      const amount = Number(data.amount || 0);
      const src = String(data.sourceType || '');
      const muni = String(data.municipality || 'Unspecified');
      const ms = data.createdAt?.toMillis?.() ?? 0;
      const periodKey = ms > 0 ? new Date(ms).toISOString().slice(0, 7) : 'Unknown';

      totals.totalPlatformRevenue += amount;
      if (amount > 0) totals.grossRevenue += amount;
      if (src === 'commission') totals.marketplaceCommissions += amount;
      else if (src === 'subscription') totals.subscriptionRevenue += amount;
      else if (src === 'featured_product' || src === 'featured_farm') totals.featuredListingRevenue += amount;
      else if (src === 'advertisement') totals.advertisingRevenue += amount;
      else if (src === 'logistics_service_fee') totals.logisticsServiceRevenue += amount;
      else if (src === 'refund_adjustment' || src === 'commission_adjustment') {
        totals.refundsAndAdjustments += amount;
      }

      byMunicipality[muni] = roundMoney((byMunicipality[muni] || 0) + amount);
      byPeriod[periodKey] = roundMoney((byPeriod[periodKey] || 0) + amount);

      return { id: d.id, ...data, ms };
    })
    .sort((a, b) => b.ms - a.ms)
    .map(({ ms: _m, ...rest }) => rest);

  // Separate rider delivery payouts / gross order value so they are NEVER mixed into platform revenue
  let separatedFarmerGrossSales = 0;
  let separatedRiderDeliveryFees = 0;
  for (const d of ordersSnap.docs) {
    const o = d.data();
    if (o.status === 'completed') {
      separatedFarmerGrossSales += Number(o.subtotal || 0);
      separatedRiderDeliveryFees += Number(o.deliveryFee || 0);
    }
  }

  for (const k of Object.keys(totals) as (keyof typeof totals)[]) {
    totals[k] = roundMoney(totals[k]);
  }

  const subscriptions = subsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const featuredPlacements = featSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const adCampaigns = adsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  return {
    generatedAt: new Date().toISOString(),
    config: publicCfg.config,
    tiers: publicCfg.tiers,
    paymentStatus: publicCfg.paymentStatus,
    totals,
    separatedFlows: {
      note: 'Farmer gross sales and rider delivery earnings are strictly excluded from AgriGo platform revenue.',
      farmerGrossSales: roundMoney(separatedFarmerGrossSales),
      riderDeliveryFees: roundMoney(separatedRiderDeliveryFees),
    },
    byMunicipality,
    byPeriod,
    pendingCounts: {
      subscriptions: subscriptions.filter((s) => (s as Record<string, unknown>).status === 'pending_payment').length,
      featuredPlacements: featuredPlacements.filter((p) => (p as Record<string, unknown>).status === 'pending_review').length,
      adCampaigns: adCampaigns.filter((a) => (a as Record<string, unknown>).status === 'pending_review').length,
    },
    subscriptions,
    featuredPlacements,
    adCampaigns,
    ledger: ledgerEntries.slice(0, 120),
    auditLogs: auditSnap.docs
      .map((d) => ({ id: d.id, ...d.data(), ms: d.data().createdAt?.toMillis?.() ?? 0 }))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 80)
      .map(({ ms: _m, ...rest }) => rest),
  };
}
