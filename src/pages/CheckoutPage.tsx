import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  calculateOrderTotals,
  formatInr,
  formatModelLabel,
  isValidIndianPhone,
  isValidIndianPincode,
} from '../utils/pricing';

interface RazorpayHandlerResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function CheckoutPage() {
  const {
    t,
    user,
    userPrivate,
    cartItems,
    pricingConfig,
    clearCart,
    refreshUserData,
    navigate,
    notify,
  } = useApp();

  const totals = calculateOrderTotals(cartItems, pricingConfig);

  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState(userPrivate?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(userPrivate?.defaultAddress || '');
  const [city, setCity] = useState(userPrivate?.city || 'Chennai');
  const [stateName, setStateName] = useState(userPrivate?.state || 'Tamil Nadu');
  const [pincode, setPincode] = useState(userPrivate?.pincode || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  // Sandbox confirmation modal state (only shown when RAZORPAY_KEY_ID isn't set on server)
  const [sandboxModal, setSandboxModal] = useState<{
    orderId: string;
    orderNumber: string;
    razorpayOrderId: string;
    checkoutToken: string;
    amountInr: number;
  } | null>(null);

  const [completedOrder, setCompletedOrder] = useState<{
    orderNumber: string;
    paymentId: string;
    totalInr: number;
  } | null>(null);

  if (completedOrder) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-8 text-center space-y-5">
          <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-white">
              Order {completedOrder.orderNumber} Confirmed
            </h1>
            <p className="text-sm text-zinc-400">
              Payment verified on server ({completedOrder.paymentId}). Total paid:{' '}
              <strong className="font-mono-num text-white">
                {formatInr(completedOrder.totalInr)}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/my-orders')}
              className="px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
            >
              Track Order Status
            </button>
            <button
              type="button"
              onClick={() => navigate('/store')}
              className="px-5 py-2.5 bg-[#09090B] border border-zinc-700 text-zinc-200 text-xs font-semibold rounded-lg"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (cartItems.length === 0) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-zinc-400 text-sm">Your cart is empty. Add a case before checking out.</p>
        <button
          type="button"
          onClick={() => navigate('/store')}
          className="px-5 py-2.5 bg-[#2563EB] text-white text-xs font-semibold rounded-lg"
        >
          Browse Store
        </button>
      </main>
    );
  }

  const finalizeVerifiedPayment = async (
    orderId: string,
    orderNumber: string,
    verifyPayload: Record<string, unknown>,
    idToken: string,
  ) => {
    const verifyRes = await fetch('/api/payments/razorpay/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        orderId,
        amountInr: totals.totalInr,
        ...verifyPayload,
      }),
    });

    const verifyData = (await verifyRes.json()) as {
      verified?: boolean;
      paymentId?: string;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      paymentProof?: string;
      error?: string;
    };

    if (
      !verifyRes.ok ||
      !verifyData.verified ||
      !verifyData.paymentId ||
      !verifyData.paymentProof ||
      !verifyData.razorpayOrderId ||
      !verifyData.razorpayPaymentId
    ) {
      throw new Error(verifyData.error || 'Server payment verification failed.');
    }

    if (!user) throw new Error('User session expired.');

    // Atomic batch: create verified payment ledger entry + mark order paid & verified
    const batch = writeBatch(db);
    batch.set(doc(db, 'payments', verifyData.paymentId), {
      id: verifyData.paymentId,
      ownerId: user.uid,
      orderId,
      razorpayOrderId: verifyData.razorpayOrderId,
      razorpayPaymentId: verifyData.razorpayPaymentId,
      paymentProof: verifyData.paymentProof,
      amountInr: totals.totalInr,
      currency: 'INR',
      status: 'verified',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', orderId), {
      paymentStatus: 'paid',
      orderStatus: 'verified',
      paymentId: verifyData.paymentId,
      razorpayOrderId: verifyData.razorpayOrderId,
      razorpayPaymentId: verifyData.razorpayPaymentId,
      paymentProof: verifyData.paymentProof,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
    }

    clearCart();
    await refreshUserData();
    setSandboxModal(null);
    setCompletedOrder({
      orderNumber,
      paymentId: verifyData.razorpayPaymentId,
      totalInr: totals.totalInr,
    });
    notify(`Order ${orderNumber} paid and verified!`, 'success');
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      notify('Please sign in with Google to place and track your order.', 'info');
      navigate('/auth');
      return;
    }

    if (customerName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidIndianPhone(customerPhone)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (shippingAddress.trim().length < 5) {
      setErrorMsg('Please enter a complete delivery street address.');
      return;
    }
    if (city.trim().length < 2 || stateName.trim().length < 2) {
      setErrorMsg('Please enter both city and state.');
      return;
    }
    if (!isValidIndianPincode(pincode)) {
      setErrorMsg('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    setProcessing(true);
    try {
      const idToken = await user.getIdToken();
      const orderId = `ord_${Date.now()}`;
      const orderNumber = `RCS-${String(Date.now()).slice(-6)}`;

      const sanitizedItems = cartItems.slice(0, 20).map((item) => ({
        id: item.id,
        title: item.title.slice(0, 120),
        brand: item.brand,
        modelId: item.modelId,
        modelName: item.modelName,
        finish: item.finish,
        unitPriceInr: item.unitPriceInr,
        quantity: item.quantity,
      }));

      // 1. Create pending order in Firestore first
      try {
        await setDoc(doc(db, 'orders', orderId), {
          id: orderId,
          ownerId: user.uid,
          orderNumber,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          shippingAddress: shippingAddress.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pincode: pincode.trim(),
          items: sanitizedItems,
          subtotalInr: totals.subtotalInr,
          shippingInr: totals.shippingInr,
          totalInr: totals.totalInr,
          currency: 'INR',
          paymentStatus: 'pending',
          orderStatus: 'placed',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }

      // 2. Ask backend to create Razorpay order
      const createRes = await fetch('/api/payments/razorpay/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          amountInr: totals.totalInr,
          receipt: orderNumber,
        }),
      });
      const createData = (await createRes.json()) as {
        mode?: 'razorpay' | 'sandbox';
        keyId?: string | null;
        razorpayOrderId?: string;
        amountPaise?: number;
        checkoutToken?: string;
        error?: string;
      };

      if (!createRes.ok || !createData.razorpayOrderId) {
        throw new Error(createData.error || 'Could not initiate Razorpay order.');
      }

      if (createData.mode === 'razorpay' && createData.keyId && window.Razorpay) {
        const rzp = new window.Razorpay({
          key: createData.keyId,
          amount: createData.amountPaise,
          currency: 'INR',
          name: 'RAJA CASE STUDIO',
          description: `Order ${orderNumber}`,
          order_id: createData.razorpayOrderId,
          prefill: {
            name: customerName.trim(),
            email: user.email || '',
            contact: customerPhone.trim(),
          },
          theme: { color: '#2563EB' },
          handler: async (response: RazorpayHandlerResponse) => {
            try {
              await finalizeVerifiedPayment(orderId, orderNumber, { ...response }, idToken);
            } catch (err: unknown) {
              setErrorMsg(err instanceof Error ? err.message : 'Payment verification failed.');
            } finally {
              setProcessing(false);
            }
          },
          modal: {
            ondismiss: () => {
              setProcessing(false);
              notify('Payment cancelled. Your unpaid order is saved in My Orders.', 'info');
            },
          },
        });
        rzp.open();
      } else {
        // Server-signed Sandbox verification sheet when live Razorpay keys aren't set in Secrets
        setSandboxModal({
          orderId,
          orderNumber,
          razorpayOrderId: createData.razorpayOrderId,
          checkoutToken: createData.checkoutToken || '',
          amountInr: totals.totalInr,
        });
        setProcessing(false);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout error.');
      setProcessing(false);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-zinc-800 pb-6 space-y-1">
        <h1 className="font-display text-3xl font-bold text-white">{t.checkout.title}</h1>
        <p className="text-xs text-zinc-400 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#3B82F6]" />
          <span>{t.checkout.verifiedNote}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleCheckoutSubmit}
          className="lg:col-span-7 bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-5"
        >
          <h2 className="font-display text-lg font-semibold text-white">
            {t.checkout.shippingTitle}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="chk-name" className="text-xs font-medium text-zinc-300">
                {t.checkout.fullName}
              </label>
              <input
                id="chk-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="chk-phone" className="text-xs font-medium text-zinc-300">
                {t.checkout.phone}
              </label>
              <input
                id="chk-phone"
                type="tel"
                required
                placeholder="9840012345"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="chk-address" className="text-xs font-medium text-zinc-300">
              {t.checkout.address}
            </label>
            <textarea
              id="chk-address"
              rows={2}
              required
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="chk-city" className="text-xs font-medium text-zinc-300">
                {t.checkout.city}
              </label>
              <input
                id="chk-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="chk-state" className="text-xs font-medium text-zinc-300">
                {t.checkout.state}
              </label>
              <input
                id="chk-state"
                type="text"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="chk-pin" className="text-xs font-medium text-zinc-300">
                {t.checkout.pincode}
              </label>
              <input
                id="chk-pin"
                type="text"
                required
                placeholder="600001"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white font-mono-num focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-800/80 flex items-center gap-2 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={processing}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-zinc-800 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            <Lock className="w-4 h-4" />
            <span>
              {processing
                ? 'Initiating Razorpay...'
                : `${t.checkout.payNow} · ${formatInr(totals.totalInr)}`}
            </span>
          </button>
        </form>

        <aside className="lg:col-span-5 bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">
            {t.checkout.orderSummary}
          </h2>
          <div className="divide-y divide-zinc-800">
            {cartItems.map((item) => (
              <div key={item.id} className="py-3 flex justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium text-white">
                    {item.title} × {item.quantity}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {formatModelLabel(item.brand, item.modelName)} · {item.finish}
                  </p>
                </div>
                <span className="font-mono-num text-white shrink-0">
                  {formatInr(item.unitPriceInr * item.quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="border-t border-zinc-800 pt-4 space-y-2 text-sm">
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
            <div className="flex justify-between pt-2 border-t border-zinc-800 font-semibold text-white">
              <span>{t.cart.total}</span>
              <span className="font-mono-num text-xl">{formatInr(totals.totalInr)}</span>
            </div>
          </div>
        </aside>
      </div>

      {/* Razorpay Server-Signed Test Verification Dialog (when RAZORPAY_KEY_ID is not yet configured) */}
      {sandboxModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Razorpay Test Payment Verification"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#121216] border border-zinc-700 rounded-xl p-6 space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#3B82F6]">Razorpay Test Mode</p>
              <h2 className="font-display text-xl font-bold text-white">
                Complete Payment Verification
              </h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Live Razorpay API keys are not configured in Secrets yet. Confirming here executes
                the full server-side HMAC signature verification for Order {sandboxModal.orderNumber}.
              </p>
            </div>
            <div className="bg-[#09090B] border border-zinc-800 rounded-lg p-3.5 text-xs space-y-1 font-mono-num text-zinc-300">
              <p>Order ID: {sandboxModal.razorpayOrderId}</p>
              <p>Amount: {formatInr(sandboxModal.amountInr)}</p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSandboxModal(null)}
                className="flex-1 py-2.5 px-4 bg-[#09090B] border border-zinc-700 text-zinc-300 text-xs font-semibold rounded-lg"
              >
                Cancel (Keep Unpaid)
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!user) return;
                  setProcessing(true);
                  try {
                    const idToken = await user.getIdToken();
                    await finalizeVerifiedPayment(
                      sandboxModal.orderId,
                      sandboxModal.orderNumber,
                      {
                        mode: 'sandbox',
                        razorpay_order_id: sandboxModal.razorpayOrderId,
                        checkoutToken: sandboxModal.checkoutToken,
                      },
                      idToken,
                    );
                  } catch (err: unknown) {
                    setErrorMsg(
                      err instanceof Error ? err.message : 'Verification error.',
                    );
                    setSandboxModal(null);
                  } finally {
                    setProcessing(false);
                  }
                }}
                className="flex-1 py-2.5 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
              >
                Verify &amp; Pay {formatInr(sandboxModal.amountInr)}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
