import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { calculateOrderTotals, formatInr, formatModelLabel } from '../utils/pricing';
import { ResilientImage } from '../components/ResilientImage';

export function CartPage() {
  const { t, cartItems, updateCartQty, removeFromCart, pricingConfig, navigate } = useApp();
  const totals = calculateOrderTotals(cartItems, pricingConfig);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-zinc-800 pb-6 flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold text-white">
          {t.cart.title} ({totals.itemCount})
        </h1>
        <button
          type="button"
          onClick={() => navigate('/store')}
          className="text-xs font-semibold text-[#3B82F6] hover:text-blue-300"
        >
          {t.cart.continueShopping}
        </button>
      </div>

      {cartItems.length === 0 ? (
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-12 text-center space-y-4">
          <ShoppingBag className="w-10 h-10 text-zinc-500 mx-auto" />
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-white">{t.cart.empty}</h2>
            <p className="text-sm text-zinc-400">{t.cart.emptySub}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/studio')}
              className="px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
            >
              Launch Design Studio
            </button>
            <button
              type="button"
              onClick={() => navigate('/store')}
              className="px-5 py-2.5 bg-[#09090B] border border-zinc-700 hover:border-zinc-600 text-zinc-200 text-xs font-semibold rounded-lg"
            >
              {t.cart.continueShopping}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            {cartItems.map((item) => (
              <div
                key={item.id}
                className="bg-[#121216] border border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <div className="w-16 h-22 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-800 shrink-0">
                    <ResilientImage
                      src={item.previewImage}
                      alt={item.title}
                      fallbackTitle={item.brand}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-semibold text-white">
                      {item.title}
                    </h2>
                    <p className="text-xs text-zinc-400">
                      {formatModelLabel(item.brand, item.modelName)} · {item.finish}
                    </p>
                    <p className="font-mono-num text-sm font-semibold text-zinc-200">
                      {formatInr(item.unitPriceInr)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="inline-flex items-center border border-zinc-700 rounded-lg bg-[#09090B]">
                    <button
                      type="button"
                      aria-label={`Decrease quantity for ${item.title}`}
                      onClick={() => updateCartQty(item.id, -1)}
                      className="px-3 py-1.5 text-sm text-zinc-300 hover:text-white"
                    >
                      −
                    </button>
                    <span className="px-3 py-1.5 font-mono-num text-xs text-white">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase quantity for ${item.title}`}
                      onClick={() => updateCartQty(item.id, 1)}
                      className="px-3 py-1.5 text-sm text-zinc-300 hover:text-white"
                    >
                      +
                    </button>
                  </div>

                  <span className="font-mono-num text-sm font-bold text-white min-w-[72px] text-right">
                    {formatInr(item.unitPriceInr * item.quantity)}
                  </span>

                  <button
                    type="button"
                    aria-label={`Remove ${item.title}`}
                    onClick={() => removeFromCart(item.id)}
                    className="p-2 text-zinc-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold text-white">Order Summary</h2>
            <div className="space-y-2.5 text-sm border-y border-zinc-800 py-4">
              <div className="flex justify-between text-zinc-400">
                <span>{t.cart.subtotal}</span>
                <span className="font-mono-num text-white">{formatInr(totals.subtotalInr)}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>{t.cart.shipping}</span>
                <span className="font-mono-num text-white">
                  {totals.shippingInr === 0 ? t.cart.free : formatInr(totals.shippingInr)}
                </span>
              </div>
              {totals.shippingInr > 0 && (
                <p className="text-xs text-zinc-500">
                  Add {formatInr(pricingConfig.freeShippingThresholdInr - totals.subtotalInr)} more
                  for free pan-India delivery.
                </p>
              )}
            </div>
            <div className="flex justify-between items-baseline">
              <span className="text-sm font-semibold text-white">{t.cart.total}</span>
              <span className="font-mono-num text-2xl font-bold text-white">
                {formatInr(totals.totalInr)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg transition-colors"
            >
              <span>{t.cart.checkout}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}
