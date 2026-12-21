import { auth } from './firebase';
import type { DeliveryMethod, OrderStatus } from './types';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export interface ServerCapabilities {
  serverTransactionsReady: boolean;
  message: string;
}

export async function fetchOrderCapabilities(): Promise<ServerCapabilities> {
  try {
    const res = await fetch('/api/orders/capabilities');
    const data = await res.json();
    return {
      serverTransactionsReady: Boolean(data?.serverTransactionsReady),
      message: String(data?.message || ''),
    };
  } catch {
    return {
      serverTransactionsReady: false,
      message: 'Unable to reach the order server right now.',
    };
  }
}

export interface CheckoutPayload {
  idempotencyKey: string;
  items: { productId: string; quantity: number }[];
  deliveryMethod: DeliveryMethod;
  paymentMethod: 'cod' | 'agreed_offline';
  deliveryDetails: {
    buyerName: string;
    contactPhone: string;
    municipality: string;
    barangay: string;
    addressLine: string;
    instructions?: string;
  };
}

export interface CheckoutResult {
  checkoutGroupId: string;
  groupRefCode: string;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  deliveryMethod: DeliveryMethod;
  paymentMethod: 'cod' | 'agreed_offline';
  deduplicated: boolean;
  orders: {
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
  }[];
}

export async function submitServerCheckout(payload: CheckoutPayload): Promise<CheckoutResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/orders/checkout', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Unable to complete checkout.');
  }
  return data as CheckoutResult;
}

export async function updateServerOrderStatus(
  orderId: string,
  status: OrderStatus,
  reason?: string
): Promise<{ orderId: string; status: string; orderCode: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ status, reason: reason || '' }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Unable to update order status.');
  }
  return data;
}

export async function updateServerOrderPayment(
  orderId: string,
  payload: {
    action: 'submit_evidence' | 'confirm_paid' | 'mark_failed' | 'refund' | 'partial_refund';
    note?: string;
    evidenceReference?: string;
    evidenceDataUrl?: string;
    refundAmount?: number;
  }
): Promise<{ orderId: string; paymentStatus: string; paymentId: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/payment`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Unable to update payment record.');
  }
  return data;
}

export async function fetchAdminOrderSummary(): Promise<{
  counts: Record<string, number>;
  values: { completedValue: number; pendingValue: number; totalCommission: number };
  payments: { totalRecords: number; paidCount: number; submittedCount: number; refundedCount: number };
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/orders/admin/summary', { headers });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Unable to load admin order summary.');
  }
  return data;
}
