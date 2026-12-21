import React, { useEffect, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { AlertTriangle, Download, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import {
  formatDate,
  formatPHP,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  PAYMENT_STATUS_META,
} from '../lib/constants';
import {
  fetchOrderCapabilities,
  updateServerOrderStatus,
  type ServerCapabilities,
} from '../lib/ordersApi';
import type { CheckoutGroup, Order, OrderStatus } from '../lib/types';
import { EmptyState, Modal } from './ui/Primitives';

export const OrdersView: React.FC<{
  onSignIn: () => void;
  onViewOrder?: (orderId: string) => void;
}> = ({ onSignIn, onViewOrder }) => {
  const { firebaseUser, settings } = useAuth();
  const [tab, setTab] = useState<'buying' | 'selling'>('buying');
  const [buyingOrders, setBuyingOrders] = useState<Order[]>([]);
  const [sellingOrders, setSellingOrders] = useState<Order[]>([]);
  const [checkoutGroups, setCheckoutGroups] = useState<CheckoutGroup[]>([]);
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null);
  const [loading, setLoading] = useState(true);
  const [disputeOrder, setDisputeOrder] = useState<Order | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOrders = async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [bSnap, sSnap, gSnap] = await Promise.all([
        getDocs(query(collection(db, 'orders'), where('buyerId', '==', firebaseUser.uid), limit(100))),
        getDocs(query(collection(db, 'orders'), where('sellerId', '==', firebaseUser.uid), limit(100))),
        getDocs(query(collection(db, 'checkoutGroups'), where('buyerUid', '==', firebaseUser.uid), limit(50))).catch(() => null),
      ]);
      const byNewest = (a: { createdAt?: { toMillis?: () => number } }, b: { createdAt?: { toMillis?: () => number } }) =>
        (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      setBuyingOrders(
        bSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })).sort(byNewest)
      );
      setSellingOrders(
        sSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })).sort(byNewest)
      );
      setCheckoutGroups(
        gSnap
          ? gSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CheckoutGroup, 'id'>) })).sort(byNewest)
          : []
      );
    } catch (err) {
      console.error('Orders load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderCapabilities().then(setCapabilities);
  }, []);

  useEffect(() => {
    loadOrders();
  }, [firebaseUser]);

  if (!firebaseUser) {
    return (
      <EmptyState
        title="Sign in to view orders and sales reports"
        description="Track purchases, manage incoming farm orders, confirm offline payments, and export transaction statements."
        actionLabel="Sign in with Google"
        onAction={onSignIn}
      />
    );
  }

  const runTransition = async (order: Order, nextStatus: OrderStatus, reason?: string) => {
    setErrorMsg(null);
    setMessage(null);
    try {
      await updateServerOrderStatus(order.id, nextStatus, reason);
      setMessage(`Order ${order.orderCode} updated to ${ORDER_STATUS_LABEL[nextStatus]}.`);
      await loadOrders();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update order status.');
    }
  };

  const handleExportCSV = () => {
    const rows = tab === 'selling' ? sellingOrders : buyingOrders;
    const headers = ['OrderCode', 'CheckoutRef', 'Date', 'Product', 'Qty', 'Subtotal', 'DeliveryFee', 'Total', 'Commission', 'Proceeds', 'Status', 'Payment'];
    const csv = [
      headers.join(','),
      ...rows.map((o) =>
        [
          o.orderCode,
          o.checkoutRefCode || '',
          formatDate(o.createdAt).replace(/,/g, ''),
          `"${o.productTitle.replace(/"/g, '""')}"`,
          o.quantity,
          o.subtotal,
          o.deliveryFee,
          o.totalAmount,
          o.commissionAmount ?? 0,
          o.farmerProceeds ?? o.subtotal,
          o.status,
          o.paymentStatus,
        ].join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agrigo-${tab}-orders.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeList = tab === 'buying' ? buyingOrders : sellingOrders;
  const totalSales = sellingOrders
    .filter((o) => o.status === 'completed')
    .reduce((acc, o) => acc + o.subtotal, 0);
  const totalFees = sellingOrders
    .filter((o) => o.status === 'completed')
    .reduce((acc, o) => acc + (o.commissionAmount ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            Orders &amp; Transactions
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Completed sales: {formatPHP(totalSales)} · Platform fees ({settings.commissionRatePct}%): {formatPHP(totalFees)}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCSV}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E0E5DC] bg-white px-4 py-2 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5] whitespace-nowrap"
        >
          <Download className="h-4 w-4 text-[#14532D]" />
          Export CSV
        </button>
      </div>

      {capabilities && !capabilities.serverTransactionsReady && (
        <div className="rounded-xl border border-[#EAB308]/50 bg-[#FEFCE8] p-3.5 text-xs text-[#713F12]">
          <p className="flex items-center gap-2 font-semibold text-[#422006]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#9A3412]" />
            {capabilities.message}
          </p>
        </div>
      )}

      <div className="flex items-center gap-1 rounded-lg bg-[#EFF2EC] p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('buying')}
          className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'buying' ? 'bg-white text-[#142119] shadow-sm' : 'text-[#4E5D53]'
          }`}
        >
          My Purchases ({buyingOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('selling')}
          className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'selling' ? 'bg-white text-[#142119] shadow-sm' : 'text-[#4E5D53]'
          }`}
        >
          Incoming Sales ({sellingOrders.length})
        </button>
      </div>

      {tab === 'buying' && checkoutGroups.length > 0 && (
        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#142119]">Recent Multi-Farmer Checkouts</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {checkoutGroups.slice(0, 6).map((g) => (
              <div key={g.id} className="rounded-xl bg-[#FAFAF5] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono font-semibold text-[#14532D]">{g.groupRefCode}</p>
                  <span className="capitalize text-[11px] font-medium text-[#4E5D53]">
                    {(g.overallStatus || 'pending').replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="mt-0.5 text-[#4E5D53]">
                  {g.sellerCount} seller order(s) · {formatDate(g.createdAt)}
                </p>
                <p className="mt-1 font-mono font-semibold text-[#142119] tabular-nums">
                  {formatPHP(g.totalAmount)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-[#14532D]/20 bg-[#ECFDF3] px-4 py-2.5 text-sm text-[#14532D]">
          {message}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-2.5 text-sm text-[#9B2C2C]">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-[#ECFDF3]" />
      ) : activeList.length === 0 ? (
        <EmptyState
          title={tab === 'buying' ? 'No orders placed yet' : 'No incoming sales yet'}
          description="Real transactions placed through the AgriGo checkout appear here with live status tracking."
        />
      ) : (
        <div className="space-y-4">
          {activeList.map((order) => {
            const payMeta = PAYMENT_STATUS_META[order.paymentStatus] || PAYMENT_STATUS_META.pending;
            const isPickup = order.deliveryMethod === 'farm_pickup' || order.deliveryMethod === 'seller_pickup' || order.fulfillmentType === 'pickup';
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-[#E0E5DC] bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E0E5DC] pb-3">
                  <div>
                    <p className="font-mono text-xs text-[#4E5D53]">
                      {order.orderCode}
                      {order.checkoutRefCode ? ` · ${order.checkoutRefCode}` : ''} · {formatDate(order.createdAt)}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-[#142119]">
                      {order.productTitle}
                    </h3>
                    <p className="text-xs text-[#4E5D53]">
                      {tab === 'buying'
                        ? `Seller: ${order.farmName || order.sellerName}`
                        : `Buyer: ${order.buyerName}`}{' '}
                      · Qty {order.quantity} {order.unit || ''}
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${ORDER_STATUS_TONE[order.status]}`}>
                      {ORDER_STATUS_LABEL[order.status]}
                    </span>
                    <p className="font-mono text-base font-semibold text-[#142119] tabular-nums">
                      {formatPHP(order.totalAmount)}
                    </p>
                    <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-medium ${payMeta.tone}`}>
                      {payMeta.label} ({order.paymentMethod.toUpperCase()})
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4E5D53]">
                  <div>
                    {isPickup
                      ? `Pickup: ${order.pickupMunicipality || 'Marinduque'}`
                      : `Deliver to: ${order.deliveryBarangay}, ${order.deliveryMunicipality}`}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onViewOrder && (
                      <button
                        type="button"
                        onClick={() => onViewOrder(order.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E0E5DC] px-3 py-1.5 font-medium text-[#14532D] hover:bg-[#ECFDF3]"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Details &amp; Payment
                      </button>
                    )}
                    {tab === 'selling' && order.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => runTransition(order, 'accepted', 'Order accepted by farmer.')}
                        className="rounded-lg bg-[#14532D] px-3 py-1.5 font-medium text-white hover:bg-[#0F3F22]"
                      >
                        Accept
                      </button>
                    )}
                    {tab === 'selling' && order.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => runTransition(order, 'preparing', 'Preparing harvest items.')}
                        className="rounded-lg bg-[#14532D] px-3 py-1.5 font-medium text-white hover:bg-[#0F3F22]"
                      >
                        Start Preparing
                      </button>
                    )}
                    {tab === 'selling' && order.status === 'preparing' && (
                      <button
                        type="button"
                        onClick={() =>
                          runTransition(order, isPickup ? 'ready_for_pickup' : 'out_for_delivery')
                        }
                        className="rounded-lg bg-[#14532D] px-3 py-1.5 font-medium text-white hover:bg-[#0F3F22]"
                      >
                        {isPickup ? 'Ready for Pickup' : 'Out for Delivery'}
                      </button>
                    )}
                    {tab === 'buying' && !['cancelled', 'completed', 'disputed'].includes(order.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          setDisputeOrder(order);
                          setReasonText('');
                        }}
                        className="rounded-lg border border-[#9A3412]/35 px-3 py-1.5 font-medium text-[#9A3412]"
                      >
                        Report Issue
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(disputeOrder)}
        title={`Report issue — ${disputeOrder?.orderCode}`}
        onClose={() => setDisputeOrder(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#4E5D53]">
            Explain the problem so the seller and AgriGo administrator can review this order.
          </p>
          <textarea
            rows={3}
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            placeholder="Describe missing items, quality concern, or delay..."
            className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={reasonText.trim().length < 4}
            onClick={async () => {
              if (!disputeOrder) return;
              await runTransition(disputeOrder, 'disputed', reasonText.trim().slice(0, 800));
              setDisputeOrder(null);
            }}
            className="rounded-lg bg-[#9A3412] px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Submit Dispute
          </button>
        </div>
      </Modal>
    </div>
  );
};
