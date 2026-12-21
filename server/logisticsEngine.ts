import crypto from 'crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminDb, checkServerFirestoreReady, type VerifiedCaller } from './firebaseAdmin';
import { HttpError } from './orderEngine';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{3,128}$/;
const MARINDUQUE_MUNICIPALITIES = [
  'Boac',
  'Mogpog',
  'Gasan',
  'Buenavista',
  'Torrijos',
  'Santa Cruz',
] as const;
const MUNI_SET = new Set<string>(MARINDUQUE_MUNICIPALITIES);

const VEHICLE_CATEGORIES = new Set([
  'motorcycle',
  'tricycle',
  'bicycle',
  'multicab',
  'pickup',
  'van',
  'other',
]);

const ACTIVE_DELIVERY_STATUSES = new Set([
  'assigned',
  'rider_accepted',
  'going_to_pickup',
  'arrived_at_pickup',
  'picked_up',
  'in_transit',
  'arrived_at_destination',
]);

const OFFER_STATUSES = new Set(['open', 'awaiting_assignment']);

export const DELIVERY_STATUS_LABEL: Record<string, string> = {
  open: 'Awaiting Assignment',
  awaiting_assignment: 'Awaiting Assignment',
  assigned: 'Assigned',
  accepted: 'Rider Accepted',
  rider_accepted: 'Rider Accepted',
  going_to_pickup: 'Going to Pickup',
  arrived_at_pickup: 'Arrived at Pickup',
  picked_up: 'Picked Up',
  in_transit: 'In Transit',
  arrived_at_destination: 'Arrived at Destination',
  delivered: 'Delivered',
  failed_delivery: 'Failed Delivery',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function cleanStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function cleanDataUrl(val: unknown): string {
  if (typeof val !== 'string' || !val) return '';
  if (val.length > 350_000) {
    throw new HttpError(400, 'Uploaded image must be compressed under 350 KB.');
  }
  if (!/^data:image\/(jpeg|webp|png);base64,/.test(val)) {
    throw new HttpError(400, 'Uploaded files must be JPEG, PNG, or WebP images.');
  }
  return val;
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

async function ensureReady() {
  const probe = await checkServerFirestoreReady();
  if (!probe.ready) {
    throw new HttpError(
      503,
      probe.reason || 'Trusted logistics backend is not configured in this environment.',
      'SERVER_FIRESTORE_UNAVAILABLE'
    );
  }
}

export function buildDefaultFeeRule() {
  const municipalityCoverage: Record<string, {
    municipality: string;
    enabled: boolean;
    zone: string;
    baseFee: number;
    crossFee: number;
    specialHandlingNote: string;
  }> = {};
  for (const m of MARINDUQUE_MUNICIPALITIES) {
    municipalityCoverage[m] = {
      municipality: m,
      enabled: true,
      zone: m === 'Boac' || m === 'Mogpog' || m === 'Gasan' ? 'West Zone' : 'East/South Zone',
      baseFee: 50,
      crossFee: 120,
      specialHandlingNote: '',
    };
  }
  return {
    id: 'marinduque',
    province: 'Marinduque',
    sameMunicipalityBaseFee: 50,
    crossMunicipalityBaseFee: 120,
    vehicleSurcharges: {
      bicycle: 0,
      motorcycle: 0,
      tricycle: 15,
      multicab: 80,
      pickup: 120,
      van: 150,
      other: 50,
    },
    fragileHandlingFee: 25,
    bulkyHandlingFee: 50,
    pairOverrides: {} as Record<string, number>,
    municipalityCoverage,
    changeHistory: [] as { actorUid: string; note: string; at: string }[],
  };
}

export async function getDeliveryFeeConfig() {
  await ensureReady();
  const [ruleSnap, settingsSnap] = await Promise.all([
    adminDb.collection('deliveryFeeRules').doc('marinduque').get(),
    adminDb.collection('settings').doc('platform').get(),
  ]);
  const defaults = buildDefaultFeeRule();
  if (settingsSnap.exists) {
    const s = settingsSnap.data()!;
    if (Number.isFinite(Number(s.baseDeliveryFee))) {
      defaults.sameMunicipalityBaseFee = Math.max(0, Number(s.baseDeliveryFee));
    }
    if (Number.isFinite(Number(s.crossMunicipalityFee))) {
      defaults.crossMunicipalityBaseFee = Math.max(0, Number(s.crossMunicipalityFee));
    }
  }
  if (!ruleSnap.exists) {
    return { ...defaults, configured: false };
  }
  return {
    ...defaults,
    ...ruleSnap.data(),
    id: 'marinduque',
    configured: true,
  };
}

export function computeFeeFromRule(
  rule: ReturnType<typeof buildDefaultFeeRule>,
  pickupMuni: string,
  destMuni: string,
  opts?: { vehicleType?: string; fragile?: boolean; bulky?: boolean }
) {
  const same = pickupMuni === destMuni;
  const pairKey1 = `${pickupMuni}__${destMuni}`;
  const pairKey2 = `${destMuni}__${pickupMuni}`;
  let base = same ? Number(rule.sameMunicipalityBaseFee || 50) : Number(rule.crossMunicipalityBaseFee || 120);

  const destRule = rule.municipalityCoverage?.[destMuni];
  const pickupRule = rule.municipalityCoverage?.[pickupMuni];

  if (destRule && destRule.enabled === false) {
    return {
      covered: false,
      fee: 0,
      reason: `Delivery coverage to ${destMuni} is currently paused by administration.`,
    };
  }
  if (pickupRule && pickupRule.enabled === false) {
    return {
      covered: false,
      fee: 0,
      reason: `Pickup coverage from ${pickupMuni} is currently paused by administration.`,
    };
  }

  if (rule.pairOverrides && Number.isFinite(Number(rule.pairOverrides[pairKey1]))) {
    base = Math.max(0, Number(rule.pairOverrides[pairKey1]));
  } else if (rule.pairOverrides && Number.isFinite(Number(rule.pairOverrides[pairKey2]))) {
    base = Math.max(0, Number(rule.pairOverrides[pairKey2]));
  } else if (destRule) {
    base = same ? Math.max(0, Number(destRule.baseFee ?? base)) : Math.max(0, Number(destRule.crossFee ?? base));
  }

  const veh = opts?.vehicleType || 'motorcycle';
  const vehFee = Number(rule.vehicleSurcharges?.[veh as keyof typeof rule.vehicleSurcharges] ?? 0);
  const fragileFee = opts?.fragile ? Math.max(0, Number(rule.fragileHandlingFee || 0)) : 0;
  const bulkyFee = opts?.bulky ? Math.max(0, Number(rule.bulkyHandlingFee || 0)) : 0;

  return {
    covered: true,
    fee: roundMoney(base + vehFee + fragileFee + bulkyFee),
    breakdown: { base, vehicleSurcharge: vehFee, fragileFee, bulkyFee },
  };
}

export async function quoteDeliveryFees(body: Record<string, unknown>) {
  const rule = await getDeliveryFeeConfig();
  const destMuni = cleanStr(body.destinationMunicipality, 60) || 'Boac';
  const rawPickup = Array.isArray(body.pickupMunicipalities) ? body.pickupMunicipalities : [cleanStr(body.pickupMunicipality, 60) || 'Boac'];
  const vehicleType = cleanStr(body.vehicleType, 32) || 'motorcycle';
  const fragile = Boolean(body.fragile);
  const bulky = Boolean(body.bulky);

  const quotes = rawPickup.slice(0, 20).map((m) => {
    const pickupMuni = cleanStr(m, 60) || 'Boac';
    const q = computeFeeFromRule(rule as ReturnType<typeof buildDefaultFeeRule>, pickupMuni, destMuni, {
      vehicleType,
      fragile,
      bulky,
    });
    return {
      pickupMunicipality: pickupMuni,
      destinationMunicipality: destMuni,
      ...q,
    };
  });

  return {
    province: 'Marinduque',
    disclaimer: 'Configurable AgriGo platform estimates — not government-mandated transport rates.',
    quotes,
    totalFee: roundMoney(quotes.reduce((s, q) => s + (q.fee || 0), 0)),
  };
}

export async function saveDeliveryFeeConfig(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Administrator access required to update delivery fee rules.');
  }

  const ref = adminDb.collection('deliveryFeeRules').doc('marinduque');
  const existingSnap = await ref.get();
  const current = existingSnap.exists ? existingSnap.data()! : buildDefaultFeeRule();

  const sameFee = Number(body.sameMunicipalityBaseFee ?? current.sameMunicipalityBaseFee);
  const crossFee = Number(body.crossMunicipalityBaseFee ?? current.crossMunicipalityBaseFee);
  const fragileFee = Number(body.fragileHandlingFee ?? current.fragileHandlingFee);
  const bulkyFee = Number(body.bulkyHandlingFee ?? current.bulkyHandlingFee);

  if (
    !Number.isFinite(sameFee) || sameFee < 0 || sameFee > 10000 ||
    !Number.isFinite(crossFee) || crossFee < 0 || crossFee > 10000 ||
    !Number.isFinite(fragileFee) || fragileFee < 0 || fragileFee > 5000 ||
    !Number.isFinite(bulkyFee) || bulkyFee < 0 || bulkyFee > 5000
  ) {
    throw new HttpError(400, 'Fee values must be valid non-negative numbers.');
  }

  const vehicleSurcharges: Record<string, number> = { ...current.vehicleSurcharges };
  if (body.vehicleSurcharges && typeof body.vehicleSurcharges === 'object') {
    for (const [k, v] of Object.entries(body.vehicleSurcharges as Record<string, unknown>)) {
      if (VEHICLE_CATEGORIES.has(k)) {
        const num = Number(v);
        if (!Number.isFinite(num) || num < 0 || num > 10000) {
          throw new HttpError(400, `Invalid surcharge for ${k}.`);
        }
        vehicleSurcharges[k] = roundMoney(num);
      }
    }
  }

  const municipalityCoverage: Record<string, unknown> = { ...current.municipalityCoverage };
  if (body.municipalityCoverage && typeof body.municipalityCoverage === 'object') {
    for (const [m, rawRule] of Object.entries(body.municipalityCoverage as Record<string, unknown>)) {
      if (!MUNI_SET.has(m) || !rawRule || typeof rawRule !== 'object') continue;
      const r = rawRule as Record<string, unknown>;
      municipalityCoverage[m] = {
        municipality: m,
        enabled: Boolean(r.enabled ?? true),
        zone: cleanStr(r.zone, 60) || 'Marinduque',
        baseFee: roundMoney(Math.max(0, Math.min(10000, Number(r.baseFee ?? sameFee) || 0))),
        crossFee: roundMoney(Math.max(0, Math.min(10000, Number(r.crossFee ?? crossFee) || 0))),
        specialHandlingNote: cleanStr(r.specialHandlingNote, 200),
      };
    }
  }

  const pairOverrides: Record<string, number> = {};
  if (body.pairOverrides && typeof body.pairOverrides === 'object') {
    for (const [k, v] of Object.entries(body.pairOverrides as Record<string, unknown>)) {
      const num = Number(v);
      const normKey = k.replace(/\s*->\s*/g, '__').trim();
      if (Number.isFinite(num) && num >= 0 && num <= 10000 && normKey.includes('__')) {
        pairOverrides[normKey.slice(0, 80)] = roundMoney(num);
      }
    }
  } else if (current.pairOverrides) {
    Object.assign(pairOverrides, current.pairOverrides);
  }

  const note = cleanStr(body.changeNote, 200) || 'Updated delivery fee rules and coverage.';
  const prevHistory = Array.isArray(current.changeHistory) ? current.changeHistory : [];
  const nextHistory = [
    { actorUid: caller.uid, note, at: new Date().toISOString() },
    ...prevHistory,
  ].slice(0, 40);

  await ref.set({
    id: 'marinduque',
    province: 'Marinduque',
    sameMunicipalityBaseFee: roundMoney(sameFee),
    crossMunicipalityBaseFee: roundMoney(crossFee),
    vehicleSurcharges,
    fragileHandlingFee: roundMoney(fragileFee),
    bulkyHandlingFee: roundMoney(bulkyFee),
    pairOverrides,
    municipalityCoverage,
    changeHistory: nextHistory,
    updatedBy: caller.uid,
    updatedAt: FieldValue.serverTimestamp(),
  });

  // Keep platform settings base/cross fees synchronized for Phase 4 compatibility
  await adminDb.collection('settings').doc('platform').set(
    {
      baseDeliveryFee: roundMoney(sameFee),
      crossMunicipalityFee: roundMoney(crossFee),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  return { ok: true, sameMunicipalityBaseFee: roundMoney(sameFee), crossMunicipalityBaseFee: roundMoney(crossFee) };
}

// ---------- RIDER REGISTRATION & VERIFICATION ----------

export async function getMyRiderState(caller: VerifiedCaller) {
  await ensureReady();
  const [appSnap, profSnap] = await Promise.all([
    adminDb.collection('riderApplications').doc(caller.uid).get(),
    adminDb.collection('riderProfiles').doc(caller.uid).get(),
  ]);
  return {
    application: appSnap.exists ? { id: appSnap.id, ...appSnap.data() } : null,
    profile: profSnap.exists ? profSnap.data() : null,
  };
}

export async function submitRiderApplication(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  if (!caller.emailVerified) {
    throw new HttpError(403, 'Please verify your email address before submitting a rider application.');
  }

  const action = cleanStr(body.action, 20) === 'draft' ? 'draft' : 'submit';
  const fullName = cleanStr(body.fullName, 120);
  const contactNumber = cleanStr(body.contactNumber, 40);
  const email = cleanStr(body.email, 160) || caller.email;
  const municipality = cleanStr(body.municipality, 60);
  const completeAddress = cleanStr(body.completeAddress, 300);
  const vehicleType = cleanStr(body.vehicleType, 32);
  const vehicleDescription = cleanStr(body.vehicleDescription, 240);
  const vehicleRegistration = cleanStr(body.vehicleRegistration, 100);
  const profilePhotoDataUrl = cleanDataUrl(body.profilePhotoDataUrl);
  const validIdDataUrl = cleanDataUrl(body.validIdDataUrl);
  const additionalDocDataUrl = cleanDataUrl(body.additionalDocDataUrl);

  if (action === 'submit') {
    if (fullName.length < 2) throw new HttpError(400, 'Full name is required.');
    if (contactNumber.length < 7) throw new HttpError(400, 'A valid contact number is required.');
    if (!MUNI_SET.has(municipality)) throw new HttpError(400, 'Select a valid Marinduque municipality.');
    if (completeAddress.length < 5) throw new HttpError(400, 'Complete address is required.');
    if (!VEHICLE_CATEGORIES.has(vehicleType)) throw new HttpError(400, 'Select an approved vehicle category.');
    if (vehicleDescription.length < 3) throw new HttpError(400, 'Vehicle description is required.');
    if (!validIdDataUrl) throw new HttpError(400, 'A valid identification document image is required.');
  }

  const ref = adminDb.collection('riderApplications').doc(caller.uid);
  const result = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const adminsSnap = action === 'submit'
      ? await tx.get(adminDb.collection('admins').limit(10))
      : null;
    const existing = snap.exists ? snap.data()! : null;
    if (existing && (existing.status === 'approved' || existing.status === 'suspended')) {
      throw new HttpError(409, `Your rider application is currently "${existing.status}" and cannot be overwritten.`);
    }

    const nextStatus = action === 'draft' ? 'draft' : 'submitted';
    const now = FieldValue.serverTimestamp();
    const payload = {
      userId: caller.uid,
      fullName: fullName || existing?.fullName || caller.name,
      contactNumber: contactNumber || existing?.contactNumber || '',
      email,
      municipality: municipality || existing?.municipality || 'Boac',
      completeAddress: completeAddress || existing?.completeAddress || '',
      vehicleType: VEHICLE_CATEGORIES.has(vehicleType) ? vehicleType : (existing?.vehicleType || 'motorcycle'),
      vehicleDescription: vehicleDescription || existing?.vehicleDescription || '',
      vehicleRegistration: vehicleRegistration || existing?.vehicleRegistration || '',
      profilePhotoDataUrl: profilePhotoDataUrl || existing?.profilePhotoDataUrl || '',
      validIdDataUrl: validIdDataUrl || existing?.validIdDataUrl || '',
      additionalDocDataUrl: additionalDocDataUrl || existing?.additionalDocDataUrl || '',
      status: nextStatus,
      ...(action === 'submit' ? { submittedAt: new Date().toISOString() } : {}),
      updatedAt: now,
      ...(snap.exists ? {} : { createdAt: now }),
    };
    tx.set(ref, payload, { merge: true });

    if (action === 'submit' && adminsSnap) {
      for (const adm of adminsSnap.docs) {
        tx.set(adminDb.collection('notifications').doc(`ntf_radm_${caller.uid}_${Date.now()}_${adm.id}`.slice(0, 120)), {
          recipientId: adm.id,
          title: 'New rider application submitted',
          message: `${payload.fullName} applied as a ${payload.vehicleType} rider in ${payload.municipality}.`.slice(0, 500),
          kind: 'verification',
          read: false,
          createdAt: now,
        });
      }
    }
    return { status: nextStatus, userId: caller.uid };
  });

  return result;
}

export async function reviewRiderApplication(
  caller: VerifiedCaller,
  riderUid: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Administrator access required to review rider applications.');
  }
  if (!VALID_ID_RE.test(riderUid)) {
    throw new HttpError(400, 'Invalid rider user ID.');
  }
  const decision = cleanStr(body.status, 32);
  if (!['under_review', 'approved', 'rejected', 'suspended'].includes(decision)) {
    throw new HttpError(400, 'Invalid rider review decision.');
  }
  const reviewNotes = cleanStr(body.reviewNotes, 600);
  if ((decision === 'rejected' || decision === 'suspended') && reviewNotes.length < 4) {
    throw new HttpError(400, 'Please provide a brief review reason.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const appRef = adminDb.collection('riderApplications').doc(riderUid);
    const profRef = adminDb.collection('riderProfiles').doc(riderUid);
    const [appSnap, profSnap] = await Promise.all([tx.get(appRef), tx.get(profRef)]);
    if (!appSnap.exists) {
      throw new HttpError(404, 'Rider application not found.');
    }
    const appData = appSnap.data()!;
    const now = FieldValue.serverTimestamp();
    const nowIso = new Date().toISOString();

    tx.update(appRef, {
      status: decision,
      reviewNotes,
      reviewedBy: caller.uid,
      reviewedAt: nowIso,
      updatedAt: now,
    });

    if (decision === 'approved') {
      tx.set(
        profRef,
        {
          userId: riderUid,
          fullName: appData.fullName,
          municipality: appData.municipality,
          vehicleType: appData.vehicleType,
          vehicleDescription: appData.vehicleDescription || '',
          verificationStatus: 'approved',
          availabilityStatus: profSnap.exists && profSnap.data()?.availabilityStatus === 'online' ? 'online' : 'offline',
          activeDeliveryCount: profSnap.exists ? Number(profSnap.data()?.activeDeliveryCount || 0) : 0,
          completedDeliveryCount: profSnap.exists ? Number(profSnap.data()?.completedDeliveryCount || 0) : 0,
          updatedAt: now,
          ...(profSnap.exists ? {} : { createdAt: now }),
        },
        { merge: true }
      );
      tx.set(
        adminDb.collection('publicProfiles').doc(riderUid),
        {
          vehicleType: appData.vehicleType,
          updatedAt: now,
        },
        { merge: true }
      );
    } else if (decision === 'suspended') {
      tx.set(
        profRef,
        {
          userId: riderUid,
          fullName: appData.fullName,
          municipality: appData.municipality,
          vehicleType: appData.vehicleType,
          verificationStatus: 'suspended',
          availabilityStatus: 'suspended',
          updatedAt: now,
          ...(profSnap.exists ? { activeDeliveryCount: profSnap.data()?.activeDeliveryCount || 0, completedDeliveryCount: profSnap.data()?.completedDeliveryCount || 0 } : { activeDeliveryCount: 0, completedDeliveryCount: 0, createdAt: now }),
        },
        { merge: true }
      );
    } else if (profSnap.exists && decision === 'rejected') {
      tx.update(profRef, {
        verificationStatus: 'rejected',
        availabilityStatus: 'offline',
        updatedAt: now,
      });
    }

    tx.set(adminDb.collection('notifications').doc(`ntf_rver_${riderUid}_${decision}_${nowIso.replace(/[^0-9]/g, '').slice(0, 14)}`), {
      recipientId: riderUid,
      title: `Rider application ${decision.replace('_', ' ')}`,
      message: (reviewNotes || `Your AgriGo rider application status is now ${decision.replace('_', ' ')}.`).slice(0, 500),
      kind: 'verification',
      read: false,
      createdAt: now,
    });

    return { riderUid, status: decision };
  });
}

export async function updateRiderAvailability(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  const nextAvail = cleanStr(body.availabilityStatus, 24);
  if (!['online', 'offline', 'busy'].includes(nextAvail)) {
    throw new HttpError(400, 'Choose Online, Offline, or Busy.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const profRef = adminDb.collection('riderProfiles').doc(caller.uid);
    const profSnap = await tx.get(profRef);
    if (!profSnap.exists || profSnap.data()?.verificationStatus !== 'approved') {
      throw new HttpError(403, 'Only approved riders can update delivery availability.');
    }
    if (profSnap.data()?.availabilityStatus === 'suspended') {
      throw new HttpError(403, 'Your rider account is suspended. Contact AgriGo admin.');
    }
    tx.update(profRef, {
      availabilityStatus: nextAvail,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { userId: caller.uid, availabilityStatus: nextAvail };
  });
}

// ---------- PRIVACY-SAFE DELIVERY READS ----------

function redactOffer(id: string, d: FirebaseFirestore.DocumentData) {
  return {
    id,
    deliveryRefCode: d.deliveryRefCode || `DLV-${id.slice(-6).toUpperCase()}`,
    orderCode: d.orderCode,
    pickupMunicipality: d.pickupMunicipality || String(d.pickupLocation || '').split(',')[0] || 'Marinduque',
    destinationMunicipality: d.destinationMunicipality || 'Marinduque',
    pickupLocationGeneral: `${d.pickupMunicipality || String(d.pickupLocation || '').split(',')[0] || 'Marinduque'}, Marinduque`,
    destinationGeneral: `${d.destinationMunicipality || 'Marinduque'}, Marinduque`,
    fee: Number(d.fee || 0),
    status: OFFER_STATUSES.has(String(d.status)) ? 'awaiting_assignment' : d.status,
    createdAt: d.createdAt,
  };
}

export async function listAvailableOffers(caller: VerifiedCaller) {
  await ensureReady();
  const profSnap = await adminDb.collection('riderProfiles').doc(caller.uid).get();
  const isApprovedRider = profSnap.exists && profSnap.data()?.verificationStatus === 'approved' && profSnap.data()?.availabilityStatus !== 'suspended';
  if (!isApprovedRider && !caller.isAdmin) {
    throw new HttpError(403, 'Only approved riders can view open delivery offers.');
  }

  const snap = await adminDb.collection('deliveries').limit(100).get();
  const offers = snap.docs
    .filter((doc) => OFFER_STATUSES.has(String(doc.data().status || '')))
    .map((doc) => redactOffer(doc.id, doc.data()));

  return { offers };
}

export async function getDeliveryTracking(caller: VerifiedCaller, deliveryId: string) {
  await ensureReady();
  if (!VALID_ID_RE.test(deliveryId)) {
    throw new HttpError(400, 'Invalid delivery identifier.');
  }
  const delSnap = await adminDb.collection('deliveries').doc(deliveryId).get();
  if (!delSnap.exists) {
    throw new HttpError(404, 'Delivery record not found.');
  }
  const d = delSnap.data()!;
  const isParticipant =
    caller.isAdmin ||
    d.buyerId === caller.uid ||
    d.sellerId === caller.uid ||
    d.riderId === caller.uid;

  if (!isParticipant) {
    throw new HttpError(403, 'You are not authorized to view this delivery.');
  }

  const [histSnap, evSnap, locSnap] = await Promise.all([
    adminDb.collection('deliveryStatusHistory').where('deliveryId', '==', deliveryId).limit(60).get(),
    adminDb.collection('deliveryEvidence').where('deliveryId', '==', deliveryId).limit(30).get(),
    adminDb.collection('riderLocations').doc(deliveryId).get(),
  ]);

  const history = histSnap.docs
    .map((h) => ({ id: h.id, ...h.data() }))
    .sort((a: Record<string, unknown>, b: Record<string, unknown>) => Number(a.at || 0) - Number(b.at || 0));
  const evidence = evSnap.docs
    .map((e) => ({ id: e.id, ...e.data() }))
    .sort((a: Record<string, unknown>, b: Record<string, unknown>) =>
      String(b.capturedAt || '').localeCompare(String(a.capturedAt || ''))
    );

  // Only expose consented GPS location while actively handling delivery (or last recorded timestamp if authorized)
  const location = locSnap.exists && locSnap.data()?.consented === true ? locSnap.data() : null;

  return {
    delivery: { id: delSnap.id, ...d },
    history,
    evidence,
    location,
  };
}

// ---------- ASSIGNMENT (ATOMIC TRANSACTIONS) ----------

export async function requestDeliveryForOrder(caller: VerifiedCaller, orderId: string) {
  await ensureReady();
  if (!VALID_ID_RE.test(orderId)) throw new HttpError(400, 'Invalid order ID.');

  return await adminDb.runTransaction(async (tx) => {
    const orderSnap = await tx.get(adminDb.collection('orders').doc(orderId));
    if (!orderSnap.exists) throw new HttpError(404, 'Order not found.');
    const o = orderSnap.data()!;
    if (o.sellerId !== caller.uid && !caller.isAdmin) {
      throw new HttpError(403, 'Only the seller or an administrator can request rider assignment for this order.');
    }
    if (o.deliveryMethod !== 'delivery' && o.fulfillmentType !== 'delivery') {
      throw new HttpError(409, 'Pickup orders are not eligible for rider delivery assignment.');
    }
    if (['cancelled', 'completed'].includes(String(o.status))) {
      throw new HttpError(409, 'Cannot request delivery for a completed or cancelled order.');
    }

    const delId = `del_${orderId}`;
    const delRef = adminDb.collection('deliveries').doc(delId);
    const delSnap = await tx.get(delRef);
    const now = FieldValue.serverTimestamp();
    if (delSnap.exists) {
      return { deliveryId: delId, status: delSnap.data()!.status, deduplicated: true };
    }

    const pickupMuni = String(o.pickupMunicipality || 'Boac');
    const destMuni = String(o.deliveryMunicipality || 'Boac');
    tx.set(delRef, {
      deliveryRefCode: `DLV-${orderId.slice(-6).toUpperCase()}`,
      orderId,
      orderCode: o.orderCode,
      buyerId: o.buyerId,
      buyerName: o.buyerName || '',
      buyerPhone: o.buyerPhone || o.deliveryDetails?.contactPhone || '',
      sellerId: o.sellerId,
      sellerName: o.sellerName || '',
      pickupMunicipality: pickupMuni,
      destinationMunicipality: destMuni,
      pickupLocation: `${pickupMuni}, Marinduque`,
      destination: `${o.deliveryBarangay || ''}, ${destMuni} (${o.deliveryAddress || ''})`.slice(0, 240),
      fee: Number(o.deliveryFee || 0),
      status: 'awaiting_assignment',
      gpsConsent: false,
      createdAt: now,
      updatedAt: now,
    });
    tx.set(adminDb.collection('deliveryStatusHistory').doc(makeId('dsh')), {
      deliveryId: delId,
      orderId,
      fromStatus: '',
      toStatus: 'awaiting_assignment',
      actorUid: caller.uid,
      actorRole: caller.isAdmin ? 'admin' : 'seller',
      note: 'Delivery assignment requested.',
      at: Timestamp.now().toMillis(),
      createdAt: now,
    });
    return { deliveryId: delId, status: 'awaiting_assignment', deduplicated: false };
  });
}

export async function assignRiderToDelivery(
  caller: VerifiedCaller,
  deliveryId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Only administrators can manually assign or reassign riders.');
  }
  const riderUid = cleanStr(body.riderId, 128);
  const note = cleanStr(body.note, 300);
  if (!VALID_ID_RE.test(deliveryId) || !VALID_ID_RE.test(riderUid)) {
    throw new HttpError(400, 'Valid delivery ID and rider ID are required.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const delRef = adminDb.collection('deliveries').doc(deliveryId);
    const profRef = adminDb.collection('riderProfiles').doc(riderUid);
    const [delSnap, profSnap] = await Promise.all([tx.get(delRef), tx.get(profRef)]);
    if (!delSnap.exists) throw new HttpError(404, 'Delivery not found.');
    if (!profSnap.exists || profSnap.data()?.verificationStatus !== 'approved') {
      throw new HttpError(409, 'Selected rider is not approved for assignments.');
    }
    if (profSnap.data()?.availabilityStatus === 'suspended') {
      throw new HttpError(409, 'Selected rider is currently suspended.');
    }

    const d = delSnap.data()!;
    const currentStatus = String(d.status);
    if (['delivered', 'cancelled', 'returned'].includes(currentStatus)) {
      throw new HttpError(409, `Cannot assign a rider to a "${currentStatus}" delivery.`);
    }

    const rider = profSnap.data()!;
    const prevRiderId = d.riderId ? String(d.riderId) : '';
    const prevAssignId = d.assignmentId ? String(d.assignmentId) : '';
    const assignId = makeId('asn');
    const now = FieldValue.serverTimestamp();

    const prevRiderRef = prevRiderId && prevRiderId !== riderUid
      ? adminDb.collection('riderProfiles').doc(prevRiderId)
      : null;
    const prevRiderSnap = prevRiderRef ? await tx.get(prevRiderRef) : null;

    if (prevAssignId) {
      tx.set(
        adminDb.collection('deliveryAssignments').doc(prevAssignId),
        { status: 'reassigned', updatedAt: now },
        { merge: true }
      );
    }

    tx.set(adminDb.collection('deliveryAssignments').doc(assignId), {
      deliveryId,
      orderId: d.orderId,
      orderCode: d.orderCode,
      riderId: riderUid,
      riderName: rider.fullName,
      assignedBy: caller.uid,
      method: 'admin_assign',
      status: 'active',
      reason: note || 'Assigned by administrator.',
      createdAt: now,
      updatedAt: now,
    });

    tx.update(delRef, {
      riderId: riderUid,
      riderName: rider.fullName,
      vehicleType: rider.vehicleType,
      assignmentId: assignId,
      assignedBy: caller.uid,
      status: 'assigned',
      updatedAt: now,
    });

    tx.update(profRef, {
      activeDeliveryCount: Math.max(0, Number(rider.activeDeliveryCount || 0)) + (prevRiderId === riderUid ? 0 : 1),
      updatedAt: now,
    });
    if (prevRiderRef && prevRiderSnap?.exists) {
      tx.update(prevRiderRef, {
        activeDeliveryCount: Math.max(0, Number(prevRiderSnap.data()?.activeDeliveryCount || 1) - 1),
        updatedAt: now,
      });
    }

    tx.set(adminDb.collection('deliveryStatusHistory').doc(makeId('dsh')), {
      deliveryId,
      orderId: d.orderId,
      fromStatus: currentStatus,
      toStatus: 'assigned',
      actorUid: caller.uid,
      actorRole: 'admin',
      note: note || `Assigned to rider ${rider.fullName} (${rider.vehicleType}).`,
      at: Timestamp.now().toMillis(),
      createdAt: now,
    });

    const ntfBase = `ntf_asn_${assignId}`;
    tx.set(adminDb.collection('notifications').doc(`${ntfBase}_r`), {
      recipientId: riderUid,
      title: `New delivery assigned: ${d.orderCode}`,
      message: `Pickup in ${d.pickupMunicipality || 'Marinduque'} → ${d.destinationMunicipality || 'Marinduque'}. Fee: ₱${Number(d.fee || 0).toFixed(2)}.`.slice(0, 500),
      kind: 'delivery',
      read: false,
      createdAt: now,
    });
    tx.set(adminDb.collection('notifications').doc(`${ntfBase}_b`), {
      recipientId: d.buyerId,
      title: `Rider assigned to ${d.orderCode}`,
      message: `${rider.fullName} (${rider.vehicleType}) has been assigned to deliver your order.`.slice(0, 500),
      kind: 'delivery',
      read: false,
      createdAt: now,
    });
    tx.set(adminDb.collection('notifications').doc(`${ntfBase}_s`), {
      recipientId: d.sellerId,
      title: `Rider assigned to ${d.orderCode}`,
      message: `${rider.fullName} (${rider.vehicleType}) will coordinate pickup for this order.`.slice(0, 500),
      kind: 'delivery',
      read: false,
      createdAt: now,
    });

    return { deliveryId, assignmentId: assignId, riderId: riderUid, status: 'assigned' };
  });
}

export async function acceptDeliveryOffer(caller: VerifiedCaller, deliveryId: string) {
  await ensureReady();
  if (!VALID_ID_RE.test(deliveryId)) throw new HttpError(400, 'Invalid delivery ID.');

  return await adminDb.runTransaction(async (tx) => {
    const delRef = adminDb.collection('deliveries').doc(deliveryId);
    const profRef = adminDb.collection('riderProfiles').doc(caller.uid);
    const [delSnap, profSnap] = await Promise.all([tx.get(delRef), tx.get(profRef)]);

    if (!profSnap.exists || profSnap.data()?.verificationStatus !== 'approved') {
      throw new HttpError(403, 'Only approved riders can accept delivery assignments.');
    }
    const rider = profSnap.data()!;
    if (rider.availabilityStatus === 'suspended') {
      throw new HttpError(403, 'Your rider account is suspended.');
    }
    if (!delSnap.exists) throw new HttpError(404, 'Delivery not found.');

    const d = delSnap.data()!;
    const currentStatus = String(d.status);

    // Prevent double acceptance or stealing another rider's assignment
    const canAcceptOffer = OFFER_STATUSES.has(currentStatus) && !d.riderId;
    const canAcceptAssigned = currentStatus === 'assigned' && d.riderId === caller.uid;
    if (!canAcceptOffer && !canAcceptAssigned) {
      throw new HttpError(409, 'This delivery is no longer available or is already assigned to another rider.');
    }

    const assignId = canAcceptAssigned && d.assignmentId ? String(d.assignmentId) : makeId('asn');
    const now = FieldValue.serverTimestamp();

    tx.set(
      adminDb.collection('deliveryAssignments').doc(assignId),
      {
        deliveryId,
        orderId: d.orderId,
        orderCode: d.orderCode,
        riderId: caller.uid,
        riderName: rider.fullName,
        assignedBy: canAcceptAssigned ? d.assignedBy || caller.uid : caller.uid,
        method: canAcceptAssigned ? 'admin_assign' : 'rider_offer_accept',
        status: 'accepted',
        updatedAt: now,
        ...(canAcceptAssigned ? {} : { createdAt: now }),
      },
      { merge: true }
    );

    tx.update(delRef, {
      riderId: caller.uid,
      riderName: rider.fullName,
      vehicleType: rider.vehicleType,
      assignmentId: assignId,
      status: 'rider_accepted',
      updatedAt: now,
    });

    if (canAcceptOffer) {
      tx.update(profRef, {
        activeDeliveryCount: Math.max(0, Number(rider.activeDeliveryCount || 0)) + 1,
        updatedAt: now,
      });
    }

    tx.set(adminDb.collection('deliveryStatusHistory').doc(makeId('dsh')), {
      deliveryId,
      orderId: d.orderId,
      fromStatus: currentStatus,
      toStatus: 'rider_accepted',
      actorUid: caller.uid,
      actorRole: 'rider',
      note: `Accepted by ${rider.fullName}.`,
      at: Timestamp.now().toMillis(),
      createdAt: now,
    });

    tx.set(adminDb.collection('notifications').doc(`ntf_acc_${assignId}_b`), {
      recipientId: d.buyerId,
      title: `Rider accepted ${d.orderCode}`,
      message: `${rider.fullName} accepted your delivery and will proceed to pickup soon.`.slice(0, 500),
      kind: 'delivery',
      read: false,
      createdAt: now,
    });
    tx.set(adminDb.collection('notifications').doc(`ntf_acc_${assignId}_s`), {
      recipientId: d.sellerId,
      title: `Rider accepted pickup: ${d.orderCode}`,
      message: `${rider.fullName} accepted this delivery assignment.`.slice(0, 500),
      kind: 'delivery',
      read: false,
      createdAt: now,
    });

    return { deliveryId, assignmentId: assignId, status: 'rider_accepted' };
  });
}

export async function rejectDeliveryOffer(
  caller: VerifiedCaller,
  deliveryId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  const reason = cleanStr(body.reason, 400);
  if (reason.length < 4) {
    throw new HttpError(400, 'Please provide a brief rejection reason.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const delRef = adminDb.collection('deliveries').doc(deliveryId);
    const profRef = adminDb.collection('riderProfiles').doc(caller.uid);
    const [delSnap, profSnap] = await Promise.all([tx.get(delRef), tx.get(profRef)]);
    if (!delSnap.exists) throw new HttpError(404, 'Delivery not found.');
    const d = delSnap.data()!;
    if (d.riderId !== caller.uid && !caller.isAdmin) {
      throw new HttpError(403, 'You can only reject deliveries currently assigned to you.');
    }
    const currentStatus = String(d.status);
    if (!['assigned', 'rider_accepted', 'going_to_pickup'].includes(currentStatus)) {
      throw new HttpError(409, `Cannot reject delivery while status is "${currentStatus}".`);
    }

    const now = FieldValue.serverTimestamp();
    if (d.assignmentId) {
      tx.set(
        adminDb.collection('deliveryAssignments').doc(String(d.assignmentId)),
        { status: 'rejected', reason, updatedAt: now },
        { merge: true }
      );
    }
    tx.update(delRef, {
      riderId: '',
      riderName: '',
      vehicleType: '',
      assignmentId: '',
      status: 'awaiting_assignment',
      updatedAt: now,
    });
    if (profSnap.exists) {
      tx.update(profRef, {
        activeDeliveryCount: Math.max(0, Number(profSnap.data()?.activeDeliveryCount || 1) - 1),
        updatedAt: now,
      });
    }
    tx.set(adminDb.collection('deliveryStatusHistory').doc(makeId('dsh')), {
      deliveryId,
      orderId: d.orderId,
      fromStatus: currentStatus,
      toStatus: 'awaiting_assignment',
      actorUid: caller.uid,
      actorRole: caller.isAdmin ? 'admin' : 'rider',
      note: `Rider declined assignment: ${reason}`,
      at: Timestamp.now().toMillis(),
      createdAt: now,
    });
    tx.set(adminDb.collection('notifications').doc(`ntf_rej_${deliveryId}_${Date.now()}`), {
      recipientId: d.sellerId,
      title: `Rider declined ${d.orderCode}`,
      message: `Delivery returned to awaiting assignment. Reason: ${reason}`.slice(0, 500),
      kind: 'delivery',
      read: false,
      createdAt: now,
    });
    return { deliveryId, status: 'awaiting_assignment' };
  });
}

// ---------- 12-STATUS DELIVERY LIFECYCLE ----------

const DELIVERY_TRANSITIONS: Record<string, { rider: string[]; buyer: string[]; seller: string[]; admin: string[] }> = {
  open: { rider: [], buyer: ['cancelled'], seller: ['cancelled'], admin: ['cancelled', 'assigned'] },
  awaiting_assignment: { rider: [], buyer: ['cancelled'], seller: ['cancelled'], admin: ['cancelled', 'assigned'] },
  assigned: { rider: ['rider_accepted'], buyer: ['cancelled'], seller: ['cancelled'], admin: ['cancelled', 'awaiting_assignment'] },
  accepted: { rider: ['going_to_pickup', 'arrived_at_pickup', 'picked_up'], buyer: [], seller: [], admin: ['cancelled', 'awaiting_assignment'] },
  rider_accepted: { rider: ['going_to_pickup'], buyer: [], seller: [], admin: ['cancelled', 'awaiting_assignment'] },
  going_to_pickup: { rider: ['arrived_at_pickup'], buyer: [], seller: [], admin: ['cancelled'] },
  arrived_at_pickup: { rider: ['picked_up'], buyer: [], seller: [], admin: ['cancelled'] },
  picked_up: { rider: ['in_transit'], buyer: [], seller: [], admin: ['failed_delivery', 'cancelled'] },
  in_transit: { rider: ['arrived_at_destination', 'failed_delivery'], buyer: [], seller: [], admin: ['arrived_at_destination', 'failed_delivery', 'cancelled'] },
  arrived_at_destination: { rider: ['delivered', 'failed_delivery'], buyer: ['delivered'], seller: [], admin: ['delivered', 'failed_delivery', 'returned'] },
  failed_delivery: { rider: ['returned'], buyer: [], seller: [], admin: ['in_transit', 'returned', 'cancelled'] },
  delivered: { rider: [], buyer: [], seller: [], admin: [] },
  cancelled: { rider: [], buyer: [], seller: [], admin: [] },
  returned: { rider: [], buyer: [], seller: [], admin: [] },
};

export async function transitionDeliveryStatus(
  caller: VerifiedCaller,
  deliveryId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!VALID_ID_RE.test(deliveryId)) throw new HttpError(400, 'Invalid delivery ID.');

  const nextStatus = cleanStr(body.status, 36);
  const note = cleanStr(body.note, 500);
  const recipientName = cleanStr(body.recipientName, 120);
  const photoDataUrl = cleanDataUrl(body.photoDataUrl);
  if (!DELIVERY_STATUS_LABEL[nextStatus]) {
    throw new HttpError(400, 'Unsupported delivery status.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const delRef = adminDb.collection('deliveries').doc(deliveryId);
    const delSnap = await tx.get(delRef);
    if (!delSnap.exists) throw new HttpError(404, 'Delivery not found.');
    const d = delSnap.data()!;

    const isRider = d.riderId === caller.uid;
    const isBuyer = d.buyerId === caller.uid;
    const isSeller = d.sellerId === caller.uid;
    const isAdmin = caller.isAdmin;

    if (!isRider && !isBuyer && !isSeller && !isAdmin) {
      throw new HttpError(403, 'You are not authorized to update this delivery.');
    }

    const currentStatus = String(d.status);
    const rule = DELIVERY_TRANSITIONS[currentStatus];
    const allowed = new Set<string>([
      ...(isRider ? rule?.rider || [] : []),
      ...(isBuyer ? rule?.buyer || [] : []),
      ...(isSeller ? rule?.seller || [] : []),
      ...(isAdmin ? rule?.admin || [] : []),
    ]);

    if (!allowed.has(nextStatus)) {
      throw new HttpError(
        409,
        `Cannot transition delivery from "${DELIVERY_STATUS_LABEL[currentStatus] || currentStatus}" to "${DELIVERY_STATUS_LABEL[nextStatus]}".`
      );
    }

    if ((nextStatus === 'failed_delivery' || nextStatus === 'cancelled' || nextStatus === 'returned') && note.length < 4) {
      throw new HttpError(400, 'Please provide a brief reason for this status update.');
    }

    // Verify rider is still approved before rider updates
    const riderProfRef = d.riderId ? adminDb.collection('riderProfiles').doc(String(d.riderId)) : null;
    const orderRef = adminDb.collection('orders').doc(String(d.orderId));
    const earnRef = nextStatus === 'delivered' && d.riderId ? adminDb.collection('riderEarnings').doc(`earn_${deliveryId}`) : null;
    const locRef = adminDb.collection('riderLocations').doc(deliveryId);

    const [riderProfSnap, orderSnap, earnSnap] = await Promise.all([
      riderProfRef ? tx.get(riderProfRef) : Promise.resolve(null),
      tx.get(orderRef),
      earnRef ? tx.get(earnRef) : Promise.resolve(null),
    ]);

    if (isRider && !isAdmin && (!riderProfSnap?.exists || riderProfSnap.data()?.verificationStatus !== 'approved')) {
      throw new HttpError(403, 'Your rider account must remain approved to update deliveries.');
    }

    const now = FieldValue.serverTimestamp();
    const nowIso = new Date().toISOString();
    const actorRole = isAdmin ? 'admin' : isRider ? 'rider' : isBuyer ? 'buyer' : 'seller';

    const updates: Record<string, unknown> = {
      status: nextStatus,
      updatedAt: now,
    };
    if (nextStatus === 'picked_up') updates.pickupConfirmedAt = nowIso;
    if (nextStatus === 'delivered') {
      updates.deliveredAt = nowIso;
      if (recipientName) updates.recipientName = recipientName;
      if (note) updates.proofNote = note;
    }
    if (nextStatus === 'failed_delivery') updates.failedReason = note;
    if (nextStatus === 'returned') updates.returnNote = note;

    tx.update(delRef, updates);

    // Optional evidence record saved atomically when provided
    if (photoDataUrl || (nextStatus === 'picked_up' && note) || (nextStatus === 'delivered' && (note || recipientName)) || nextStatus === 'failed_delivery' || nextStatus === 'returned') {
      const evKind =
        nextStatus === 'picked_up'
          ? 'pickup'
          : nextStatus === 'delivered'
          ? 'delivery'
          : nextStatus === 'failed_delivery'
          ? 'failed'
          : 'return';
      tx.set(adminDb.collection('deliveryEvidence').doc(makeId('dev')), {
        deliveryId,
        orderId: d.orderId,
        buyerId: d.buyerId,
        sellerId: d.sellerId,
        riderId: d.riderId || '',
        kind: evKind,
        photoDataUrl: photoDataUrl || '',
        recipientName,
        note,
        actorUid: caller.uid,
        actorRole,
        capturedAt: nowIso,
        createdAt: now,
      });
    }

    // Status history entry
    const histId = makeId('dsh');
    tx.set(adminDb.collection('deliveryStatusHistory').doc(histId), {
      deliveryId,
      orderId: d.orderId,
      fromStatus: currentStatus,
      toStatus: nextStatus,
      actorUid: caller.uid,
      actorRole,
      note: note || `Updated to ${DELIVERY_STATUS_LABEL[nextStatus]}.`,
      at: Timestamp.now().toMillis(),
      createdAt: now,
    });

    // Terminal state updates: assignment, rider active/completed counts, deactivate location, idempotent earnings
    if (['delivered', 'cancelled', 'returned'].includes(nextStatus)) {
      if (d.assignmentId) {
        tx.set(
          adminDb.collection('deliveryAssignments').doc(String(d.assignmentId)),
          { status: nextStatus === 'delivered' ? 'completed' : 'cancelled', updatedAt: now },
          { merge: true }
        );
      }
      if (riderProfRef && riderProfSnap?.exists) {
        tx.update(riderProfRef, {
          activeDeliveryCount: Math.max(0, Number(riderProfSnap.data()?.activeDeliveryCount || 1) - 1),
          completedDeliveryCount: Number(riderProfSnap.data()?.completedDeliveryCount || 0) + (nextStatus === 'delivered' ? 1 : 0),
          updatedAt: now,
        });
      }
      // Stop live location sharing cleanly when delivery ends
      tx.set(locRef, { active: false, updatedAtIso: nowIso, updatedAt: now }, { merge: true });
    }

    // Idempotent server-only Rider Earnings creation upon delivery completion
    if (nextStatus === 'delivered' && earnRef && earnSnap && !earnSnap.exists) {
      const fee = roundMoney(Math.max(0, Number(d.fee || 0)));
      tx.set(earnRef, {
        deliveryId,
        orderId: d.orderId,
        orderCode: d.orderCode,
        riderId: String(d.riderId),
        grossAmount: fee,
        adjustmentAmount: 0,
        netAmount: fee,
        status: 'pending',
        earnedAt: nowIso,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Sync parent order status cleanly when applicable
    if (orderSnap.exists && ['picked_up', 'in_transit'].includes(nextStatus) && orderSnap.data()?.status === 'preparing') {
      const hist = Array.isArray(orderSnap.data()?.statusHistory) ? orderSnap.data()!.statusHistory : [];
      tx.update(orderRef, {
        status: 'out_for_delivery',
        statusHistory: [
          ...hist,
          {
            status: 'out_for_delivery',
            actorUid: caller.uid,
            actorRole,
            note: `Delivery ${DELIVERY_STATUS_LABEL[nextStatus]}.`,
            at: Timestamp.now().toMillis(),
          },
        ],
        updatedAt: now,
      });
    }

    // Deterministic notifications to participants
    const recipients = new Set<string>([String(d.buyerId), String(d.sellerId), ...(d.riderId ? [String(d.riderId)] : [])]);
    recipients.delete(caller.uid);
    for (const rid of recipients) {
      tx.set(adminDb.collection('notifications').doc(`ntf_dlv_${deliveryId}_${nextStatus}_${histId}_${rid}`.slice(0, 120)), {
        recipientId: rid,
        title: `Delivery ${d.orderCode}: ${DELIVERY_STATUS_LABEL[nextStatus]}`,
        message: (note || `Your delivery status is now ${DELIVERY_STATUS_LABEL[nextStatus]}.`).slice(0, 500),
        kind: 'delivery',
        read: false,
        createdAt: now,
      });
    }

    return { deliveryId, status: nextStatus };
  });
}

// ---------- DISPUTE ESCALATION ----------

export async function fileDeliveryDispute(
  caller: VerifiedCaller,
  deliveryId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  const reason = cleanStr(body.reason, 600);
  if (reason.length < 6) {
    throw new HttpError(400, 'Please describe the delivery issue clearly (at least 6 characters).');
  }
  const delRef = adminDb.collection('deliveries').doc(deliveryId);
  const delSnap = await delRef.get();
  if (!delSnap.exists) throw new HttpError(404, 'Delivery not found.');
  const d = delSnap.data()!;
  if (!caller.isAdmin && d.buyerId !== caller.uid && d.sellerId !== caller.uid) {
    throw new HttpError(403, 'Only the buyer, seller, or admin can report a delivery dispute.');
  }
  const now = FieldValue.serverTimestamp();
  await delRef.update({ disputeReason: reason, updatedAt: now });
  await adminDb.collection('deliveryStatusHistory').doc(makeId('dsh')).set({
    deliveryId,
    orderId: d.orderId,
    fromStatus: d.status,
    toStatus: d.status,
    actorUid: caller.uid,
    actorRole: caller.isAdmin ? 'admin' : d.buyerId === caller.uid ? 'buyer' : 'seller',
    note: `Dispute escalated: ${reason}`,
    at: Timestamp.now().toMillis(),
    createdAt: now,
  });
  const adminsSnap = await adminDb.collection('admins').limit(10).get();
  for (const a of adminsSnap.docs) {
    await adminDb.collection('notifications').doc(`ntf_ddsp_${deliveryId}_${Date.now()}_${a.id}`.slice(0, 120)).set({
      recipientId: a.id,
      title: `Delivery dispute: ${d.orderCode}`,
      message: reason.slice(0, 500),
      kind: 'system',
      read: false,
      createdAt: now,
    });
  }
  return { deliveryId, disputed: true };
}

// ---------- CONSENTED GEOLOCATION ----------

export async function updateRiderLocation(
  caller: VerifiedCaller,
  deliveryId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  const consent = Boolean(body.consent);
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const accuracy = body.accuracyMeters != null ? Number(body.accuracyMeters) : undefined;

  if (!consent) {
    throw new HttpError(400, 'Explicit rider location consent is required.');
  }
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new HttpError(400, 'Valid GPS coordinates are required.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const [delSnap, profSnap] = await Promise.all([
      tx.get(adminDb.collection('deliveries').doc(deliveryId)),
      tx.get(adminDb.collection('riderProfiles').doc(caller.uid)),
    ]);
    if (!delSnap.exists) throw new HttpError(404, 'Delivery not found.');
    const d = delSnap.data()!;
    if (d.riderId !== caller.uid) {
      throw new HttpError(403, 'Only the assigned rider can update location for this delivery.');
    }
    if (!ACTIVE_DELIVERY_STATUSES.has(String(d.status))) {
      throw new HttpError(409, 'Location sharing is allowed only during an active assigned delivery.');
    }
    if (!profSnap.exists || profSnap.data()?.availabilityStatus === 'offline' || profSnap.data()?.availabilityStatus === 'suspended') {
      throw new HttpError(409, 'Offline or suspended riders cannot share location.');
    }

    const nowIso = new Date().toISOString();
    const now = FieldValue.serverTimestamp();
    tx.set(adminDb.collection('riderLocations').doc(deliveryId), {
      deliveryId,
      riderId: caller.uid,
      buyerId: d.buyerId,
      sellerId: d.sellerId,
      lat,
      lng,
      ...(accuracy && Number.isFinite(accuracy) ? { accuracyMeters: accuracy } : {}),
      consented: true,
      active: true,
      updatedAtIso: nowIso,
      updatedAt: now,
    });
    tx.update(adminDb.collection('deliveries').doc(deliveryId), {
      gpsConsent: true,
      lastLat: lat,
      lastLng: lng,
      lastGpsAt: nowIso,
      updatedAt: now,
    });
    return { deliveryId, updatedAtIso: nowIso };
  });
}

// ---------- RIDER EARNINGS & ADMIN PAYOUTS ----------

export async function getMyRiderEarnings(caller: VerifiedCaller) {
  await ensureReady();
  const [earnSnap, paySnap] = await Promise.all([
    adminDb.collection('riderEarnings').where('riderId', '==', caller.uid).limit(200).get(),
    adminDb.collection('riderPayouts').where('riderId', '==', caller.uid).limit(100).get(),
  ]);
  const earnings = earnSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const payouts = paySnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  let gross = 0;
  let adjustments = 0;
  let pendingPayouts = 0;
  let confirmedPayouts = 0;
  for (const e of earnings as Array<Record<string, unknown>>) {
    gross += Number(e.grossAmount || 0);
    adjustments += Number(e.adjustmentAmount || 0);
    if (e.status === 'pending') pendingPayouts += Number(e.netAmount || 0);
    if (e.status === 'paid') confirmedPayouts += Number(e.netAmount || 0);
  }
  return {
    earnings,
    payouts,
    summary: {
      completedDeliveries: earnings.length,
      grossEarnings: roundMoney(gross),
      adjustments: roundMoney(adjustments),
      pendingPayouts: roundMoney(pendingPayouts),
      confirmedPayouts: roundMoney(confirmedPayouts),
    },
  };
}

export async function confirmRiderPayout(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Only administrators can confirm rider payouts.');
  }
  const riderUid = cleanStr(body.riderId, 128);
  const reference = cleanStr(body.reference, 120);
  const note = cleanStr(body.note, 400);
  const earningIds = Array.isArray(body.earningIds)
    ? Array.from(new Set(body.earningIds.map((x) => cleanStr(x, 128)).filter((x) => VALID_ID_RE.test(x))))
    : [];

  if (!VALID_ID_RE.test(riderUid) || earningIds.length === 0 || reference.length < 3) {
    throw new HttpError(400, 'Rider ID, at least one pending earning ID, and payout reference are required.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const profRef = adminDb.collection('riderProfiles').doc(riderUid);
    const earnRefs = earningIds.map((id) => adminDb.collection('riderEarnings').doc(id));
    const [profSnap, ...earnSnaps] = await Promise.all([tx.get(profRef), ...earnRefs.map((r) => tx.get(r))]);

    const riderName = profSnap.exists ? String(profSnap.data()?.fullName || 'Rider') : 'Rider';
    let totalAmount = 0;

    for (const s of earnSnaps) {
      if (!s.exists) throw new HttpError(404, `Earning record ${s.id} not found.`);
      const e = s.data()!;
      if (e.riderId !== riderUid) throw new HttpError(409, 'Earning record does not belong to this rider.');
      if (e.status === 'paid' || e.payoutId) {
        throw new HttpError(409, `Earning ${s.id} has already been paid out (duplicate prevented).`);
      }
      totalAmount += Number(e.netAmount || 0);
    }

    const payoutId = `payt_${crypto.createHash('sha256').update(earningIds.slice().sort().join(',')).digest('hex').slice(0, 12)}`;
    const payoutRef = adminDb.collection('riderPayouts').doc(payoutId);
    const existingPayout = await tx.get(payoutRef);
    if (existingPayout.exists) {
      throw new HttpError(409, 'A payout confirmation already exists for these earnings.');
    }

    const now = FieldValue.serverTimestamp();
    const paidAt = new Date().toISOString();
    totalAmount = roundMoney(totalAmount);

    tx.set(payoutRef, {
      riderId: riderUid,
      riderName,
      earningIds,
      amount: totalAmount,
      reference,
      note,
      confirmedBy: caller.uid,
      status: 'confirmed',
      paidAt,
      createdAt: now,
    });

    for (const ref of earnRefs) {
      tx.update(ref, { status: 'paid', payoutId, updatedAt: now });
    }

    tx.set(adminDb.collection('notifications').doc(`ntf_payt_${payoutId}`), {
      recipientId: riderUid,
      title: `Payout confirmed: ₱${totalAmount.toFixed(2)}`,
      message: `Reference ${reference}. ${earningIds.length} delivery earning(s) marked paid by admin.`.slice(0, 500),
      kind: 'delivery',
      read: false,
      createdAt: now,
    });

    return { payoutId, amount: totalAmount, earningCount: earningIds.length };
  });
}

// ---------- ADMIN LOGISTICS OVERVIEW ----------

export async function getAdminLogisticsOverview(caller: VerifiedCaller) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Administrator access required.');
  }

  const [appsSnap, ridersSnap, delsSnap, earnsSnap, paysSnap, feeConfig] = await Promise.all([
    adminDb.collection('riderApplications').limit(150).get(),
    adminDb.collection('riderProfiles').limit(150).get(),
    adminDb.collection('deliveries').limit(300).get(),
    adminDb.collection('riderEarnings').limit(300).get(),
    adminDb.collection('riderPayouts').limit(150).get(),
    getDeliveryFeeConfig(),
  ]);

  const deliveries = delsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const volumeByMunicipality: Record<string, number> = {};
  for (const m of MARINDUQUE_MUNICIPALITIES) volumeByMunicipality[m] = 0;

  let completed = 0;
  let failed = 0;
  let cancelled = 0;
  let active = 0;
  let awaiting = 0;
  let durationSumMin = 0;
  let durationCount = 0;

  for (const d of deliveries as Array<Record<string, unknown>>) {
    const st = String(d.status || '');
    if (st === 'delivered') {
      completed++;
      if (d.pickupConfirmedAt && d.deliveredAt) {
        const ms = Date.parse(String(d.deliveredAt)) - Date.parse(String(d.pickupConfirmedAt));
        if (Number.isFinite(ms) && ms > 0) {
          durationSumMin += ms / 60000;
          durationCount++;
        }
      }
    } else if (st === 'failed_delivery') failed++;
    else if (st === 'cancelled' || st === 'returned') cancelled++;
    else if (OFFER_STATUSES.has(st)) awaiting++;
    else active++;

    const dm = String(d.destinationMunicipality || '');
    if (dm && volumeByMunicipality[dm] !== undefined) volumeByMunicipality[dm]++;
  }

  return {
    applications: appsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    riders: ridersSnap.docs.map((d) => d.data()),
    deliveries,
    earnings: earnsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    payouts: paysSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    feeConfig,
    analytics: {
      totalDeliveries: deliveries.length,
      awaitingAssignment: awaiting,
      activeDeliveries: active,
      completedDeliveries: completed,
      failedDeliveries: failed,
      cancelledOrReturned: cancelled,
      averageDurationMinutes: durationCount > 0 ? Math.round(durationSumMin / durationCount) : null,
      volumeByMunicipality,
    },
  };
}
