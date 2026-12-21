import crypto from 'crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminDb, checkServerFirestoreReady, type VerifiedCaller } from './firebaseAdmin';

export class HttpError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{3,128}$/;
const VALID_IDEMPOTENCY_RE = /^[a-zA-Z0-9_-]{8,80}$/;

const ALLOWED_DELIVERY_METHODS = new Set(['delivery', 'farm_pickup', 'seller_pickup']);
const ALLOWED_PAYMENT_METHODS = new Set(['cod', 'agreed_offline']);
const ALLOWED_MUNICIPALITIES = new Set([
  'Boac',
  'Buenavista',
  'Gasan',
  'Mogpog',
  'Santa Cruz',
  'Torrijos',
]);

const DEFAULT_SETTINGS = {
  commissionRatePct: 5,
  baseDeliveryFee: 50,
  crossMunicipalityFee: 120,
};

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function cleanStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

async function ensureReady() {
  const probe = await checkServerFirestoreReady();
  if (!probe.ready) {
    throw new HttpError(
      503,
      probe.reason || 'Server-side order transactions are not configured in this environment.',
      'SERVER_FIRESTORE_UNAVAILABLE'
    );
  }
}

export async function executeCheckout(caller: VerifiedCaller, body: Record<string, unknown>) {
  await ensureReady();

  if (!caller.emailVerified) {
    throw new HttpError(403, 'Please verify your email address before placing an order.');
  }

  const idempotencyKey = cleanStr(body.idempotencyKey, 80);
  if (!VALID_IDEMPOTENCY_RE.test(idempotencyKey)) {
    throw new HttpError(400, 'Missing or invalid checkout idempotency key.');
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0 || rawItems.length > 40) {
    throw new HttpError(400, 'Cart must contain between 1 and 40 products.');
  }

  // Normalize & merge duplicate productIds from request
  const qtyByProduct = new Map<string, number>();
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') {
      throw new HttpError(400, 'Invalid cart item payload.');
    }
    const r = raw as Record<string, unknown>;
    const productId = cleanStr(r.productId, 128);
    const quantity = Number(r.quantity);
    if (!VALID_ID_RE.test(productId)) {
      throw new HttpError(400, 'Invalid product identifier in cart.');
    }
    if (!Number.isFinite(quantity) || !Number.isInteger(quantity) || quantity < 1 || quantity > 100000) {
      throw new HttpError(400, 'Quantities must be positive whole numbers.');
    }
    qtyByProduct.set(productId, (qtyByProduct.get(productId) || 0) + quantity);
  }

  const deliveryMethod = cleanStr(body.deliveryMethod, 32);
  if (!ALLOWED_DELIVERY_METHODS.has(deliveryMethod)) {
    throw new HttpError(400, 'Please choose a valid delivery method.');
  }

  const paymentMethod = cleanStr(body.paymentMethod, 32);
  if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
    throw new HttpError(400, 'Please choose Cash on Delivery or Agreed Offline Payment.');
  }

  const rawDelivery = (body.deliveryDetails && typeof body.deliveryDetails === 'object'
    ? body.deliveryDetails
    : {}) as Record<string, unknown>;

  const buyerName = cleanStr(rawDelivery.buyerName, 120) || caller.name;
  const contactPhone = cleanStr(rawDelivery.contactPhone, 40);
  const municipality = cleanStr(rawDelivery.municipality, 100) || 'Boac';
  const barangay = cleanStr(rawDelivery.barangay, 100);
  const addressLine = cleanStr(rawDelivery.addressLine, 300);
  const instructions = cleanStr(rawDelivery.instructions, 600);

  if (deliveryMethod === 'delivery') {
    if (!contactPhone || contactPhone.length < 7) {
      throw new HttpError(400, 'Please provide a valid contact mobile number for delivery.');
    }
    if (!ALLOWED_MUNICIPALITIES.has(municipality)) {
      throw new HttpError(400, 'Please select a valid Marinduque municipality.');
    }
    if (!barangay || !addressLine) {
      throw new HttpError(400, 'Please provide your barangay and complete delivery address.');
    }
  }

  const idemDocId = `${caller.uid}_${idempotencyKey}`;
  const idemRef = adminDb.collection('idempotencyKeys').doc(idemDocId);
  const productEntries = Array.from(qtyByProduct.entries());

  return await adminDb.runTransaction(async (tx) => {
    // 1. Idempotency check (prevents duplicate orders, double stock deductions, duplicate notifications)
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      const saved = idemSnap.data()?.response;
      return {
        ...saved,
        deduplicated: true,
      };
    }

    // 2. Read platform settings, delivery fee rules, optional monetization config & all products atomically
    const [settingsSnap, feeRuleSnap, monetizationSnap] = await Promise.all([
      tx.get(adminDb.collection('settings').doc('platform')),
      tx.get(adminDb.collection('deliveryFeeRules').doc('marinduque')),
      tx.get(adminDb.collection('monetizationConfig').doc('default')),
    ]);
    const sData = settingsSnap.exists ? settingsSnap.data() : {};
    const fRule = feeRuleSnap.exists ? feeRuleSnap.data()! : null;
    const mCfg = monetizationSnap.exists ? monetizationSnap.data()! : null;
    const commissionRatePct = Number.isFinite(Number(sData?.commissionRatePct))
      ? Math.max(0, Math.min(25, Number(sData?.commissionRatePct)))
      : DEFAULT_SETTINGS.commissionRatePct;
    const baseDeliveryFee = Number.isFinite(Number(fRule?.sameMunicipalityBaseFee ?? sData?.baseDeliveryFee))
      ? Math.max(0, Number(fRule?.sameMunicipalityBaseFee ?? sData?.baseDeliveryFee))
      : DEFAULT_SETTINGS.baseDeliveryFee;
    const crossMunicipalityFee = Number.isFinite(Number(fRule?.crossMunicipalityBaseFee ?? sData?.crossMunicipalityFee))
      ? Math.max(0, Number(fRule?.crossMunicipalityBaseFee ?? sData?.crossMunicipalityFee))
      : DEFAULT_SETTINGS.crossMunicipalityFee;
    const logFeeEnabled = Boolean(mCfg?.logisticsPlatformFeeEnabled);
    const logFeeFlat = logFeeEnabled ? Math.max(0, Number(mCfg?.logisticsPlatformFeeFlat || 0)) : 0;
    const logFeePct = logFeeEnabled ? Math.max(0, Math.min(30, Number(mCfg?.logisticsPlatformFeePct || 0))) : 0;

    const prodRefs = productEntries.map(([pid]) => adminDb.collection('products').doc(pid));
    const prodSnaps = await Promise.all(prodRefs.map((ref) => tx.get(ref)));

    interface ValidatedLine {
      productId: string;
      sellerId: string;
      sellerName: string;
      farmName: string;
      title: string;
      unit: string;
      price: number;
      quantity: number;
      lineSubtotal: number;
      municipality: string;
      category: string;
      imageId: string;
      prevQty: number;
      nextQty: number;
    }

    const linesBySeller = new Map<string, ValidatedLine[]>();
    const prodUpdates: { ref: FirebaseFirestore.DocumentReference; remaining: number }[] = [];

    for (let i = 0; i < productEntries.length; i++) {
      const [productId, reqQty] = productEntries[i];
      const snap = prodSnaps[i];
      if (!snap.exists) {
        throw new HttpError(409, `A product in your cart (${productId}) is no longer available.`, 'PRODUCT_NOT_FOUND');
      }
      const p = snap.data()!;
      if (p.status !== 'active') {
        throw new HttpError(409, `"${p.title}" is currently ${p.status} and cannot be ordered.`, 'PRODUCT_UNAVAILABLE');
      }
      if (p.sellerId === caller.uid) {
        throw new HttpError(400, `You cannot purchase your own listing ("${p.title}").`, 'SELF_PURCHASE_BLOCKED');
      }
      if (p.harvestStatus !== 'available_now') {
        throw new HttpError(
          409,
          `"${p.title}" is an upcoming harvest listing (${String(p.harvestStatus || 'unconfirmed').replace(/_/g, ' ')}) and not yet confirmed stock for checkout. Use Send Inquiry instead.`,
          'NOT_CONFIRMED_STOCK'
        );
      }
      const availableQty = Number(p.availableQty ?? 0);
      const minOrderQty = Math.max(1, Number(p.minOrderQty ?? 1));
      if (reqQty < minOrderQty) {
        throw new HttpError(
          409,
          `"${p.title}" requires a minimum order of ${minOrderQty} ${p.customUnit || p.unit}.`,
          'MIN_ORDER_NOT_MET'
        );
      }
      if (availableQty < reqQty) {
        throw new HttpError(
          409,
          `Only ${availableQty} ${p.customUnit || p.unit} left for "${p.title}". Please update your cart quantity.`,
          'INSUFFICIENT_STOCK'
        );
      }

      const unitPrice = Number(p.price ?? 0);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new HttpError(409, `"${p.title}" has an invalid price record.`);
      }

      const remaining = availableQty - reqQty;
      const line: ValidatedLine = {
        productId,
        sellerId: String(p.sellerId),
        sellerName: String(p.sellerName || p.farmName || 'Farmer').slice(0, 120),
        farmName: String(p.farmName || '').slice(0, 140),
        title: String(p.title).slice(0, 140),
        unit: String(p.unit === 'other' && p.customUnit ? p.customUnit : p.unit).slice(0, 40),
        price: unitPrice,
        quantity: reqQty,
        lineSubtotal: roundMoney(unitPrice * reqQty),
        municipality: String(p.municipality || 'Boac').slice(0, 100),
        category: String(p.category || 'other'),
        imageId: String(p.mainImageId || (Array.isArray(p.imageIds) && p.imageIds[0]) || ''),
        prevQty: availableQty,
        nextQty: remaining,
      };

      const arr = linesBySeller.get(line.sellerId) || [];
      arr.push(line);
      linesBySeller.set(line.sellerId, arr);
      prodUpdates.push({ ref: prodRefs[i], remaining });
    }

    // 3. Reserve inventory atomically
    const now = FieldValue.serverTimestamp();
    for (const u of prodUpdates) {
      tx.update(u.ref, {
        availableQty: u.remaining,
        ...(u.remaining === 0 ? { status: 'sold_out', availabilityStatus: 'unavailable' } : {}),
        updatedAt: now,
      });
    }

    // 4. Create parent checkout group + separate seller-specific orders
    const groupId = makeId('chk');
    const groupRefCode = `CHK-${groupId.slice(-6).toUpperCase()}`;
    const sellerOrderIds: string[] = [];
    const sellerOrdersSummary: Array<{
      orderId: string;
      orderCode: string;
      sellerId: string;
      sellerName: string;
      subtotal: number;
      deliveryFee: number;
      totalAmount: number;
      itemCount: number;
      paymentMethod: string;
      paymentStatus: string;
      orderStatus: string;
    }> = [];

    let groupSubtotal = 0;
    let groupDeliveryFee = 0;
    let groupGrandTotal = 0;

    const initialPaymentStatus = paymentMethod === 'cod' ? 'pending' : 'awaiting_payment';
    const legacyFulfillment = deliveryMethod === 'delivery' ? 'delivery' : 'pickup';

    for (const [sellerId, lines] of linesBySeller.entries()) {
      const orderId = makeId('ord');
      const orderCode = `AG-${orderId.slice(-6).toUpperCase()}`;
      sellerOrderIds.push(orderId);

      const subtotal = roundMoney(lines.reduce((s, l) => s + l.lineSubtotal, 0));
      const pickupMuni = lines[0].municipality || 'Boac';
      let deliveryFee = 0;
      if (deliveryMethod === 'delivery') {
        const destCov = fRule?.municipalityCoverage?.[municipality];
        const pickCov = fRule?.municipalityCoverage?.[pickupMuni];
        if (destCov && destCov.enabled === false) {
          throw new HttpError(409, `Delivery coverage to ${municipality} is currently paused.`);
        }
        if (pickCov && pickCov.enabled === false) {
          throw new HttpError(409, `Pickup coverage from ${pickupMuni} is currently paused.`);
        }
        const pairKey1 = `${pickupMuni}__${municipality}`;
        const pairKey2 = `${municipality}__${pickupMuni}`;
        if (fRule?.pairOverrides && Number.isFinite(Number(fRule.pairOverrides[pairKey1]))) {
          deliveryFee = roundMoney(Math.max(0, Number(fRule.pairOverrides[pairKey1])));
        } else if (fRule?.pairOverrides && Number.isFinite(Number(fRule.pairOverrides[pairKey2]))) {
          deliveryFee = roundMoney(Math.max(0, Number(fRule.pairOverrides[pairKey2])));
        } else if (destCov) {
          deliveryFee = roundMoney(
            pickupMuni === municipality
              ? Math.max(0, Number(destCov.baseFee ?? baseDeliveryFee))
              : Math.max(0, Number(destCov.crossFee ?? crossMunicipalityFee))
          );
        } else {
          deliveryFee = pickupMuni === municipality ? baseDeliveryFee : crossMunicipalityFee;
        }
      }
      const platformLogisticsFee =
        deliveryMethod === 'delivery' && logFeeEnabled
          ? roundMoney(logFeeFlat + (deliveryFee * logFeePct) / 100)
          : 0;
      const totalAmount = roundMoney(subtotal + deliveryFee + platformLogisticsFee);
      const commissionAmount = roundMoney((subtotal * commissionRatePct) / 100);
      const farmerProceeds = roundMoney(subtotal - commissionAmount);

      groupSubtotal = roundMoney(groupSubtotal + subtotal);
      groupDeliveryFee = roundMoney(groupDeliveryFee + deliveryFee);
      groupGrandTotal = roundMoney(groupGrandTotal + totalAmount);

      const primary = lines[0];
      const titleSummary =
        lines.length === 1
          ? primary.title
          : `${primary.title} + ${lines.length - 1} more item${lines.length - 1 > 1 ? 's' : ''}`;
      const totalUnits = lines.reduce((s, l) => s + l.quantity, 0);

      const paymentId = `pay_${orderId}`;

      tx.set(adminDb.collection('orders').doc(orderId), {
        orderCode,
        checkoutGroupId: groupId,
        checkoutRefCode: groupRefCode,
        buyerId: caller.uid,
        buyerName,
        buyerPhone: contactPhone,
        sellerId,
        sellerName: primary.sellerName,
        farmName: primary.farmName,
        productId: primary.productId,
        productTitle: titleSummary.slice(0, 140),
        quantity: totalUnits,
        unit: lines.length === 1 ? primary.unit : 'items',
        unitPrice: primary.price,
        items: lines.map((l) => ({
          productId: l.productId,
          title: l.title,
          unit: l.unit,
          unitPrice: l.price,
          quantity: l.quantity,
          lineSubtotal: l.lineSubtotal,
          category: l.category,
          imageId: l.imageId,
          municipality: l.municipality,
        })),
        subtotal,
        deliveryFee,
        platformLogisticsFee,
        totalAmount,
        commissionRate: commissionRatePct,
        commissionAmount,
        farmerProceeds,
        fulfillmentType: legacyFulfillment,
        deliveryMethod,
        paymentId,
        paymentMethod,
        paymentStatus: initialPaymentStatus,
        pickupMunicipality: pickupMuni,
        deliveryMunicipality: deliveryMethod === 'delivery' ? municipality : pickupMuni,
        deliveryBarangay: deliveryMethod === 'delivery' ? barangay : '',
        deliveryAddress: deliveryMethod === 'delivery' ? addressLine : '',
        deliveryDetails: {
          buyerName,
          contactPhone,
          municipality: deliveryMethod === 'delivery' ? municipality : pickupMuni,
          barangay: deliveryMethod === 'delivery' ? barangay : '',
          addressLine: deliveryMethod === 'delivery' ? addressLine : '',
          instructions,
        },
        notes: instructions,
        status: 'pending',
        statusHistory: [
          {
            status: 'pending',
            actorUid: caller.uid,
            actorRole: 'buyer',
            note: 'Order placed and inventory reserved.',
            at: Timestamp.now().toMillis(),
          },
        ],
        createdAt: now,
        updatedAt: now,
      });

      // Payment tracking record (server-authoritative)
      tx.set(adminDb.collection('paymentRecords').doc(paymentId), {
        orderId,
        orderCode,
        checkoutGroupId: groupId,
        buyerUid: caller.uid,
        sellerUid: sellerId,
        paymentMethod,
        amount: totalAmount,
        status: initialPaymentStatus,
        evidenceReference: '',
        evidenceNote: '',
        confirmedBy: '',
        history: [
          {
            status: initialPaymentStatus,
            actorUid: caller.uid,
            actorRole: 'buyer',
            note:
              paymentMethod === 'cod'
                ? 'Cash on delivery selected. Payment pending collection upon fulfillment.'
                : 'Agreed offline payment selected. Awaiting payment submission and confirmation.',
            at: Timestamp.now().toMillis(),
          },
        ],
        createdAt: now,
        updatedAt: now,
      });

      // Inventory events per item
      for (const l of lines) {
        const evId = `inv_${orderId}_${l.productId}`;
        tx.set(adminDb.collection('inventoryEvents').doc(evId), {
          productId: l.productId,
          sellerUid: sellerId,
          orderId,
          orderCode,
          eventType: 'reserve',
          quantityDelta: -l.quantity,
          previousQty: l.prevQty,
          newQty: l.nextQty,
          createdAt: now,
        });
      }

      // Open delivery request for local delivery (Phase 6 server-controlled lifecycle)
      if (deliveryMethod === 'delivery') {
        const delId = `del_${orderId}`;
        tx.set(adminDb.collection('deliveries').doc(delId), {
          deliveryRefCode: `DLV-${orderId.slice(-6).toUpperCase()}`,
          orderId,
          orderCode,
          buyerId: caller.uid,
          buyerName,
          buyerPhone: contactPhone,
          sellerId,
          sellerName: primary.sellerName,
          pickupMunicipality: pickupMuni,
          destinationMunicipality: municipality,
          pickupLocation: `${pickupMuni}, Marinduque`,
          destination: `${barangay}, ${municipality} (${addressLine})`.slice(0, 240),
          fee: deliveryFee,
          status: 'awaiting_assignment',
          gpsConsent: false,
          createdAt: now,
          updatedAt: now,
        });
        tx.set(adminDb.collection('deliveryStatusHistory').doc(`dsh_init_${orderId}`), {
          deliveryId: delId,
          orderId,
          fromStatus: '',
          toStatus: 'awaiting_assignment',
          actorUid: caller.uid,
          actorRole: 'buyer',
          note: 'Delivery request created automatically at checkout.',
          at: Timestamp.now().toMillis(),
          createdAt: now,
        });
      }

      // Deterministic seller notification (no duplicates on retry)
      tx.set(adminDb.collection('notifications').doc(`ntf_sel_${orderId}`), {
        recipientId: sellerId,
        title: `New order ${orderCode}`,
        message: `${buyerName} ordered ${lines.length} item(s) totaling ₱${totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}.`.slice(0, 500),
        kind: 'order',
        read: false,
        createdAt: now,
      });

      sellerOrdersSummary.push({
        orderId,
        orderCode,
        sellerId,
        sellerName: primary.sellerName,
        subtotal,
        deliveryFee,
        totalAmount,
        itemCount: lines.length,
        paymentMethod,
        paymentStatus: initialPaymentStatus,
        orderStatus: 'pending',
      });
    }

    // Parent checkout group record
    tx.set(adminDb.collection('checkoutGroups').doc(groupId), {
      groupId,
      groupRefCode,
      buyerUid: caller.uid,
      buyerName,
      sellerOrderIds,
      sellerCount: sellerOrderIds.length,
      subtotal: groupSubtotal,
      deliveryFee: groupDeliveryFee,
      totalAmount: groupGrandTotal,
      deliveryMethod,
      paymentMethod,
      overallStatus: 'pending',
      idempotencyKey,
      createdAt: now,
      updatedAt: now,
    });

    // Deterministic buyer notification
    tx.set(adminDb.collection('notifications').doc(`ntf_buy_${groupId}`), {
      recipientId: caller.uid,
      title: `Order confirmed (${groupRefCode})`,
      message: `Placed ${sellerOrderIds.length} seller order(s) totaling ₱${groupGrandTotal.toLocaleString('en-PH', { minimumFractionDigits: 2 })}.`.slice(0, 500),
      kind: 'order',
      read: false,
      createdAt: now,
    });

    const response = {
      checkoutGroupId: groupId,
      groupRefCode,
      subtotal: groupSubtotal,
      deliveryFee: groupDeliveryFee,
      totalAmount: groupGrandTotal,
      deliveryMethod,
      paymentMethod,
      orders: sellerOrdersSummary,
      deduplicated: false,
    };

    tx.set(idemRef, {
      uid: caller.uid,
      idempotencyKey,
      checkoutGroupId: groupId,
      response,
      createdAt: now,
    });

    return response;
  });
}

const NEXT_ALLOWED_STATUSES: Record<
  string,
  { buyer: string[]; seller: string[]; admin: string[] }
> = {
  pending: {
    buyer: ['cancelled'],
    seller: ['accepted', 'cancelled'],
    admin: ['cancelled', 'disputed'],
  },
  accepted: {
    buyer: ['cancelled'],
    seller: ['preparing', 'cancelled'],
    admin: ['cancelled', 'disputed'],
  },
  preparing: {
    buyer: ['disputed'],
    seller: ['ready_for_pickup', 'out_for_delivery', 'cancelled'],
    admin: ['cancelled', 'disputed'],
  },
  ready_for_pickup: {
    buyer: ['completed', 'disputed'],
    seller: ['completed'],
    admin: ['completed', 'cancelled', 'disputed'],
  },
  out_for_delivery: {
    buyer: ['completed', 'disputed'],
    seller: ['completed'],
    admin: ['completed', 'cancelled', 'disputed'],
  },
  disputed: {
    buyer: [],
    seller: [],
    admin: ['completed', 'cancelled'],
  },
  completed: { buyer: [], seller: [], admin: [] },
  cancelled: { buyer: [], seller: [], admin: [] },
};

const STATUS_DISPLAY: Record<string, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready_for_pickup: 'Ready for Pickup',
  out_for_delivery: 'Out for Delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
  disputed: 'Disputed',
};

export function deriveCheckoutGroupStatus(statuses: string[]): string {
  if (statuses.length === 0) return 'pending';
  if (statuses.some((s) => s === 'disputed')) return 'disputed';
  if (statuses.every((s) => s === 'cancelled')) return 'cancelled';
  if (statuses.every((s) => s === 'completed')) return 'completed';
  const allTerminal = statuses.every((s) => s === 'completed' || s === 'cancelled');
  if (allTerminal) return 'partially_completed';
  if (statuses.every((s) => s === 'pending')) return 'pending';
  return 'in_progress';
}

export async function transitionOrderStatus(
  caller: VerifiedCaller,
  orderId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!VALID_ID_RE.test(orderId)) {
    throw new HttpError(400, 'Invalid order ID.');
  }
  const nextStatus = cleanStr(body.status, 32);
  const reason = cleanStr(body.reason, 800);
  if (!STATUS_DISPLAY[nextStatus]) {
    throw new HttpError(400, 'Unsupported order status.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const orderRef = adminDb.collection('orders').doc(orderId);
    const snap = await tx.get(orderRef);
    if (!snap.exists) {
      throw new HttpError(404, 'Order not found.');
    }
    const order = snap.data()!;
    const isBuyer = order.buyerId === caller.uid;
    const isSeller = order.sellerId === caller.uid;
    const isAdmin = caller.isAdmin;

    if (!isBuyer && !isSeller && !isAdmin) {
      throw new HttpError(403, 'You are not authorized to modify this order.');
    }

    const currentStatus = String(order.status || 'pending');
    const rule = NEXT_ALLOWED_STATUSES[currentStatus];
    const allowed = new Set<string>([
      ...(isBuyer ? rule?.buyer || [] : []),
      ...(isSeller ? rule?.seller || [] : []),
      ...(isAdmin ? rule?.admin || [] : []),
    ]);

    if (!allowed.has(nextStatus)) {
      throw new HttpError(
        409,
        `Cannot transition order from "${STATUS_DISPLAY[currentStatus] || currentStatus}" to "${STATUS_DISPLAY[nextStatus]}".`
      );
    }

    if ((nextStatus === 'cancelled' || nextStatus === 'disputed') && reason.length < 4) {
      throw new HttpError(
        400,
        nextStatus === 'disputed'
          ? 'Please describe the issue before opening a dispute.'
          : 'Please provide a brief cancellation/rejection reason.'
      );
    }

    // Validate delivery method compatibility when dispatching
    const isPickup = order.deliveryMethod === 'farm_pickup' || order.deliveryMethod === 'seller_pickup' || order.fulfillmentType === 'pickup';
    if (isSeller && !isAdmin && nextStatus === 'out_for_delivery' && isPickup) {
      throw new HttpError(409, 'Pickup orders should be marked "Ready for Pickup".');
    }

    const actorRole = isAdmin ? 'admin' : isSeller ? 'seller' : 'buyer';
    const now = FieldValue.serverTimestamp();
    const existingHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    const nextHistory = [
      ...existingHistory,
      {
        status: nextStatus,
        actorUid: caller.uid,
        actorRole,
        note: reason || `Status updated to ${STATUS_DISPLAY[nextStatus]}.`,
        at: Timestamp.now().toMillis(),
      },
    ];

    const orderUpdates: Record<string, unknown> = {
      status: nextStatus,
      statusHistory: nextHistory,
      updatedAt: now,
    };
    if (nextStatus === 'cancelled') orderUpdates.cancelReason = reason.slice(0, 500);
    if (nextStatus === 'disputed') orderUpdates.disputeReason = reason.slice(0, 800);

    // Pre-read ALL documents required before any writes (Firestore transaction requirement)
    const itemsToRelease =
      nextStatus === 'cancelled'
        ? (Array.isArray(order.items) && order.items.length > 0
            ? order.items
            : [{ productId: order.productId, quantity: Number(order.quantity || 0) }]
          ).filter((it: { productId?: string; quantity?: number }) => String(it.productId || '') && Number(it.quantity || 0) > 0)
        : [];
    const releaseRefs = itemsToRelease.map((it: { productId: string }) =>
      adminDb.collection('products').doc(String(it.productId))
    );
    const commRef = nextStatus === 'completed' ? adminDb.collection('commissions').doc(`comm_${orderId}`) : null;
    const revCommRef = nextStatus === 'completed' ? adminDb.collection('revenueLedger').doc(`rev_comm_${orderId}`) : null;
    const revLogFeeRef = nextStatus === 'completed' ? adminDb.collection('revenueLedger').doc(`rev_logfee_${orderId}`) : null;
    const groupRef = order.checkoutGroupId
      ? adminDb.collection('checkoutGroups').doc(String(order.checkoutGroupId))
      : null;

    const [releaseSnaps, commSnap, revCommSnap, revLogFeeSnap, groupSnap, adminsSnap] = await Promise.all([
      Promise.all(releaseRefs.map((r) => tx.get(r))),
      commRef ? tx.get(commRef) : Promise.resolve(null),
      revCommRef ? tx.get(revCommRef) : Promise.resolve(null),
      revLogFeeRef ? tx.get(revLogFeeRef) : Promise.resolve(null),
      groupRef ? tx.get(groupRef) : Promise.resolve(null),
      nextStatus === 'disputed' ? tx.get(adminDb.collection('admins').limit(10)) : Promise.resolve(null),
    ]);

    // Read sibling seller orders in the same checkout group BEFORE any writes
    let derivedGroupStatus: string | null = null;
    if (groupRef && groupSnap && groupSnap.exists) {
      const siblingIds: string[] = Array.isArray(groupSnap.data()?.sellerOrderIds)
        ? groupSnap.data()!.sellerOrderIds.map((id: unknown) => String(id)).filter((id: string) => id && id !== orderId)
        : [];
      const siblingSnaps = await Promise.all(
        siblingIds.map((sid) => tx.get(adminDb.collection('orders').doc(sid)))
      );
      const allStatuses: string[] = [nextStatus];
      for (const sSnap of siblingSnaps) {
        if (sSnap.exists) {
          allStatuses.push(String(sSnap.data()?.status || 'pending'));
        }
      }
      derivedGroupStatus = deriveCheckoutGroupStatus(allStatuses);
    }

    // --- WRITES START HERE ---
    // Atomic inventory release on cancel
    if (nextStatus === 'cancelled') {
      for (let i = 0; i < itemsToRelease.length; i++) {
        const item = itemsToRelease[i];
        const prodSnap = releaseSnaps[i];
        const pid = String(item.productId);
        const qty = Number(item.quantity);
        if (prodSnap.exists) {
          const p = prodSnap.data()!;
          const prevQty = Number(p.availableQty ?? 0);
          const nextQty = prevQty + qty;
          tx.update(releaseRefs[i], {
            availableQty: nextQty,
            ...(p.status === 'sold_out' ? { status: 'active', availabilityStatus: 'confirmed' } : {}),
            updatedAt: now,
          });
          tx.set(adminDb.collection('inventoryEvents').doc(`inv_rel_${orderId}_${pid}`), {
            productId: pid,
            sellerUid: order.sellerId,
            orderId,
            orderCode: order.orderCode,
            eventType: 'release',
            quantityDelta: qty,
            previousQty: prevQty,
            newQty: nextQty,
            createdAt: now,
          });
        }
      }
    }

    // Idempotent commission ledger + immutable Phase 8 revenueLedger on completed
    if (nextStatus === 'completed' && commRef && commSnap) {
      const commRate = Number(order.commissionRate ?? DEFAULT_SETTINGS.commissionRatePct);
      const grossAmount = Number(order.subtotal ?? 0);
      const commissionAmount = roundMoney((grossAmount * commRate) / 100);
      const farmerProceeds = roundMoney(grossAmount - commissionAmount);
      const platLogFee = roundMoney(Math.max(0, Number(order.platformLogisticsFee ?? 0)));

      if (!commSnap.exists) {
        tx.set(commRef, {
          orderId,
          orderCode: order.orderCode,
          sellerId: order.sellerId,
          buyerId: order.buyerId,
          grossAmount,
          commissionRate: commRate,
          commissionAmount,
          farmerProceeds,
          status: 'recorded',
          createdAt: now,
          updatedAt: now,
        });
      }
      if (revCommRef && revCommSnap && !revCommSnap.exists && commissionAmount > 0) {
        tx.set(revCommRef, {
          id: revCommRef.id,
          sourceType: 'commission',
          entryType: 'revenue',
          amount: commissionAmount,
          currency: 'PHP',
          referenceId: orderId,
          orderCode: String(order.orderCode || ''),
          partyUid: String(order.sellerId || ''),
          municipality: String(order.pickupMunicipality || order.deliveryMunicipality || 'Boac'),
          paymentMethod: String(order.paymentMethod || 'cod'),
          note: `Order commission (${commRate}%) on completed order ${order.orderCode}.`,
          actorUid: caller.uid,
          createdAt: now,
        });
      }
      if (revLogFeeRef && revLogFeeSnap && !revLogFeeSnap.exists && platLogFee > 0) {
        tx.set(revLogFeeRef, {
          id: revLogFeeRef.id,
          sourceType: 'logistics_service_fee',
          entryType: 'revenue',
          amount: platLogFee,
          currency: 'PHP',
          referenceId: orderId,
          orderCode: String(order.orderCode || ''),
          partyUid: String(order.buyerId || ''),
          municipality: String(order.deliveryMunicipality || 'Boac'),
          paymentMethod: String(order.paymentMethod || 'cod'),
          note: `Optional platform logistics service fee on completed order ${order.orderCode}.`,
          actorUid: caller.uid,
          createdAt: now,
        });
      }
    }

    tx.update(orderRef, orderUpdates);

    // Sync parent checkout group overallStatus accurately across all sibling seller orders
    if (groupRef && groupSnap && groupSnap.exists && derivedGroupStatus) {
      tx.update(groupRef, {
        overallStatus: derivedGroupStatus,
        updatedAt: now,
      });
    }

    // Deterministic notifications
    const ntfSuffix = `${orderId}_${nextStatus}_${nextHistory.length}`;
    if (actorRole === 'admin') {
      const notifySet = new Set<string>([String(order.buyerId), String(order.sellerId)]);
      for (const recipientId of notifySet) {
        tx.set(adminDb.collection('notifications').doc(`ntf_st_${ntfSuffix}_${recipientId}`), {
          recipientId,
          title: `Order ${order.orderCode}: ${STATUS_DISPLAY[nextStatus]}`,
          message: (reason || `Order status updated to ${STATUS_DISPLAY[nextStatus]} by admin.`).slice(0, 500),
          kind: 'order',
          read: false,
          createdAt: now,
        });
      }
    } else {
      const targetUid = isSeller ? order.buyerId : order.sellerId;
      tx.set(adminDb.collection('notifications').doc(`ntf_st_${ntfSuffix}`), {
        recipientId: targetUid,
        title: `Order ${order.orderCode}: ${STATUS_DISPLAY[nextStatus]}`,
        message: (reason || `Order status updated to ${STATUS_DISPLAY[nextStatus]}.`).slice(0, 500),
        kind: 'order',
        read: false,
        createdAt: now,
      });
    }

    if (nextStatus === 'disputed' && adminsSnap) {
      for (const a of adminsSnap.docs) {
        tx.set(adminDb.collection('notifications').doc(`ntf_adm_${ntfSuffix}_${a.id}`), {
          recipientId: a.id,
          title: `Dispute opened: ${order.orderCode}`,
          message: reason.slice(0, 500),
          kind: 'system',
          read: false,
          createdAt: now,
        });
      }
    }

    return {
      orderId,
      status: nextStatus,
      orderCode: order.orderCode,
      ...(derivedGroupStatus ? { overallStatus: derivedGroupStatus } : {}),
    };
  });
}

export async function updateOrderPayment(
  caller: VerifiedCaller,
  orderId: string,
  body: Record<string, unknown>
) {
  await ensureReady();
  if (!VALID_ID_RE.test(orderId)) {
    throw new HttpError(400, 'Invalid order ID.');
  }

  const action = cleanStr(body.action, 40);
  const note = cleanStr(body.note, 500);
  const evidenceReference = cleanStr(body.evidenceReference, 200);
  const evidenceDataUrl = typeof body.evidenceDataUrl === 'string' ? body.evidenceDataUrl : '';
  const refundAmount = body.refundAmount != null ? Number(body.refundAmount) : undefined;

  if (evidenceDataUrl && (evidenceDataUrl.length > 350_000 || !/^data:image\/(jpeg|webp|png);base64,/.test(evidenceDataUrl))) {
    throw new HttpError(400, 'Payment evidence image must be a compressed JPEG, PNG, or WebP under 350 KB.');
  }

  return await adminDb.runTransaction(async (tx) => {
    const orderRef = adminDb.collection('orders').doc(orderId);
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) {
      throw new HttpError(404, 'Order not found.');
    }
    const order = orderSnap.data()!;
    const paymentId = String(order.paymentId || `pay_${orderId}`);
    const payRef = adminDb.collection('paymentRecords').doc(paymentId);
    const paySnap = await tx.get(payRef);

    const isBuyer = order.buyerId === caller.uid;
    const isSeller = order.sellerId === caller.uid;
    const isAdmin = caller.isAdmin;

    if (!isBuyer && !isSeller && !isAdmin) {
      throw new HttpError(403, 'You are not authorized to update payment records for this order.');
    }

    const currentStatus = String(order.paymentStatus || (order.paymentMethod === 'cod' ? 'pending' : 'awaiting_payment'));
    let nextStatus = currentStatus;
    let confirmedBy = paySnap.exists ? String(paySnap.data()?.confirmedBy || '') : '';
    let actorRole = isAdmin ? 'admin' : isSeller ? 'seller' : 'buyer';
    let evidenceId = paySnap.exists ? String(paySnap.data()?.evidenceId || '') : '';
    const now = FieldValue.serverTimestamp();

    if (action === 'submit_evidence') {
      if (!isBuyer) {
        throw new HttpError(403, 'Only the buyer can submit payment evidence.');
      }
      if (order.paymentMethod !== 'agreed_offline') {
        throw new HttpError(400, 'Payment evidence submission applies only to agreed offline payments.');
      }
      if (!['awaiting_payment', 'pending', 'failed'].includes(currentStatus)) {
        throw new HttpError(409, `Cannot submit evidence while payment status is "${currentStatus}".`);
      }
      if (!evidenceReference && !evidenceDataUrl) {
        throw new HttpError(400, 'Please enter a reference number or upload payment proof.');
      }
      nextStatus = 'payment_submitted';
      if (evidenceDataUrl) {
        evidenceId = makeId('pev');
        tx.set(adminDb.collection('paymentEvidence').doc(evidenceId), {
          orderId,
          paymentId,
          buyerUid: order.buyerId,
          sellerUid: order.sellerId,
          dataUrl: evidenceDataUrl,
          reference: evidenceReference,
          note,
          createdAt: now,
        });
      }
    } else if (action === 'confirm_paid') {
      if (isBuyer && !isAdmin) {
        throw new HttpError(403, 'Buyers cannot verify or mark their own payment as paid.');
      }
      if (!isSeller && !isAdmin) {
        throw new HttpError(403, 'Not authorized to confirm payment.');
      }
      if (isSeller && !isAdmin) {
        if (order.paymentMethod === 'agreed_offline' && currentStatus !== 'payment_submitted') {
          throw new HttpError(
            409,
            'Offline payment can only be confirmed after the buyer submits payment evidence.'
          );
        }
        if (
          order.paymentMethod === 'cod' &&
          !['ready_for_pickup', 'out_for_delivery', 'completed'].includes(String(order.status))
        ) {
          throw new HttpError(
            409,
            'Cash on Delivery payment can only be confirmed when the order is ready for pickup, out for delivery, or completed.'
          );
        }
      }
      nextStatus = 'paid';
      confirmedBy = caller.uid;
    } else if (action === 'mark_failed') {
      if (!isSeller && !isAdmin) {
        throw new HttpError(403, 'Not authorized to mark payment as failed.');
      }
      if (!note || note.length < 4) {
        throw new HttpError(400, 'Please provide a brief reason for marking payment failed.');
      }
      nextStatus = 'failed';
    } else if (action === 'refund' || action === 'partial_refund') {
      if (!isAdmin) {
        throw new HttpError(403, 'Only administrators can record refunds or adjustments.');
      }
      if (!note || note.length < 4) {
        throw new HttpError(400, 'An audit note is required for refund adjustments.');
      }
      if (action === 'partial_refund') {
        if (!Number.isFinite(refundAmount) || (refundAmount ?? 0) <= 0 || (refundAmount ?? 0) >= Number(order.totalAmount || 0)) {
          throw new HttpError(400, 'Partial refund amount must be greater than 0 and less than the order total.');
        }
        nextStatus = 'partially_refunded';
      } else {
        nextStatus = 'refunded';
      }
      confirmedBy = caller.uid;
      const commRef = adminDb.collection('commissions').doc(`comm_${orderId}`);
      const adjLedgerRef = adminDb.collection('revenueLedger').doc(`adj_comm_${orderId}_${action}`);
      const [commSnap, adjLedgerSnap] = await Promise.all([tx.get(commRef), tx.get(adjLedgerRef)]);
      if (commSnap.exists) {
        tx.update(commRef, {
          status: action === 'refund' ? 'refunded' : 'adjusted',
          adjustmentAmount: action === 'refund' ? -Number(order.subtotal || 0) : -(refundAmount || 0),
          adjustmentNote: note.slice(0, 300),
          updatedAt: now,
        });
      }
      if (!adjLedgerSnap.exists) {
        const commRate = Number(order.commissionRate ?? DEFAULT_SETTINGS.commissionRatePct);
        const origComm = roundMoney(Number(order.commissionAmount ?? (Number(order.subtotal || 0) * commRate) / 100));
        const ratio =
          action === 'refund'
            ? 1
            : Math.min(1, Math.max(0, Number(refundAmount || 0) / Math.max(1, Number(order.totalAmount || 1))));
        const commReversal = roundMoney(origComm * ratio);
        if (commReversal > 0) {
          tx.set(adjLedgerRef, {
            id: adjLedgerRef.id,
            sourceType: 'commission_adjustment',
            entryType: 'adjustment',
            amount: -commReversal,
            currency: 'PHP',
            referenceId: orderId,
            orderCode: String(order.orderCode || ''),
            partyUid: String(order.sellerId || ''),
            municipality: String(order.pickupMunicipality || order.deliveryMunicipality || 'Boac'),
            paymentMethod: String(order.paymentMethod || 'cod'),
            note: `Commission adjustment (${action}) on ${order.orderCode}: ${note.slice(0, 200)}`,
            actorUid: caller.uid,
            createdAt: now,
          });
        }
      }
    } else {
      throw new HttpError(400, 'Invalid payment action.');
    }

    const existingHistory = paySnap.exists && Array.isArray(paySnap.data()?.history) ? paySnap.data()!.history : [];
    const nextHistory = [
      ...existingHistory,
      {
        status: nextStatus,
        action,
        actorUid: caller.uid,
        actorRole,
        note: note || `Payment updated (${action}).`,
        evidenceReference,
        ...(refundAmount ? { refundAmount } : {}),
        at: Timestamp.now().toMillis(),
      },
    ];

    if (paySnap.exists) {
      tx.update(payRef, {
        status: nextStatus,
        confirmedBy,
        evidenceReference: evidenceReference || paySnap.data()?.evidenceReference || '',
        evidenceNote: note || paySnap.data()?.evidenceNote || '',
        evidenceId,
        history: nextHistory,
        updatedAt: now,
      });
    } else {
      tx.set(payRef, {
        orderId,
        orderCode: order.orderCode,
        checkoutGroupId: order.checkoutGroupId || '',
        buyerUid: order.buyerId,
        sellerUid: order.sellerId,
        paymentMethod: order.paymentMethod,
        amount: Number(order.totalAmount || 0),
        status: nextStatus,
        evidenceReference,
        evidenceNote: note,
        evidenceId,
        confirmedBy,
        history: nextHistory,
        createdAt: now,
        updatedAt: now,
      });
    }

    tx.update(orderRef, {
      paymentStatus: nextStatus,
      updatedAt: now,
    });

    const targetUid = action === 'submit_evidence' ? order.sellerId : order.buyerId;
    tx.set(adminDb.collection('notifications').doc(`ntf_pay_${orderId}_${nextStatus}_${nextHistory.length}`), {
      recipientId: targetUid,
      title: `Payment update: ${order.orderCode}`,
      message: `Payment status is now ${nextStatus.replace(/_/g, ' ')}.${note ? ` ${note}` : ''}`.slice(0, 500),
      kind: 'order',
      read: false,
      createdAt: now,
    });

    return { orderId, paymentStatus: nextStatus, paymentId };
  });
}

export async function getAdminOrderSummary(caller: VerifiedCaller) {
  await ensureReady();
  if (!caller.isAdmin) {
    throw new HttpError(403, 'Administrator access required.');
  }

  const [ordersSnap, paymentsSnap] = await Promise.all([
    adminDb.collection('orders').limit(300).get(),
    adminDb.collection('paymentRecords').limit(300).get(),
  ]);

  const counts = {
    totalOrders: ordersSnap.size,
    pending: 0,
    accepted: 0,
    preparing: 0,
    readyForPickup: 0,
    outForDelivery: 0,
    completed: 0,
    cancelled: 0,
    disputed: 0,
  };

  let completedValue = 0;
  let pendingValue = 0;
  let totalCommission = 0;

  for (const d of ordersSnap.docs) {
    const o = d.data();
    const s = String(o.status || 'pending');
    if (s === 'pending') counts.pending++;
    else if (s === 'accepted') counts.accepted++;
    else if (s === 'preparing') counts.preparing++;
    else if (s === 'ready_for_pickup') counts.readyForPickup++;
    else if (s === 'out_for_delivery') counts.outForDelivery++;
    else if (s === 'completed') {
      counts.completed++;
      completedValue += Number(o.totalAmount || 0);
      totalCommission += Number(o.commissionAmount || 0);
    } else if (s === 'cancelled') counts.cancelled++;
    else if (s === 'disputed') counts.disputed++;

    if (['pending', 'accepted', 'preparing', 'ready_for_pickup', 'out_for_delivery'].includes(s)) {
      pendingValue += Number(o.totalAmount || 0);
    }
  }

  let paidCount = 0;
  let refundedCount = 0;
  let submittedCount = 0;
  for (const d of paymentsSnap.docs) {
    const ps = String(d.data().status || '');
    if (ps === 'paid' || ps === 'confirmed') paidCount++;
    else if (ps === 'refunded' || ps === 'partially_refunded') refundedCount++;
    else if (ps === 'payment_submitted') submittedCount++;
  }

  return {
    counts,
    values: {
      completedValue: roundMoney(completedValue),
      pendingValue: roundMoney(pendingValue),
      totalCommission: roundMoney(totalCommission),
    },
    payments: {
      totalRecords: paymentsSnap.size,
      paidCount,
      submittedCount,
      refundedCount,
    },
  };
}
