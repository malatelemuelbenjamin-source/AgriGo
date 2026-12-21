import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Circle,
  MapPin,
  Receipt,
  ShieldAlert,
  Truck,
  Upload,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import {
  DELIVERY_METHOD_META,
  formatDate,
  formatPHP,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_META,
} from '../lib/constants';
import {
  fetchOrderCapabilities,
  updateServerOrderPayment,
  updateServerOrderStatus,
  type ServerCapabilities,
} from '../lib/ordersApi';
import { requestOrderDeliveryAssignment } from '../lib/logisticsApi';
import type { Order, OrderStatus, PaymentEvidence, PaymentRecord } from '../lib/types';
import { Modal, ResilientImage } from '../components/ui/Primitives';
import { EmptyState, ErrorState, LoadingState } from '../components/shared/States';

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const url = canvas.toDataURL('image/jpeg', 0.72);
        if (url.length > 340_000) {
          const url2 = canvas.toDataURL('image/jpeg', 0.5);
          if (url2.length > 340_000) {
            reject(new Error('Image is still too large. Choose a smaller photo.'));
            return;
          }
          resolve(url2);
          return;
        }
        resolve(url);
      };
      img.onerror = () => reject(new Error('Unable to read image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Unable to load image file.'));
    reader.readAsDataURL(file);
  });
}

export const OrderDetailPage: React.FC<{
  orderId: string;
  onNavigate: (path: string) => void;
}> = ({ orderId, onNavigate }) => {
  const { firebaseUser, isAdmin } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [evidence, setEvidence] = useState<PaymentEvidence | null>(null);
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Reason modals
  const [reasonModal, setReasonModal] = useState<{
    status: OrderStatus;
    title: string;
    label: string;
  } | null>(null);
  const [reasonText, setReasonText] = useState('');

  // Payment modals
  const [evModalOpen, setEvModalOpen] = useState(false);
  const [evRef, setEvRef] = useState('');
  const [evNote, setEvNote] = useState('');
  const [evDataUrl, setEvDataUrl] = useState('');
  const [payNote, setPayNote] = useState('');
  const [refundOpen, setRefundOpen] = useState<'refund' | 'partial_refund' | null>(null);
  const [refundAmt, setRefundAmt] = useState('');

  const loadOrder = async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const oSnap = await getDoc(doc(db, 'orders', orderId));
      if (!oSnap.exists()) {
        setOrder(null);
        setPayment(null);
        setEvidence(null);
        return;
      }
      const oData = { id: oSnap.id, ...(oSnap.data() as Omit<Order, 'id'>) };
      setOrder(oData);

      const payId = oData.paymentId || `pay_${oData.id}`;
      const pSnap = await getDoc(doc(db, 'paymentRecords', payId)).catch(() => null);
      if (pSnap && pSnap.exists()) {
        const pData = { id: pSnap.id, ...(pSnap.data() as Omit<PaymentRecord, 'id'>) };
        setPayment(pData);
        if (pData.evidenceId) {
          const eSnap = await getDoc(doc(db, 'paymentEvidence', pData.evidenceId)).catch(() => null);
          if (eSnap && eSnap.exists()) {
            setEvidence({ id: eSnap.id, ...(eSnap.data() as Omit<PaymentEvidence, 'id'>) });
          }
        }
      } else {
        setPayment(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load this order. You may not have access.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderCapabilities().then(setCapabilities);
  }, []);

  useEffect(() => {
    loadOrder();
  }, [orderId, firebaseUser?.uid]);

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-16">
        <EmptyState
          title="Sign in to view order details"
          description="Orders contain private delivery and transaction details restricted to authorized participants."
          actionLabel="Sign in"
          onAction={() => onNavigate('/login')}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1050px] px-5 py-12">
        <LoadingState label="Loading order record..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-12">
        <ErrorState message={error} onRetry={loadOrder} />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-16">
        <EmptyState
          title="Order not found"
          description="This order may not exist or you do not have permission to view it."
          actionLabel="Back to My Orders"
          onAction={() => onNavigate('/orders')}
        />
      </div>
    );
  }

  const isBuyer = order.buyerId === firebaseUser.uid;
  const isSeller = order.sellerId === firebaseUser.uid;
  const isPickup =
    order.deliveryMethod === 'farm_pickup' ||
    order.deliveryMethod === 'seller_pickup' ||
    order.fulfillmentType === 'pickup';

  const timelineSteps: OrderStatus[] = [
    'pending',
    'accepted',
    'preparing',
    isPickup ? 'ready_for_pickup' : 'out_for_delivery',
    'completed',
  ];
  const currentStepIdx = timelineSteps.indexOf(order.status);
  const payMeta = PAYMENT_STATUS_META[order.paymentStatus] || PAYMENT_STATUS_META.pending;

  const runStatus = async (nextStatus: OrderStatus, reason?: string) => {
    setBusy(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      await updateServerOrderStatus(order.id, nextStatus, reason);
      setActionMsg(`Order updated to ${ORDER_STATUS_LABEL[nextStatus]}.`);
      setReasonModal(null);
      setReasonText('');
      await loadOrder();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Unable to update order status.');
    } finally {
      setBusy(false);
    }
  };

  const runPayment = async (payload: Parameters<typeof updateServerOrderPayment>[1], okMsg: string) => {
    setBusy(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      await updateServerOrderPayment(order.id, payload);
      setActionMsg(okMsg);
      setEvModalOpen(false);
      setRefundOpen(null);
      setPayNote('');
      setEvRef('');
      setEvNote('');
      setEvDataUrl('');
      await loadOrder();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Unable to update payment record.');
    } finally {
      setBusy(false);
    }
  };

  const itemsList =
    order.items && order.items.length > 0
      ? order.items
      : [
          {
            productId: order.productId,
            title: order.productTitle,
            unit: order.unit || 'unit',
            unitPrice: order.unitPrice,
            quantity: order.quantity,
            lineSubtotal: order.subtotal,
            imageId: '',
          },
        ];

  return (
    <div className="mx-auto max-w-[1050px] space-y-6 px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E0E5DC] pb-5">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/orders')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Orders
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold text-[#142119] sm:text-3xl">
              {order.orderCode}
            </h1>
            <span className={`inline-flex rounded-md border px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_TONE[order.status]}`}>
              {ORDER_STATUS_LABEL[order.status]}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#4E5D53]">
            Placed {formatDate(order.createdAt)}
            {order.checkoutRefCode ? ` · Checkout Ref: ${order.checkoutRefCode}` : ''}
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs text-[#4E5D53]">Total Amount</p>
          <p className="font-mono text-2xl font-semibold text-[#14532D] tabular-nums">
            {formatPHP(order.totalAmount)}
          </p>
          <span className={`mt-1 inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${payMeta.tone}`}>
            Payment: {payMeta.label}
          </span>
        </div>
      </div>

      {capabilities && !capabilities.serverTransactionsReady && (
        <div className="rounded-xl border border-[#EAB308]/50 bg-[#FEFCE8] p-3.5 text-xs text-[#713F12]">
          <p className="flex items-center gap-2 font-semibold text-[#422006]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#9A3412]" />
            Read-only mode: {capabilities.message}
          </p>
        </div>
      )}

      {actionMsg && (
        <div className="rounded-xl border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-3 text-sm text-[#14532D]">
          {actionMsg}
        </div>
      )}
      {actionErr && (
        <div className="rounded-xl border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-3 text-sm text-[#9B2C2C]">
          {actionErr}
        </div>
      )}

      {/* Status Timeline */}
      <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
        <h2 className="text-base font-semibold text-[#142119]">Order Progress</h2>
        {order.status === 'cancelled' || order.status === 'disputed' ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#9B2C2C]/25 bg-[#FFF5F5] p-4 text-sm text-[#9B2C2C]">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">
                {order.status === 'cancelled' ? 'This order was cancelled' : 'Order is under dispute review'}
              </p>
              <p className="mt-0.5 text-xs">
                {order.cancelReason || order.disputeReason || 'See order history below for details.'}
              </p>
            </div>
          </div>
        ) : (
          <ol className="mt-5 grid gap-3 sm:grid-cols-5">
            {timelineSteps.map((st, idx) => {
              const reached = currentStepIdx >= idx;
              const current = order.status === st;
              return (
                <li
                  key={st}
                  className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
                    current
                      ? 'border-[#14532D] bg-[#ECFDF3] text-[#14532D]'
                      : reached
                      ? 'border-[#14532D]/25 bg-white text-[#14532D]'
                      : 'border-[#E0E5DC] bg-[#FAFAF5] text-[#4E5D53]'
                  }`}
                >
                  {reached ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#14532D]" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-[#A3B0A5]" />
                  )}
                  <span>{ORDER_STATUS_LABEL[st]}</span>
                </li>
              );
            })}
          </ol>
        )}

        {/* Role-gated Status Actions */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-[#E0E5DC] pt-4">
          {isSeller && order.status === 'pending' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => runStatus('accepted', 'Order accepted by farmer.')}
                className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
              >
                Accept Order
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setReasonModal({ status: 'cancelled', title: 'Reject Order', label: 'Reason for rejecting this order *' })}
                className="rounded-lg border border-[#9B2C2C]/35 px-4 py-2 text-xs font-medium text-[#9B2C2C] hover:bg-[#FFF5F5]"
              >
                Reject Order
              </button>
            </>
          )}
          {isSeller && order.status === 'accepted' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => runStatus('preparing', 'Farmer started preparing products.')}
              className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
            >
              Start Preparing
            </button>
          )}
          {isSeller && order.status === 'preparing' && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runStatus(
                  isPickup ? 'ready_for_pickup' : 'out_for_delivery',
                  isPickup ? 'Ready for buyer pickup.' : 'Order dispatched for delivery.'
                )
              }
              className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
            >
              {isPickup ? 'Mark Ready for Pickup' : 'Mark Out for Delivery'}
            </button>
          )}
          {(isSeller || isBuyer || isAdmin) &&
            ['ready_for_pickup', 'out_for_delivery'].includes(order.status) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runStatus('completed', isBuyer ? 'Buyer confirmed receipt.' : 'Order completed.')}
                className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
              >
                {isBuyer ? 'Confirm Receipt (Complete)' : 'Mark Completed'}
              </button>
            )}
          {isBuyer && ['pending', 'accepted'].includes(order.status) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setReasonModal({ status: 'cancelled', title: 'Cancel Order', label: 'Cancellation reason *' })}
              className="rounded-lg border border-[#9B2C2C]/35 px-4 py-2 text-xs font-medium text-[#9B2C2C] hover:bg-[#FFF5F5]"
            >
              Request Cancellation
            </button>
          )}
          {isBuyer && ['preparing', 'ready_for_pickup', 'out_for_delivery'].includes(order.status) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setReasonModal({ status: 'disputed', title: 'Submit Complaint / Dispute', label: 'Describe the issue *' })}
              className="rounded-lg border border-[#9A3412]/35 px-4 py-2 text-xs font-medium text-[#9A3412] hover:bg-[#FFF7ED]"
            >
              Report Issue / Dispute
            </button>
          )}
          {isAdmin && order.status === 'disputed' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setReasonModal({ status: 'completed', title: 'Resolve Dispute as Completed', label: 'Resolution note *' })}
                className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white"
              >
                Resolve: Complete
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setReasonModal({ status: 'cancelled', title: 'Resolve Dispute as Cancelled', label: 'Resolution note *' })}
                className="rounded-lg border border-[#9B2C2C]/35 px-4 py-2 text-xs font-medium text-[#9B2C2C]"
              >
                Resolve: Cancel &amp; Restock
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Items Snapshot */}
        <div className="space-y-4 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-7">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#142119]">
            <Receipt className="h-4 w-4 text-[#14532D]" />
            Items Snapshot ({itemsList.length})
          </h2>
          <div className="divide-y divide-[#E0E5DC]">
            {itemsList.map((it, idx) => (
              <div key={`${it.productId}_${idx}`} className="flex items-center gap-3 py-3">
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
                    {it.quantity} {it.unit} × {formatPHP(it.unitPrice)}
                  </p>
                </div>
                <p className="font-mono text-sm font-semibold text-[#142119] tabular-nums">
                  {formatPHP(it.lineSubtotal)}
                </p>
              </div>
            ))}
          </div>
          <dl className="space-y-1.5 border-t border-[#E0E5DC] pt-3 text-sm">
            <div className="flex justify-between text-[#4E5D53]">
              <dt>Subtotal</dt>
              <dd className="font-mono tabular-nums">{formatPHP(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-[#4E5D53]">
              <dt>Delivery fee</dt>
              <dd className="font-mono tabular-nums">{formatPHP(order.deliveryFee)}</dd>
            </div>
            <div className="flex justify-between border-t border-[#E0E5DC] pt-2 font-semibold text-[#142119]">
              <dt>Order total</dt>
              <dd className="font-mono tabular-nums">{formatPHP(order.totalAmount)}</dd>
            </div>
            {(isSeller || isAdmin) && order.commissionAmount != null && (
              <div className="flex justify-between text-xs text-[#4E5D53]">
                <dt>Platform fee ({order.commissionRate ?? 5}%) / Est. farmer proceeds</dt>
                <dd className="font-mono tabular-nums">
                  {formatPHP(order.commissionAmount)} / {formatPHP(order.farmerProceeds ?? 0)}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Delivery Details */}
        <div className="space-y-4 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#142119]">
            <MapPin className="h-4 w-4 text-[#14532D]" />
            Fulfillment &amp; Parties
          </h2>
          <dl className="space-y-2.5 text-xs">
            <div>
              <dt className="text-[#4E5D53]">Farmer / Storefront</dt>
              <dd className="mt-0.5 font-semibold text-[#142119]">
                <button
                  type="button"
                  onClick={() => onNavigate(`/store/${order.sellerId}`)}
                  className="text-[#14532D] hover:underline"
                >
                  {order.farmName || order.sellerName}
                </button>
              </dd>
            </div>
            <div>
              <dt className="text-[#4E5D53]">Buyer</dt>
              <dd className="mt-0.5 font-semibold text-[#142119]">
                {order.deliveryDetails?.buyerName || order.buyerName || 'AgriGo Buyer'}
              </dd>
            </div>
            {(order.deliveryDetails?.contactPhone || order.buyerPhone) && (
              <div>
                <dt className="text-[#4E5D53]">Contact number (private to order participants)</dt>
                <dd className="mt-0.5 font-mono text-[#142119]">
                  {order.deliveryDetails?.contactPhone || order.buyerPhone}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-[#4E5D53]">Method</dt>
              <dd className="mt-0.5 font-medium text-[#142119]">
                {order.deliveryMethod
                  ? DELIVERY_METHOD_META[order.deliveryMethod]?.label
                  : order.fulfillmentType}
              </dd>
            </div>
            <div>
              <dt className="text-[#4E5D53]">Location</dt>
              <dd className="mt-0.5 text-[#142119]">
                {isPickup
                  ? `Pickup in ${order.pickupMunicipality || 'Marinduque'}`
                  : [
                      order.deliveryDetails?.addressLine || order.deliveryAddress,
                      order.deliveryDetails?.barangay || order.deliveryBarangay,
                      order.deliveryDetails?.municipality || order.deliveryMunicipality,
                    ]
                      .filter(Boolean)
                      .join(', ')}
              </dd>
            </div>
            {(order.deliveryDetails?.instructions || order.notes) && (
              <div>
                <dt className="text-[#4E5D53]">Notes</dt>
                <dd className="mt-0.5 text-[#142119]">
                  {order.deliveryDetails?.instructions || order.notes}
                </dd>
              </div>
            )}
          </dl>
          {!isPickup && (
            <div className="flex flex-wrap gap-2 border-t border-[#E0E5DC] pt-3">
              <button
                type="button"
                onClick={() => onNavigate(`/delivery/del_${order.id}`)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0F3F22]"
              >
                <Truck className="h-3.5 w-3.5" />
                Track Delivery
              </button>
              {isSeller && !['completed', 'cancelled'].includes(order.status) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setActionErr(null);
                    setActionMsg(null);
                    try {
                      await requestOrderDeliveryAssignment(order.id);
                      setActionMsg('Delivery opened for approved AgriGo riders.');
                    } catch (err) {
                      setActionErr(
                        err instanceof Error ? err.message : 'Unable to request rider assignment.'
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="rounded-lg border border-[#14532D]/35 px-3.5 py-2 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3] disabled:opacity-50"
                >
                  Request Rider Assignment
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Payment Tracking & Audit Trail */}
      <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#142119]">
              <Wallet className="h-4 w-4 text-[#14532D]" />
              Payment Tracking
            </h2>
            <p className="mt-0.5 text-xs text-[#4E5D53]">
              {PAYMENT_METHOD_LABEL[order.paymentMethod]?.title} —{' '}
              {PAYMENT_METHOD_LABEL[order.paymentMethod]?.description}
            </p>
          </div>
          <span className={`inline-flex rounded-md border px-2.5 py-1 text-xs font-semibold ${payMeta.tone}`}>
            {payMeta.label}
          </span>
        </div>

        {/* Private Evidence Preview */}
        {evidence && (
          <div className="rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-4">
            <p className="text-xs font-semibold text-[#142119]">Submitted Offline Payment Proof (Private)</p>
            {evidence.reference && (
              <p className="mt-1 font-mono text-xs text-[#4E5D53]">Ref: {evidence.reference}</p>
            )}
            <img
              src={evidence.dataUrl}
              alt="Submitted offline payment proof"
              className="mt-3 max-h-64 rounded-lg border border-[#E0E5DC] object-contain"
            />
          </div>
        )}

        {/* Payment Action Controls */}
        <div className="flex flex-wrap gap-2">
          {isBuyer &&
            order.paymentMethod === 'agreed_offline' &&
            ['awaiting_payment', 'pending', 'failed'].includes(order.paymentStatus) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setEvModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22]"
              >
                <Upload className="h-3.5 w-3.5" />
                Submit Payment Proof
              </button>
            )}
          {isSeller &&
            ((order.paymentMethod === 'cod' &&
              ['ready_for_pickup', 'out_for_delivery', 'completed'].includes(order.status) &&
              order.paymentStatus !== 'paid') ||
              (order.paymentMethod === 'agreed_offline' && order.paymentStatus === 'payment_submitted')) && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runPayment(
                    { action: 'confirm_paid', note: 'Seller confirmed receipt of payment.' },
                    'Payment confirmed as Paid.'
                  )
                }
                className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22]"
              >
                Confirm Payment Received
              </button>
            )}
          {isSeller && order.paymentStatus === 'payment_submitted' && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runPayment(
                  { action: 'mark_failed', note: 'Seller could not verify the submitted payment reference.' },
                  'Payment marked as Failed.'
                )
              }
              className="rounded-lg border border-[#9B2C2C]/35 px-4 py-2 text-xs font-medium text-[#9B2C2C]"
            >
              Reject Proof (Mark Failed)
            </button>
          )}
          {isAdmin && ['paid', 'confirmed'].includes(order.paymentStatus) && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setRefundOpen('partial_refund')}
                className="rounded-lg border border-[#795548]/35 px-4 py-2 text-xs font-medium text-[#795548]"
              >
                Record Partial Refund
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setRefundOpen('refund')}
                className="rounded-lg border border-[#9B2C2C]/35 px-4 py-2 text-xs font-medium text-[#9B2C2C]"
              >
                Record Full Refund
              </button>
            </>
          )}
        </div>

        {/* Payment History */}
        {payment?.history && payment.history.length > 0 && (
          <div className="border-t border-[#E0E5DC] pt-4">
            <p className="mb-2 text-xs font-semibold text-[#142119]">Payment Audit History</p>
            <ul className="space-y-2 text-xs">
              {payment.history.map((h, i) => (
                <li key={i} className="flex flex-wrap justify-between gap-2 rounded-lg bg-[#FAFAF5] px-3 py-2">
                  <span className="text-[#142119]">
                    <strong className="capitalize">{h.status.replace(/_/g, ' ')}</strong> · {h.note}
                    {h.evidenceReference ? ` (Ref: ${h.evidenceReference})` : ''}
                  </span>
                  <span className="text-[#4E5D53] capitalize">{h.actorRole}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Reason Modal */}
      <Modal
        open={Boolean(reasonModal)}
        title={reasonModal?.title || 'Update Order'}
        onClose={() => setReasonModal(null)}
      >
        <div className="space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">{reasonModal?.label}</span>
            <textarea
              rows={3}
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder="Write a clear explanation..."
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={busy || reasonText.trim().length < 4}
            onClick={() => reasonModal && runStatus(reasonModal.status, reasonText.trim())}
            className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Submit
          </button>
        </div>
      </Modal>

      {/* Evidence Upload Modal */}
      <Modal open={evModalOpen} title="Submit Offline Payment Proof" onClose={() => setEvModalOpen(false)}>
        <div className="space-y-4">
          <p className="text-xs text-[#4E5D53]">
            Your proof is stored privately and visible only to you, the farmer, and AgriGo administrators. The payment stays <strong>Payment Submitted</strong> until confirmed by the seller.
          </p>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Reference number / transfer ID</span>
            <input
              type="text"
              value={evRef}
              onChange={(e) => setEvRef(e.target.value)}
              placeholder="e.g., GCash / Bank Ref #"
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Receipt photo (optional, compressed)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const dataUrl = await compressImageToDataUrl(file);
                  setEvDataUrl(dataUrl);
                } catch (err) {
                  setActionErr(err instanceof Error ? err.message : 'Unable to compress image.');
                }
              }}
              className="mt-1 block w-full text-xs"
            />
          </label>
          {evDataUrl && (
            <img src={evDataUrl} alt="Preview" className="max-h-40 rounded-lg border border-[#E0E5DC]" />
          )}
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Note (optional)</span>
            <textarea
              rows={2}
              value={evNote}
              onChange={(e) => setEvNote(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={busy || (!evRef.trim() && !evDataUrl)}
            onClick={() =>
              runPayment(
                {
                  action: 'submit_evidence',
                  evidenceReference: evRef.trim(),
                  evidenceDataUrl: evDataUrl,
                  note: evNote.trim() || 'Buyer submitted offline payment proof.',
                },
                'Payment proof submitted for seller verification.'
              )
            }
            className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Submit Proof
          </button>
        </div>
      </Modal>

      {/* Admin Refund Modal */}
      <Modal
        open={Boolean(refundOpen)}
        title={refundOpen === 'refund' ? 'Record Full Refund' : 'Record Partial Refund'}
        onClose={() => setRefundOpen(null)}
      >
        <div className="space-y-4">
          {refundOpen === 'partial_refund' && (
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Refund amount (₱)</span>
              <input
                type="number"
                step="0.01"
                value={refundAmt}
                onChange={(e) => setRefundAmt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
          )}
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Audit note *</span>
            <textarea
              rows={3}
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="Document reason and refund reference..."
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={busy || payNote.trim().length < 4}
            onClick={() =>
              refundOpen &&
              runPayment(
                {
                  action: refundOpen,
                  note: payNote.trim(),
                  ...(refundOpen === 'partial_refund' ? { refundAmount: Number(refundAmt) } : {}),
                },
                refundOpen === 'refund' ? 'Full refund recorded.' : 'Partial refund recorded.'
              )
            }
            className="rounded-lg bg-[#9B2C2C] px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Record Refund
          </button>
        </div>
      </Modal>
    </div>
  );
};
