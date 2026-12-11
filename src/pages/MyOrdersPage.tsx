import { PackageCheck } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatInr } from '../utils/pricing';
import type { OrderStatus } from '../types/domain';

const STATUS_STEPS: OrderStatus[] = ['placed', 'verified', 'printing', 'shipped', 'delivered'];

export function MyOrdersPage() {
  const { t, user, myOrders, refreshUserData, navigate, notify } = useApp();

  if (!user) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-white">{t.orders.title}</h1>
        <p className="text-sm text-zinc-400">Sign in to track your orders and print fulfillment.</p>
        <button
          type="button"
          onClick={() => navigate('/auth')}
          className="px-5 py-2.5 bg-[#2563EB] text-white text-xs font-semibold rounded-lg"
        >
          {t.nav.signIn}
        </button>
      </main>
    );
  }

  const handleCancelUnpaid = async (orderId: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        orderStatus: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      await refreshUserData();
      notify('Order cancelled.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-zinc-800 pb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold text-white">{t.orders.title}</h1>
        <button
          type="button"
          onClick={() => navigate('/store')}
          className="text-xs font-semibold text-[#3B82F6] hover:text-blue-300"
        >
          Browse Store
        </button>
      </div>

      {myOrders.length === 0 ? (
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-12 text-center space-y-4">
          <PackageCheck className="w-10 h-10 text-zinc-500 mx-auto" />
          <p className="text-sm text-zinc-400">{t.orders.empty}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {myOrders.map((order) => {
            const currentIdx = STATUS_STEPS.indexOf(order.orderStatus);
            return (
              <div
                key={order.id}
                className="bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <span className="font-mono-num text-white font-semibold">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Payment:{' '}
                        <strong
                          className={
                            order.paymentStatus === 'paid' ? 'text-emerald-400' : 'text-amber-400'
                          }
                        >
                          {order.paymentStatus.toUpperCase()}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Status: {order.orderStatus.toUpperCase()}</span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      Deliver to: {order.customerName}, {order.city}, {order.state} - {order.pincode}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono-num text-xl font-bold text-white">
                      {formatInr(order.totalInr)}
                    </p>
                    {order.trackingCode && (
                      <p className="font-mono-num text-xs text-[#3B82F6]">
                        AWB: {order.trackingCode}
                      </p>
                    )}
                  </div>
                </div>

                {/* Progress Timeline */}
                {order.orderStatus !== 'cancelled' && (
                  <div className="grid grid-cols-5 gap-2">
                    {STATUS_STEPS.map((step, idx) => {
                      const reached = idx <= currentIdx;
                      return (
                        <div key={step} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full ${
                              reached ? 'bg-[#2563EB]' : 'bg-zinc-800'
                            }`}
                          />
                          <p
                            className={`text-[11px] font-medium capitalize ${
                              reached ? 'text-white' : 'text-zinc-500'
                            }`}
                          >
                            {step}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-2 text-sm">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-zinc-300">
                      <span>
                        {item.title} ({item.brand} {item.modelName} · {item.finish}) ×{' '}
                        {item.quantity}
                      </span>
                      <span className="font-mono-num">
                        {formatInr(item.unitPriceInr * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {order.paymentStatus === 'pending' && order.orderStatus === 'placed' && (
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleCancelUnpaid(order.id)}
                      className="px-3.5 py-1.5 text-xs font-medium text-rose-300 border border-rose-800/60 hover:bg-rose-950/40 rounded-lg"
                    >
                      Cancel Unpaid Order
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
