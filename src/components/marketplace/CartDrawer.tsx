import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { calculateOrderTotals, formatCurrency } from '../../lib/economics';
import type { CurrencyCode, DigitalProduct, UserProfile } from '../../types/index';

interface GatewayInfo {
  id: 'sandbox_webhook' | 'paystack' | 'flutterwave' | 'stripe';
  label: string;
  regionNote: string;
  currencies: CurrencyCode[];
  configured: boolean;
  mode: 'test' | 'live_ready' | 'not_configured';
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: DigitalProduct[];
  currency: CurrencyCode;
  gateways: GatewayInfo[];
  user: UserProfile | null;
  token: string | null;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  onRequireAuth: () => void;
  onOrderFulfilled: () => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  currency,
  gateways,
  user,
  token,
  onRemoveItem,
  onClearCart,
  onRequireAuth,
  onOrderFulfilled,
}: CartDrawerProps) {
  const [gateway, setGateway] = useState<'sandbox_webhook' | 'paystack' | 'flutterwave' | 'stripe'>(
    'sandbox_webhook',
  );
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedRef, setCompletedRef] = useState<string | null>(null);

  if (!open) return null;

  const totals = calculateOrderTotals(items, currency);

  const handleCheckout = async () => {
    if (!token || !user) {
      onRequireAuth();
      return;
    }
    setError(null);
    setProcessing(true);
    try {
      const init = await apiRequest<{
        orderId: string;
        providerReference: string;
        checkoutMode: 'sandbox_webhook' | 'hosted_redirect';
        redirectUrl?: string;
        sandboxSignedPayload?: { rawBody: string; signature: string };
      }>('/api/checkout/initiate', {
        method: 'POST',
        token,
        body: {
          productIds: items.map((i) => i.id),
          currency,
          gateway,
        },
      });

      if (init.checkoutMode === 'hosted_redirect' && init.redirectUrl) {
        window.location.href = init.redirectUrl;
        return;
      }

      if (init.sandboxSignedPayload) {
        // Verify server-signed webhook as source of truth before unlocking downloads
        const resp = await fetch('/api/webhooks/payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-tai-signature': init.sandboxSignedPayload.signature,
          },
          body: JSON.stringify({ rawBody: init.sandboxSignedPayload.rawBody }),
        });
        if (!resp.ok) {
          throw new Error('Webhook signature verification failed.');
        }
        setCompletedRef(init.providerReference);
        onClearCart();
        onOrderFulfilled();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag & Checkout"
    >
      <div className="w-full max-w-md bg-[#F8F6EF] text-[#0E0E0E] h-full flex flex-col border-l border-[#D4AF7C]/35 shadow-2xl">
        <div className="bg-[#0E0E0E] text-[#F8F6EF] px-6 py-5 flex items-center justify-between border-b border-[#D4AF7C]/25">
          <div>
            <h2 className="font-editorial text-xl">Your Studio Bag</h2>
            <p className="text-xs text-[#D4AF7C]">{totals.itemCount} digital item(s)</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCompletedRef(null);
              onClose();
            }}
            aria-label="Close bag"
            className="p-1 text-[#F8F6EF]/70 hover:text-[#F8F6EF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {completedRef ? (
            <div className="p-6 bg-white border border-[#16A34A]/30 rounded-sm space-y-4">
              <div className="flex items-center gap-2 text-[#15803D]">
                <CheckCircle2 className="w-5 h-5" />
                <span className="text-xs font-medium uppercase tracking-wider">
                  Webhook Verified · Order Fulfilled
                </span>
              </div>
              <h3 className="font-editorial text-2xl">Digital Library Unlocked</h3>
              <p className="text-sm text-[#6B5B4E]">
                Reference <span className="font-mono text-[#0E0E0E]">{completedRef}</span> has been
                verified server-side and your digital downloads are ready in your Library.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCompletedRef(null);
                  onClose();
                }}
                className="w-full py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
              >
                Continue to Library
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#6B5B4E]">
              Your shopping bag is currently empty.
            </div>
          ) : (
            <>
              <ul className="divide-y divide-[#6B5B4E]/20">
                {items.map((item) => (
                  <li key={item.id} className="py-4 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-editorial text-base text-[#0E0E0E]">{item.title}</p>
                      <p className="text-xs text-[#6B5B4E]">{item.format}</p>
                      <p className="font-mono text-xs tabular-nums text-[#0E0E0E]">
                        {formatCurrency(
                          currency === 'NGN' ? item.priceNgn : item.priceUsd,
                          currency,
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="p-1.5 text-[#6B5B4E] hover:text-[#DC2626]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>

              <div className="space-y-3 pt-4 border-t border-[#6B5B4E]/20">
                <p className="text-xs font-medium tracking-wider uppercase text-[#6B5B4E]">
                  Payment Gateway Adapter
                </p>
                <div className="space-y-2">
                  {gateways.map((gw) => (
                    <label
                      key={gw.id}
                      className={`block p-3 border rounded-sm cursor-pointer transition-colors ${
                        gateway === gw.id
                          ? 'bg-white border-[#0E0E0E]'
                          : 'bg-white/60 border-[#6B5B4E]/20 hover:border-[#6B5B4E]/45'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="payment-gateway"
                          value={gw.id}
                          checked={gateway === gw.id}
                          onChange={() => setGateway(gw.id)}
                          className="mt-1 accent-[#0E0E0E]"
                        />
                        <div className="space-y-0.5 text-xs">
                          <p className="font-medium text-[#0E0E0E]">{gw.label}</p>
                          <p className="text-[#6B5B4E]">{gw.regionNote}</p>
                          <p className="font-mono text-[11px] text-[#6B5B4E]">
                            Status: {gw.configured ? (gw.mode === 'test' ? 'Test Mode Ready' : 'Live Key Configured') : 'Awaiting API Key'}
                          </p>
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {error && (
            <div className="p-3 text-xs bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#991B1B] rounded-sm">
              {error}
            </div>
          )}
        </div>

        {items.length > 0 && !completedRef && (
          <div className="p-6 bg-white border-t border-[#6B5B4E]/20 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6B5B4E]">Subtotal</span>
              <span className="font-mono text-xl font-medium tabular-nums">
                {formatCurrency(totals.subtotal, currency)}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#6B5B4E]">
              <ShieldCheck className="w-4 h-4 text-[#D4AF7C] shrink-0" />
              <span>Entitlements unlock strictly via verified server-side payment webhooks.</span>
            </div>
            <button
              type="button"
              onClick={handleCheckout}
              disabled={processing}
              className="w-full py-3 text-xs font-medium tracking-[0.16em] uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm hover:bg-[#0E0E0E]/90 disabled:opacity-50"
            >
              {!user
                ? 'Sign in to Complete Purchase'
                : processing
                  ? 'Verifying Payment...'
                  : 'Complete Checkout'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
