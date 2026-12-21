import React, { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowRight,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Store,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { formatPHP } from '../lib/constants';
import type { CartItem, Product } from '../lib/types';
import { ResilientImage } from '../components/ui/Primitives';
import { EmptyState } from '../components/shared/States';

interface LineCheck {
  unavailable: boolean;
  reason?: string;
  priceChanged: boolean;
  livePrice?: number;
  liveQty?: number;
  liveMinQty?: number;
  stockChanged: boolean;
  belowMin: boolean;
  selfListing: boolean;
  notConfirmedStock: boolean;
}

export const CartPage: React.FC<{
  onNavigate: (path: string) => void;
}> = ({ onNavigate }) => {
  const { firebaseUser, cart, updateCartQty, removeFromCart, replaceCart } = useAuth();
  const [checks, setChecks] = useState<Record<string, LineCheck>>({});
  const [validating, setValidating] = useState(false);

  const revalidateCart = async (items: CartItem[] = cart) => {
    if (items.length === 0) {
      setChecks({});
      return;
    }
    setValidating(true);
    try {
      const next: Record<string, LineCheck> = {};
      await Promise.all(
        items.map(async (item) => {
          try {
            const snap = await getDoc(doc(db, 'products', item.productId));
            if (!snap.exists()) {
              next[item.productId] = {
                unavailable: true,
                reason: 'This product was removed or unpublished by the farmer.',
                priceChanged: false,
                stockChanged: false,
                belowMin: false,
                selfListing: false,
                notConfirmedStock: false,
              };
              return;
            }
            const live = snap.data() as Omit<Product, 'id'>;
            const selfListing = Boolean(firebaseUser && live.sellerId === firebaseUser.uid);
            const unavailable = live.status !== 'active';
            const notConfirmedStock = live.harvestStatus !== 'available_now';
            const priceChanged = Math.abs(Number(live.price) - Number(item.price)) > 0.001;
            const stockChanged = item.quantity > Number(live.availableQty ?? 0);
            const belowMin = item.quantity < Number(live.minOrderQty ?? 1);

            next[item.productId] = {
              unavailable,
              reason: unavailable
                ? live.status === 'sold_out'
                  ? 'Currently sold out.'
                  : 'This listing is currently unavailable.'
                : notConfirmedStock
                ? 'Upcoming harvest — not confirmed stock for checkout. Use Send Inquiry instead.'
                : selfListing
                ? 'You cannot purchase your own farm listing.'
                : undefined,
              priceChanged,
              livePrice: Number(live.price),
              liveQty: Number(live.availableQty ?? 0),
              liveMinQty: Math.max(1, Number(live.minOrderQty ?? 1)),
              stockChanged,
              belowMin,
              selfListing,
              notConfirmedStock,
            };
          } catch {
            next[item.productId] = {
              unavailable: true,
              reason: 'Could not verify this listing (may be unpublished or draft).',
              priceChanged: false,
              stockChanged: false,
              belowMin: false,
              selfListing: false,
              notConfirmedStock: false,
            };
          }
        })
      );
      setChecks(next);
    } finally {
      setValidating(false);
    }
  };

  useEffect(() => {
    revalidateCart(cart);
  }, [cart.length, firebaseUser?.uid]);

  const groups = useMemo(() => {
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

  const totalQty = cart.reduce((s, it) => s + it.quantity, 0);
  const subtotal = cart.reduce((s, it) => s + it.price * it.quantity, 0);

  const blockingIssues = cart.filter((it) => {
    const c = checks[it.productId];
    if (!c) return false;
    return c.unavailable || c.stockChanged || c.belowMin || c.selfListing || c.notConfirmedStock || c.priceChanged;
  });

  const applyLiveUpdate = (productId: string) => {
    const c = checks[productId];
    if (!c) return;
    const updated = cart.map((it) => {
      if (it.productId !== productId) return it;
      const liveQty = c.liveQty ?? it.availableQty;
      const liveMin = c.liveMinQty ?? it.minOrderQty;
      const clampedQty = Math.max(liveMin, Math.min(liveQty, it.quantity));
      return {
        ...it,
        price: c.livePrice ?? it.price,
        availableQty: liveQty,
        minOrderQty: liveMin,
        quantity: clampedQty,
      };
    });
    replaceCart(updated);
    setTimeout(() => revalidateCart(updated), 80);
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-5 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            Shopping Cart
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Items are grouped by farmer so each farm receives its own order. Final prices and stock are revalidated on the server during checkout.
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            disabled={validating}
            onClick={() => revalidateCart(cart)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E0E5DC] bg-white px-4 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#14532D] ${validating ? 'animate-spin' : ''}`} />
            {validating ? 'Checking live stock...' : 'Revalidate Stock & Prices'}
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <EmptyState
          title="Your AgriGo cart is empty"
          description="Browse confirmed, ready-to-order harvests from local Marinduque farmers and add them to your cart."
          actionLabel="Explore Marketplace"
          onAction={() => onNavigate('/marketplace')}
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Seller-grouped items */}
          <div className="space-y-5 lg:col-span-8">
            {groups.map((group) => {
              const groupSubtotal = group.items.reduce((s, it) => s + it.price * it.quantity, 0);
              return (
                <section
                  key={group.sellerId}
                  className="overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0E5DC] bg-[#FAFAF5] px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Store className="h-4 w-4 text-[#14532D]" />
                      <button
                        type="button"
                        onClick={() => onNavigate(`/store/${group.sellerId}`)}
                        className="text-sm font-semibold text-[#142119] hover:text-[#14532D] hover:underline"
                      >
                        {group.farmName || group.sellerName}
                      </button>
                      <span className="text-xs text-[#4E5D53]">· {group.municipality}</span>
                    </div>
                    <span className="font-mono text-xs font-medium text-[#142119] tabular-nums">
                      Seller subtotal: {formatPHP(groupSubtotal)}
                    </span>
                  </div>

                  <div className="divide-y divide-[#E0E5DC]">
                    {group.items.map((item) => {
                      const c = checks[item.productId];
                      const hasIssue = Boolean(
                        c && (c.unavailable || c.stockChanged || c.belowMin || c.selfListing || c.notConfirmedStock || c.priceChanged)
                      );
                      return (
                        <div key={item.productId} className="p-5">
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                            <button
                              type="button"
                              onClick={() => onNavigate(`/product/${item.productId}`)}
                              className="h-24 w-28 shrink-0 overflow-hidden rounded-xl border border-[#E0E5DC] bg-[#FAFAF5]"
                            >
                              <ResilientImage
                                mediaId={item.imageId}
                                allowCategoryFallback={false}
                                alt={item.title}
                                aspectClass="h-full w-full"
                              />
                            </button>

                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => onNavigate(`/product/${item.productId}`)}
                                    className="text-left text-base font-semibold text-[#142119] hover:text-[#14532D] hover:underline"
                                  >
                                    {item.title}
                                  </button>
                                  <p className="mt-0.5 text-xs text-[#4E5D53]">
                                    {formatPHP(item.price)} / {item.unit} · Min order {item.minOrderQty} {item.unit} ·{' '}
                                    {item.availableQty} available
                                  </p>
                                </div>
                                <p className="font-mono text-base font-semibold text-[#14532D] tabular-nums whitespace-nowrap">
                                  {formatPHP(item.price * item.quantity)}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <div className="inline-flex items-center gap-2 rounded-lg border border-[#E0E5DC] bg-[#FAFAF5] p-1">
                                  <button
                                    type="button"
                                    aria-label="Decrease quantity"
                                    onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                                    disabled={item.quantity <= item.minOrderQty}
                                    className="rounded p-1 text-[#142119] hover:bg-white disabled:opacity-40"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <span className="min-w-[2.5rem] text-center font-mono text-sm font-medium text-[#142119] tabular-nums">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label="Increase quantity"
                                    onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                                    disabled={item.quantity >= item.availableQty}
                                    className="rounded p-1 text-[#142119] hover:bg-white disabled:opacity-40"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => removeFromCart(item.productId)}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9B2C2C] hover:underline"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Remove
                                </button>
                              </div>

                              {hasIssue && c && (
                                <div className="mt-2 space-y-1.5 rounded-xl border border-[#EAB308]/45 bg-[#FEFCE8] p-3 text-xs text-[#713F12]">
                                  <p className="flex items-start gap-2 font-medium">
                                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A3412]" />
                                    <span>
                                      {c.reason
                                        ? c.reason
                                        : c.priceChanged
                                        ? `Price changed from ${formatPHP(item.price)} to ${formatPHP(c.livePrice ?? item.price)} / ${item.unit}.`
                                        : c.stockChanged
                                        ? `Only ${c.liveQty} ${item.unit} currently available (you have ${item.quantity}).`
                                        : c.belowMin
                                        ? `Minimum order is now ${c.liveMinQty} ${item.unit}.`
                                        : 'Please review this item.'}
                                    </span>
                                  </p>
                                  {!c.unavailable && !c.selfListing && !c.notConfirmedStock && (
                                    <button
                                      type="button"
                                      onClick={() => applyLiveUpdate(item.productId)}
                                      className="rounded-md bg-[#14532D] px-3 py-1 text-[11px] font-medium text-white hover:bg-[#0F3F22]"
                                    >
                                      Apply live price &amp; stock
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Summary Sidebar */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-5">
              <div className="flex items-center gap-2 border-b border-[#E0E5DC] pb-3">
                <ShoppingBag className="h-4 w-4 text-[#14532D]" />
                <h2 className="text-lg font-semibold text-[#142119]">Order Summary</h2>
              </div>

              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between text-[#4E5D53]">
                  <dt>Farms / seller orders</dt>
                  <dd className="font-mono font-medium text-[#142119] tabular-nums">{groups.length}</dd>
                </div>
                <div className="flex justify-between text-[#4E5D53]">
                  <dt>Total items (units)</dt>
                  <dd className="font-mono font-medium text-[#142119] tabular-nums">{totalQty}</dd>
                </div>
                <div className="flex justify-between border-t border-[#E0E5DC] pt-3 text-base font-semibold text-[#142119]">
                  <dt>Estimated subtotal</dt>
                  <dd className="font-mono tabular-nums">{formatPHP(subtotal)}</dd>
                </div>
              </dl>

              <p className="text-xs leading-relaxed text-[#4E5D53]">
                Delivery fees depend on your chosen delivery method and municipality on the next step. All prices and inventory are revalidated on the server before creating orders.
              </p>

              {blockingIssues.length > 0 && (
                <div className="rounded-xl border border-[#9B2C2C]/30 bg-[#FFF5F5] p-3 text-xs text-[#9B2C2C]">
                  Please resolve {blockingIssues.length} item notice{blockingIssues.length > 1 ? 's' : ''} before proceeding to checkout.
                </div>
              )}

              <button
                type="button"
                disabled={blockingIssues.length > 0 || validating}
                onClick={() => onNavigate(firebaseUser ? '/checkout' : '/login')}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#14532D] px-5 py-3 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
              >
                {firebaseUser ? 'Proceed to Checkout' : 'Sign in to Checkout'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/marketplace')}
                className="w-full rounded-lg border border-[#E0E5DC] py-2.5 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
              >
                Continue Browsing Marketplace
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
