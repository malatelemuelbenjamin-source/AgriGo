import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Store,
  Truck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  DELIVERY_METHOD_META,
  formatPHP,
  MARINDUQUE_MUNICIPALITIES,
  PAYMENT_METHOD_LABEL,
} from '../lib/constants';
import {
  fetchOrderCapabilities,
  submitServerCheckout,
  type CheckoutResult,
  type ServerCapabilities,
} from '../lib/ordersApi';
import { fetchFeeQuote } from '../lib/logisticsApi';
import type { CartItem, DeliveryMethod } from '../lib/types';
import { ResilientImage } from '../components/ui/Primitives';
import { EmptyState } from '../components/shared/States';

function newIdempotencyKey(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return 'ck_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const STEP_LABELS = [
  'Order Review',
  'Delivery Info',
  'Delivery Method',
  'Payment',
  'Confirmation',
];

export const CheckoutPage: React.FC<{
  onNavigate: (path: string) => void;
}> = ({ onNavigate }) => {
  const { firebaseUser, publicProfile, privateProfile, settings, cart, clearCart } = useAuth();

  const [step, setStep] = useState<number>(1);
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => newIdempotencyKey());

  // Step 2: Delivery info
  const [buyerName, setBuyerName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [municipality, setMunicipality] = useState('Boac');
  const [barangay, setBarangay] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [instructions, setInstructions] = useState('');

  // Step 3: Delivery method
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('delivery');

  // Step 4: Payment method
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'agreed_offline'>('cod');

  // Submission
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<CheckoutResult | null>(null);
  const [feeQuotes, setFeeQuotes] = useState<
    Record<string, { fee: number; covered: boolean; reason?: string }>
  >({});
  const [feeDisclaimer, setFeeDisclaimer] = useState<string | null>(null);
  const [coverageBlocked, setCoverageBlocked] = useState<string | null>(null);

  useEffect(() => {
    fetchOrderCapabilities().then(setCapabilities);
  }, []);

  useEffect(() => {
    if (!publicProfile || !privateProfile) return;
    const defAddr =
      privateProfile.savedAddresses?.find((a) => a.isDefault) ||
      privateProfile.savedAddresses?.[0];
    if (defAddr) {
      setBuyerName(defAddr.recipientName || publicProfile.displayName);
      setContactPhone(defAddr.contactPhone || privateProfile.phone || '');
      setMunicipality(defAddr.municipality || publicProfile.municipality || 'Boac');
      setBarangay(defAddr.barangay || publicProfile.barangay || '');
      setAddressLine(defAddr.addressLine || privateProfile.address || '');
      setInstructions(defAddr.instructions || '');
    } else {
      setBuyerName(publicProfile.displayName || '');
      setContactPhone(privateProfile.phone || '');
      setMunicipality(publicProfile.municipality || 'Boac');
      setBarangay(publicProfile.barangay || '');
      setAddressLine(privateProfile.address || '');
    }
  }, [publicProfile, privateProfile]);

  const sellerGroups = useMemo(() => {
    const map = new Map<string, { sellerId: string; sellerName: string; farmName?: string; municipality: string; items: CartItem[] }>();
    for (const item of cart) {
      const existing = map.get(item.sellerId);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(item.sellerId, {
          sellerId: item.sellerId,
          sellerName: item.sellerName,
          farmName: item.farmName,
          municipality: item.municipality,
          items: [item],
        });
      }
    }
    return Array.from(map.values());
  }, [cart]);

  useEffect(() => {
    if (deliveryMethod !== 'delivery' || sellerGroups.length === 0) {
      setFeeQuotes({});
      setCoverageBlocked(null);
      return;
    }
    let cancelled = false;
    fetchFeeQuote({
      destinationMunicipality: municipality,
      pickupMunicipalities: sellerGroups.map((g) => g.municipality),
    })
      .then((res) => {
        if (cancelled) return;
        const map: Record<string, { fee: number; covered: boolean; reason?: string }> = {};
        let blocked: string | null = null;
        res.quotes.forEach((q, idx) => {
          const g = sellerGroups[idx];
          if (g) {
            map[g.sellerId] = { fee: q.fee, covered: q.covered, reason: q.reason };
            if (!q.covered && !blocked) {
              blocked = q.reason || `Delivery is currently paused for ${q.destinationMunicipality}.`;
            }
          }
        });
        setFeeQuotes(map);
        setFeeDisclaimer(res.disclaimer || null);
        setCoverageBlocked(blocked);
      })
      .catch(() => {
        if (!cancelled) {
          setFeeQuotes({});
          setCoverageBlocked(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [deliveryMethod, municipality, sellerGroups]);

  const previewTotals = useMemo(() => {
    let subtotal = 0;
    let deliveryFee = 0;
    const perSeller = sellerGroups.map((g) => {
      const sSub = g.items.reduce((acc, it) => acc + it.price * it.quantity, 0);
      const quoted = feeQuotes[g.sellerId];
      const sFee =
        deliveryMethod === 'delivery'
          ? quoted
            ? quoted.fee
            : g.municipality === municipality
            ? settings.baseDeliveryFee
            : settings.crossMunicipalityFee
          : 0;
      subtotal += sSub;
      deliveryFee += sFee;
      return {
        sellerId: g.sellerId,
        sellerName: g.farmName || g.sellerName,
        subtotal: sSub,
        deliveryFee: sFee,
        total: sSub + sFee,
      };
    });
    return { subtotal, deliveryFee, grandTotal: subtotal + deliveryFee, perSeller };
  }, [sellerGroups, deliveryMethod, municipality, settings, feeQuotes]);

  if (!firebaseUser || !publicProfile) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-16">
        <EmptyState
          title="Sign in to complete checkout"
          description="Checkout requires an authenticated AgriGo account so orders, delivery details, and receipts stay protected."
          actionLabel="Sign in"
          onAction={() => onNavigate('/login')}
        />
      </div>
    );
  }

  if (cart.length === 0 && !confirmation) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-16">
        <EmptyState
          title="No items ready for checkout"
          description="Add fresh products from the marketplace to your cart before checking out."
          actionLabel="Open Marketplace"
          onAction={() => onNavigate('/marketplace')}
        />
      </div>
    );
  }

  const validateStep2 = () => {
    if (!buyerName.trim()) return 'Please enter the recipient name.';
    if (deliveryMethod === 'delivery') {
      if (contactPhone.trim().length < 7) return 'Please enter a valid mobile number for delivery updates.';
      if (!barangay.trim() || !addressLine.trim()) return 'Please provide your barangay and complete delivery address.';
    }
    return null;
  };

  const handlePlaceOrder = async () => {
    const err2 = validateStep2();
    if (err2) {
      setError(err2);
      setStep(2);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await submitServerCheckout({
        idempotencyKey,
        items: cart.map((it) => ({ productId: it.productId, quantity: it.quantity })),
        deliveryMethod,
        paymentMethod,
        deliveryDetails: {
          buyerName: buyerName.trim(),
          contactPhone: contactPhone.trim(),
          municipality,
          barangay: barangay.trim(),
          addressLine: addressLine.trim(),
          instructions: instructions.trim(),
        },
      });
      setConfirmation(result);
      clearCart();
      setIdempotencyKey(newIdempotencyKey());
      setStep(5);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order. Please review your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1100px] space-y-8 px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E0E5DC] pb-5">
        <div>
          <button
            type="button"
            onClick={() => onNavigate(step === 5 ? '/orders' : '/cart')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {step === 5 ? 'View My Orders' : 'Back to Cart'}
          </button>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            {step === 5 ? 'Order Confirmation' : 'Checkout'}
          </h1>
        </div>
        <div className="inline-flex items-center gap-2 rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs text-[#4E5D53]">
          <ShieldCheck className="h-4 w-4 text-[#14532D]" />
          Server-verified pricing &amp; atomic stock reservation
        </div>
      </div>

      {/* Honest Server Capability Banner */}
      {capabilities && !capabilities.serverTransactionsReady && step < 5 && (
        <div className="rounded-2xl border border-[#EAB308]/50 bg-[#FEFCE8] p-4 text-xs leading-relaxed text-[#713F12]">
          <p className="flex items-center gap-2 font-semibold text-[#422006]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#9A3412]" />
            Trusted Order Server Setup Needed
          </p>
          <p className="mt-1">{capabilities.message}</p>
        </div>
      )}

      {/* Progress Steps */}
      <ol className="grid grid-cols-5 gap-2">
        {STEP_LABELS.map((label, idx) => {
          const num = idx + 1;
          const active = step === num;
          const done = step > num;
          return (
            <li
              key={label}
              className={`rounded-xl border px-2 py-2.5 text-center text-[11px] font-medium transition-colors sm:text-xs ${
                active
                  ? 'border-[#14532D] bg-[#14532D] text-white'
                  : done
                  ? 'border-[#14532D]/30 bg-[#ECFDF3] text-[#14532D]'
                  : 'border-[#E0E5DC] bg-white text-[#4E5D53]'
              }`}
            >
              <span className="font-mono mr-1">{num}.</span>
              <span className="hidden sm:inline">{label}</span>
            </li>
          );
        })}
      </ol>

      {error && (
        <div className="rounded-xl border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-3 text-sm text-[#9B2C2C]">
          {error}
        </div>
      )}

      {/* STEP 5 — CONFIRMATION */}
      {step === 5 && confirmation ? (
        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-4 border-b border-[#E0E5DC] pb-5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#ECFDF3]">
              <CheckCircle2 className="h-6 w-6 text-[#14532D]" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#14532D]">Order placed and inventory reserved</p>
              <h2 className="mt-0.5 text-2xl font-semibold text-[#142119]">
                Reference: <span className="font-mono">{confirmation.groupRefCode}</span>
              </h2>
              {confirmation.deduplicated && (
                <p className="mt-1 text-xs text-[#795548]">
                  Duplicate submission prevented safely—showing your existing confirmation.
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 text-sm">
            <div className="rounded-xl bg-[#FAFAF5] p-4">
              <p className="text-xs text-[#4E5D53]">Delivery Method</p>
              <p className="mt-1 font-semibold text-[#142119]">
                {DELIVERY_METHOD_META[confirmation.deliveryMethod]?.label}
              </p>
            </div>
            <div className="rounded-xl bg-[#FAFAF5] p-4">
              <p className="text-xs text-[#4E5D53]">Payment Method</p>
              <p className="mt-1 font-semibold text-[#142119]">
                {PAYMENT_METHOD_LABEL[confirmation.paymentMethod]?.title}
              </p>
            </div>
            <div className="rounded-xl bg-[#ECFDF3] p-4">
              <p className="text-xs text-[#14532D]">Grand Total</p>
              <p className="mt-1 font-mono text-lg font-semibold text-[#14532D] tabular-nums">
                {formatPHP(confirmation.totalAmount)}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[#142119]">
              Seller Orders ({confirmation.orders.length})
            </h3>
            {confirmation.orders.map((so) => (
              <div
                key={so.orderId}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E0E5DC] p-4"
              >
                <div>
                  <p className="font-mono text-xs text-[#4E5D53]">{so.orderCode}</p>
                  <p className="text-sm font-semibold text-[#142119]">{so.sellerName}</p>
                  <p className="text-xs text-[#4E5D53]">
                    {so.itemCount} item(s) · Status: Pending · Payment: {so.paymentStatus.replace(/_/g, ' ')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-semibold text-[#142119] tabular-nums">
                    {formatPHP(so.totalAmount)}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/orders/${so.orderId}`)}
                    className="mt-1 text-xs font-medium text-[#14532D] hover:underline"
                  >
                    View Order Details
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 border-t border-[#E0E5DC] pt-5">
            <button
              type="button"
              onClick={() => onNavigate('/orders')}
              className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22]"
            >
              Track Orders
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/marketplace')}
              className="rounded-lg border border-[#E0E5DC] px-5 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {/* STEP 1 — ORDER REVIEW */}
            {step === 1 && (
              <div className="space-y-5 rounded-2xl border border-[#E0E5DC] bg-white p-6">
                <h2 className="text-xl font-semibold text-[#142119]">Step 1 — Order Review</h2>
                <p className="text-xs text-[#4E5D53]">
                  Multi-farmer orders are automatically split into separate seller orders with one shared checkout reference.
                </p>
                {sellerGroups.map((g) => (
                  <div key={g.sellerId} className="overflow-hidden rounded-xl border border-[#E0E5DC]">
                    <div className="flex items-center gap-2 bg-[#FAFAF5] px-4 py-2.5 text-xs font-semibold text-[#142119]">
                      <Store className="h-3.5 w-3.5 text-[#14532D]" />
                      {g.farmName || g.sellerName} · {g.municipality}
                    </div>
                    <div className="divide-y divide-[#E0E5DC]">
                      {g.items.map((it) => (
                        <div key={it.productId} className="flex items-center gap-3 p-3.5">
                          <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg border border-[#E0E5DC]">
                            <ResilientImage
                              mediaId={it.imageId}
                              allowCategoryFallback={false}
                              alt={it.title}
                              aspectClass="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[#142119]">{it.title}</p>
                            <p className="text-xs text-[#4E5D53]">
                              {it.quantity} {it.unit} × {formatPHP(it.price)}
                            </p>
                          </div>
                          <p className="font-mono text-sm font-semibold text-[#142119] tabular-nums">
                            {formatPHP(it.price * it.quantity)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22]"
                  >
                    Continue to Delivery Info
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2 — DELIVERY INFO */}
            {step === 2 && (
              <div className="space-y-5 rounded-2xl border border-[#E0E5DC] bg-white p-6">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-[#14532D]" />
                  <h2 className="text-xl font-semibold text-[#142119]">Step 2 — Delivery Information</h2>
                </div>

                {privateProfile?.savedAddresses && privateProfile.savedAddresses.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#4E5D53]">Use a saved address</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {privateProfile.savedAddresses.map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => {
                            setBuyerName(addr.recipientName);
                            setContactPhone(addr.contactPhone);
                            setMunicipality(addr.municipality);
                            setBarangay(addr.barangay);
                            setAddressLine(addr.addressLine);
                            setInstructions(addr.instructions || '');
                          }}
                          className="rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-3 text-left text-xs hover:border-[#14532D]"
                        >
                          <p className="font-semibold text-[#142119]">{addr.label}</p>
                          <p className="mt-0.5 text-[#4E5D53]">
                            {addr.barangay}, {addr.municipality} · {addr.addressLine}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-medium text-[#142119]">Buyer / recipient name *</span>
                    <input
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#142119]">Contact number *</span>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="09XX XXX XXXX"
                      className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#142119]">Municipality *</span>
                    <select
                      value={municipality}
                      onChange={(e) => setMunicipality(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                    >
                      {MARINDUQUE_MUNICIPALITIES.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-[#142119]">Barangay *</span>
                    <input
                      type="text"
                      value={barangay}
                      onChange={(e) => setBarangay(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-medium text-[#142119]">Complete delivery address / landmark *</span>
                    <input
                      type="text"
                      value={addressLine}
                      onChange={(e) => setAddressLine(e.target.value)}
                      placeholder="House no., street, purok, or nearby landmark"
                      className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-medium text-[#142119]">Delivery instructions (optional)</span>
                    <textarea
                      rows={2}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="Preferred time, gate note, or pickup coordination details"
                      className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="flex justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm font-medium text-[#142119]"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const err2 = validateStep2();
                      if (err2) {
                        setError(err2);
                        return;
                      }
                      setError(null);
                      setStep(3);
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22]"
                  >
                    Continue to Delivery Method
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3 — DELIVERY METHOD */}
            {step === 3 && (
              <div className="space-y-5 rounded-2xl border border-[#E0E5DC] bg-white p-6">
                <div className="flex items-center gap-2">
                  <Truck className="h-5 w-5 text-[#14532D]" />
                  <h2 className="text-xl font-semibold text-[#142119]">Step 3 — Delivery Method</h2>
                </div>
                <div className="space-y-3">
                  {(['delivery', 'farm_pickup', 'seller_pickup'] as DeliveryMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDeliveryMethod(m)}
                      className={`w-full rounded-xl border p-4 text-left transition-colors ${
                        deliveryMethod === m
                          ? 'border-[#14532D] bg-[#ECFDF3]'
                          : 'border-[#E0E5DC] bg-white hover:bg-[#FAFAF5]'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#142119]">
                        {DELIVERY_METHOD_META[m].label}
                      </p>
                      <p className="mt-1 text-xs text-[#4E5D53]">
                        {DELIVERY_METHOD_META[m].description}
                      </p>
                    </button>
                  ))}
                </div>
                <div className="flex justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm font-medium text-[#142119]"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22]"
                  >
                    Continue to Payment
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4 — PAYMENT METHOD */}
            {step === 4 && (
              <div className="space-y-5 rounded-2xl border border-[#E0E5DC] bg-white p-6">
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-[#14532D]" />
                  <h2 className="text-xl font-semibold text-[#142119]">Step 4 — Payment Method</h2>
                </div>
                <p className="text-xs text-[#4E5D53]">
                  Online card/e-wallet gateway processing is not enabled in Phase 4. Select Cash on Delivery or Agreed Offline Payment.
                </p>

                <div className="space-y-3">
                  {(['cod', 'agreed_offline'] as const).map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMethod(pm)}
                      className={`w-full rounded-xl border p-4 text-left transition-colors ${
                        paymentMethod === pm
                          ? 'border-[#14532D] bg-[#ECFDF3]'
                          : 'border-[#E0E5DC] bg-white hover:bg-[#FAFAF5]'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#142119]">
                        {PAYMENT_METHOD_LABEL[pm].title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#4E5D53]">
                        {PAYMENT_METHOD_LABEL[pm].description}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="rounded-xl bg-[#FAFAF5] p-4 text-xs leading-relaxed text-[#4E5D53]">
                  <strong className="text-[#142119]">Privacy &amp; Safety:</strong> Your contact number and full address are kept private and shared only with the farmer(s) fulfilling your order and AgriGo administrators.
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm font-medium text-[#142119]"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={
                      submitting ||
                      Boolean(coverageBlocked) ||
                      (capabilities !== null && !capabilities.serverTransactionsReady)
                    }
                    onClick={handlePlaceOrder}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-6 py-3 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
                  >
                    {submitting ? 'Submitting Secure Order...' : 'Confirm & Place Order'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Order Totals */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
              <h2 className="border-b border-[#E0E5DC] pb-3 text-base font-semibold text-[#142119]">
                Checkout Breakdown ({sellerGroups.length} seller order{sellerGroups.length > 1 ? 's' : ''})
              </h2>
              <div className="space-y-3 text-xs">
                {previewTotals.perSeller.map((ps) => (
                  <div key={ps.sellerId} className="rounded-lg bg-[#FAFAF5] p-3">
                    <p className="font-semibold text-[#142119]">{ps.sellerName}</p>
                    <div className="mt-1 flex justify-between text-[#4E5D53]">
                      <span>Items</span>
                      <span className="font-mono tabular-nums">{formatPHP(ps.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-[#4E5D53]">
                      <span>Delivery</span>
                      <span className="font-mono tabular-nums">{formatPHP(ps.deliveryFee)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <dl className="space-y-2 border-t border-[#E0E5DC] pt-3 text-sm">
                <div className="flex justify-between text-[#4E5D53]">
                  <dt>Subtotal</dt>
                  <dd className="font-mono tabular-nums">{formatPHP(previewTotals.subtotal)}</dd>
                </div>
                <div className="flex justify-between text-[#4E5D53]">
                  <dt>Delivery fees</dt>
                  <dd className="font-mono tabular-nums">{formatPHP(previewTotals.deliveryFee)}</dd>
                </div>
                <div className="flex justify-between border-t border-[#E0E5DC] pt-2 text-base font-semibold text-[#142119]">
                  <dt>Estimated Total</dt>
                  <dd className="font-mono tabular-nums">{formatPHP(previewTotals.grandTotal)}</dd>
                </div>
              </dl>
              {coverageBlocked && deliveryMethod === 'delivery' && (
                <div className="rounded-lg border border-[#9B2C2C]/30 bg-[#FFF5F5] p-3 text-xs text-[#9B2C2C]">
                  {coverageBlocked}
                </div>
              )}
              <p className="text-[11px] text-[#4E5D53]">
                {feeDisclaimer ||
                  'Final totals are recalculated authoritatively on the server from live Firestore product records and delivery rules.'}
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
