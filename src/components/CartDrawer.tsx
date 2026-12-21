import React from 'react';
import { ArrowRight, Minus, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatPHP } from '../lib/constants';
import { ResilientImage } from './ui/Primitives';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpenCartPage: () => void;
  onOpenCheckoutPage: () => void;
  onSignIn: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  onOpenCartPage,
  onOpenCheckoutPage,
  onSignIn,
}) => {
  const { firebaseUser, cart, updateCartQty, removeFromCart } = useAuth();

  if (!open) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const sellerCount = new Set(cart.map((it) => it.sellerId)).size;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#142119]/40" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E0E5DC] px-6 py-4">
          <h2 className="text-lg font-semibold text-[#142119]">
            Shopping Cart ({cart.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="rounded-lg p-1.5 text-[#4E5D53] hover:bg-[#FAFAF5]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {cart.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#4E5D53]">
              Your cart is empty. Browse fresh harvests in the marketplace to add items.
            </p>
          ) : (
            <div className="divide-y divide-[#E0E5DC]">
              {cart.map((item) => (
                <div key={item.productId} className="flex gap-3 py-3">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[#E0E5DC]">
                    <ResilientImage
                      mediaId={item.imageId}
                      allowCategoryFallback={false}
                      alt={item.title}
                      aspectClass="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-semibold text-[#142119]">{item.title}</h3>
                    <p className="text-xs text-[#4E5D53]">
                      {item.farmName || item.sellerName} · {formatPHP(item.price)}/{item.unit}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                          className="rounded border border-[#E0E5DC] p-1 hover:bg-[#FAFAF5]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                          className="rounded border border-[#E0E5DC] p-1 hover:bg-[#FAFAF5]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        className="text-[#4E5D53] hover:text-[#9B2C2C]"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="space-y-3 border-t border-[#E0E5DC] bg-[#FAFAF5] px-6 py-4">
            <dl className="space-y-1 text-xs">
              <div className="flex justify-between text-[#4E5D53]">
                <dt>Farms / seller orders</dt>
                <dd className="font-mono tabular-nums">{sellerCount}</dd>
              </div>
              <div className="flex justify-between text-sm font-semibold text-[#142119]">
                <dt>Estimated subtotal</dt>
                <dd className="font-mono tabular-nums">{formatPHP(subtotal)}</dd>
              </div>
            </dl>
            <p className="text-[11px] text-[#4E5D53]">
              Final prices, delivery fees, and stock are revalidated on the server during checkout.
            </p>
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (firebaseUser) onOpenCheckoutPage();
                  else onSignIn();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#14532D] py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22]"
              >
                {firebaseUser ? 'Proceed to Checkout' : 'Sign in to Checkout'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCartPage();
                }}
                className="w-full rounded-lg border border-[#E0E5DC] bg-white py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
              >
                View Full Cart &amp; Revalidate
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
