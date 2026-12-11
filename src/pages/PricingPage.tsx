import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Lock, Sparkles, Truck } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Subscription } from '../types/domain';
import { formatInr } from '../utils/pricing';

interface RazorpayHandlerResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export function PricingPage() {
  const {
    lang,
    t,
    user,
    userProfile,
    pricingConfig,
    navigate,
    notify,
  } = useApp();

  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [processingPlan, setProcessingPlan] = useState<string | null>(null);
  const [sandboxSubModal, setSandboxSubModal] = useState<{
    subId: string;
    planId: 'creator' | 'studio';
    credits: number;
    amountInr: number;
    razorpayOrderId: string;
    checkoutToken: string;
  } | null>(null);

  useEffect(() => {
    if (!user) {
      setSubscriptions([]);
      return;
    }
    void getDocs(
      query(collection(db, 'subscriptions'), where('ownerId', '==', user.uid), limit(10)),
    )
      .then((snap) => {
        setSubscriptions(snap.docs.map((d) => d.data() as Subscription));
      })
      .catch(() => {
        // non-blocking
      });
  }, [user]);

  const materialRates = [
    {
      id: 'matte',
      name: lang === 'ta' ? 'மேட் பாலிகார்பனேட்' : 'Matte Polycarbonate',
      price: pricingConfig.baseMatteInr,
      desc:
        lang === 'ta'
          ? 'கைரேகை படியாத மென்மையான பூச்சு மற்றும் 1.2மிமீ கேமரா பாதுகாப்பு.'
          : 'Anti-fingerprint velvety UV print with raised 1.2mm camera bezel protection.',
    },
    {
      id: 'glossy',
      name: lang === 'ta' ? 'கிளாஸி ஷைன்' : 'Glossy Hard Shell',
      price: pricingConfig.baseGlossyInr,
      desc:
        lang === 'ta'
          ? 'பிரகாசமான வண்ணத் துல்லியத்துடன் கூடிய இரட்டை அடுக்கு கவர்.'
          : 'High-sheen color vibrancy sealed under scratch-resistant optical clear coat.',
    },
    {
      id: 'tempered-glass',
      name: lang === 'ta' ? '9H டெம்பர்டு கிளாஸ்' : '9H Tempered Glass',
      price: pricingConfig.baseGlassInr,
      desc:
        lang === 'ta'
          ? 'வலுவான கண்ணாடி பின்புறம் மற்றும் அதிர்ச்சி தாங்கும் TPU ஓரங்கள்.'
          : 'Mirror-clarity 9H glass backplate fused to shock-absorbing dark TPU frame.',
    },
    {
      id: 'magsafe-armor',
      name: lang === 'ta' ? 'மேக்சேஃப் ஆர்மர்' : 'MagSafe Impact Armor',
      price: pricingConfig.baseMagSafeInr,
      desc:
        lang === 'ta'
          ? 'வலுவான N52 காந்த வளையத்துடன் கூடிய ப்ரோ பாதுகாப்பு கவர்.'
          : 'Dual-layer drop-tested shell with integrated N52 magnetic ring array.',
    },
  ];

  const plans = [
    {
      id: 'free' as const,
      title: lang === 'ta' ? 'இலவசம் (Free)' : 'Starter Free',
      priceInr: 0,
      credits: 10,
      badge: lang === 'ta' ? 'தொடக்க நிலை' : 'Pay Per Case',
      features: [
        '10 AI Cover Credits / month',
        'Full Visual Case Studio access',
        'Interactive 3D Case Preview',
        'HD PNG print-ready export',
      ],
    },
    {
      id: 'creator' as const,
      title: lang === 'ta' ? 'கிரியேட்டர் (Creator)' : 'Creator Pro',
      priceInr: pricingConfig.creatorPlanInr,
      credits: 100,
      badge: lang === 'ta' ? 'பரிந்துரைக்கப்பட்டது' : 'Most Popular',
      features: [
        '100 AI Cover Credits / month',
        'Priority Gemini style prompt assist',
        'Unlimited cloud saved designs',
        '₹50 instant discount per physical case',
      ],
    },
    {
      id: 'studio' as const,
      title: lang === 'ta' ? 'ஸ்டுடியோ (Studio)' : 'Studio Unlimited',
      priceInr: pricingConfig.studioPlanInr,
      credits: 500,
      badge: lang === 'ta' ? 'வணிகம் & மறுவிற்பனை' : 'Commercial & Resellers',
      features: [
        '500 AI Cover Credits / month',
        'Commercial resale print license',
        'Priority Chennai & Bengaluru UV hub',
        'Dedicated bulk order pricing',
      ],
    },
  ];

  const finalizeSubscription = async (
    subId: string,
    planId: 'creator' | 'studio',
    credits: number,
    amountInr: number,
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
        orderId: subId,
        amountInr,
        ...verifyPayload,
      }),
    });

    const verifyData = (await verifyRes.json()) as {
      verified?: boolean;
      razorpayPaymentId?: string;
      paymentProof?: string;
      error?: string;
    };

    if (!verifyRes.ok || !verifyData.verified || !verifyData.razorpayPaymentId || !verifyData.paymentProof) {
      throw new Error(verifyData.error || 'Subscription payment verification failed.');
    }
    if (!user) throw new Error('User session required.');

    try {
      await setDoc(doc(db, 'subscriptions', subId), {
        id: subId,
        ownerId: user.uid,
        planId,
        priceInr: amountInr,
        status: 'active',
        aiCreditsMonthly: credits,
        razorpayPaymentId: verifyData.razorpayPaymentId,
        paymentProof: verifyData.paymentProof,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const currentCredits = userProfile?.aiCredits ?? 10;
      await updateDoc(doc(db, 'users', user.uid), {
        aiCredits: currentCredits + credits,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `subscriptions/${subId}`);
    }

    setSubscriptions((prev) => [
      {
        id: subId,
        ownerId: user.uid,
        planId,
        priceInr: amountInr,
        status: 'active',
        aiCreditsMonthly: credits,
        razorpayPaymentId: verifyData.razorpayPaymentId,
        paymentProof: verifyData.paymentProof,
      },
      ...prev,
    ]);
    setSandboxSubModal(null);
    notify(`Activated ${planId.toUpperCase()} subscription (+${credits} AI credits).`, 'success');
  };

  const handleSubscribe = async (planId: 'free' | 'creator' | 'studio', priceInr: number, credits: number) => {
    if (!user) {
      notify('Please sign in with Google to activate a plan.', 'info');
      navigate('/auth');
      return;
    }

    if (planId === 'free') {
      const subId = `sub_free_${user.uid.slice(0, 8)}_${Date.now()}`;
      setProcessingPlan(planId);
      try {
        await setDoc(doc(db, 'subscriptions', subId), {
          id: subId,
          ownerId: user.uid,
          planId: 'free',
          priceInr: 0,
          status: 'active',
          aiCreditsMonthly: 10,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('Starter Free tier confirmed.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `subscriptions/${subId}`);
      } finally {
        setProcessingPlan(null);
      }
      return;
    }

    setProcessingPlan(planId);
    try {
      const idToken = await user.getIdToken();
      const subId = `sub_${planId}_${Date.now()}`;
      const createRes = await fetch('/api/payments/razorpay/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          amountInr: priceInr,
          receipt: subId.slice(0, 36),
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
        throw new Error(createData.error || 'Could not start plan checkout.');
      }

      if (createData.mode === 'razorpay' && createData.keyId && window.Razorpay) {
        const rzp = new window.Razorpay({
          key: createData.keyId,
          amount: createData.amountPaise,
          currency: 'INR',
          name: 'RAJA CASE STUDIO',
          description: `${planId.toUpperCase()} Studio Subscription`,
          order_id: createData.razorpayOrderId,
          theme: { color: '#2563EB' },
          handler: async (response: RazorpayHandlerResponse) => {
            try {
              await finalizeSubscription(subId, planId, credits, priceInr, { ...response }, idToken);
            } catch (err: unknown) {
              notify(err instanceof Error ? err.message : 'Subscription verification failed.', 'error');
            } finally {
              setProcessingPlan(null);
            }
          },
          modal: {
            ondismiss: () => setProcessingPlan(null),
          },
        });
        rzp.open();
      } else {
        setSandboxSubModal({
          subId,
          planId,
          credits,
          amountInr: priceInr,
          razorpayOrderId: createData.razorpayOrderId,
          checkoutToken: createData.checkoutToken || '',
        });
        setProcessingPlan(null);
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Subscription error.', 'error');
      setProcessingPlan(null);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-14">
      <section className="border-b border-zinc-800 pb-6 space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
          {t.pricing.title}
        </h1>
        <p className="text-sm text-zinc-400 max-w-2xl">{t.pricing.subtitle}</p>
      </section>

      {/* Physical Case Pricing Matrix */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="font-display text-xl font-semibold text-white">
            {lang === 'ta' ? 'கவர் வகை வாரியான INR விலை' : 'Physical Case Material Rates (INR)'}
          </h2>
          <p className="text-xs text-zinc-400 flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-[#3B82F6]" />
            <span>
              Shipping <strong className="font-mono-num text-white">{formatInr(pricingConfig.shippingFeeInr)}</strong>{' '}
              · Free pan-India on orders above{' '}
              <strong className="font-mono-num text-white">{formatInr(pricingConfig.freeShippingThresholdInr)}</strong>
            </span>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {materialRates.map((mat) => (
            <div
              key={mat.id}
              className="bg-[#121216] border border-zinc-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <h3 className="font-display text-base font-semibold text-white">{mat.name}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{mat.desc}</p>
              </div>
              <div className="pt-3 border-t border-zinc-800/80 flex items-baseline justify-between">
                <span className="text-xs text-zinc-500">Starts at</span>
                <span className="font-mono-num text-2xl font-bold text-white">
                  {formatInr(mat.price)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Creator & Studio Plans */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#3B82F6]" />
            <span>
              {lang === 'ta' ? 'AI கிரெடிட் & ஸ்டுடியோ திட்டங்கள்' : 'AI Generator & Studio Memberships'}
            </span>
          </h2>
          <p className="text-xs text-zinc-400">
            All paid subscriptions are verified server-side via Razorpay in INR.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const isHighlighted = plan.id === 'creator';
            const alreadyActive = subscriptions.some((s) => s.planId === plan.id && s.status === 'active');
            return (
              <div
                key={plan.id}
                className={`rounded-xl p-6 flex flex-col justify-between gap-6 border ${
                  isHighlighted
                    ? 'bg-[#121216] border-[#2563EB]'
                    : 'bg-[#121216] border-zinc-800'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#3B82F6]">{plan.badge}</span>
                    {alreadyActive && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Active
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-xl font-bold text-white">{plan.title}</h3>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono-num text-3xl font-bold text-white">
                        {formatInr(plan.priceInr)}
                      </span>
                      <span className="text-xs text-zinc-400">/ month</span>
                    </div>
                  </div>
                  <ul className="space-y-2.5 pt-2 border-t border-zinc-800">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-zinc-300">
                        <Check className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={processingPlan === plan.id}
                  onClick={() => void handleSubscribe(plan.id, plan.priceInr, plan.credits)}
                  className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 ${
                    isHighlighted
                      ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                      : 'bg-[#09090B] border border-zinc-700 hover:border-zinc-500 text-white'
                  }`}
                >
                  {plan.priceInr > 0 && <Lock className="w-3.5 h-3.5" />}
                  <span>
                    {processingPlan === plan.id
                      ? 'Processing...'
                      : plan.priceInr === 0
                        ? 'Activate Free Tier'
                        : `Upgrade with Razorpay · ${formatInr(plan.priceInr)}`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {sandboxSubModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Razorpay Plan Verification"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#121216] border border-zinc-700 rounded-xl p-6 space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#3B82F6]">Razorpay Test Mode</p>
              <h2 className="font-display text-xl font-bold text-white">
                Verify {sandboxSubModal.planId.toUpperCase()} Plan
              </h2>
              <p className="text-xs text-zinc-400">
                Server-side signature verification for +{sandboxSubModal.credits} AI cover credits.
              </p>
            </div>
            <div className="bg-[#09090B] border border-zinc-800 rounded-lg p-3.5 text-xs space-y-1 font-mono-num text-zinc-300">
              <p>Order ID: {sandboxSubModal.razorpayOrderId}</p>
              <p>Amount: {formatInr(sandboxSubModal.amountInr)}</p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSandboxSubModal(null)}
                className="flex-1 py-2.5 px-4 bg-[#09090B] border border-zinc-700 text-zinc-300 text-xs font-semibold rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!user) return;
                  setProcessingPlan(sandboxSubModal.planId);
                  try {
                    const idToken = await user.getIdToken();
                    await finalizeSubscription(
                      sandboxSubModal.subId,
                      sandboxSubModal.planId,
                      sandboxSubModal.credits,
                      sandboxSubModal.amountInr,
                      {
                        mode: 'sandbox',
                        razorpay_order_id: sandboxSubModal.razorpayOrderId,
                        checkoutToken: sandboxSubModal.checkoutToken,
                      },
                      idToken,
                    );
                  } catch (err: unknown) {
                    notify(err instanceof Error ? err.message : 'Verification error.', 'error');
                    setSandboxSubModal(null);
                  } finally {
                    setProcessingPlan(null);
                  }
                }}
                className="flex-1 py-2.5 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
              >
                Verify &amp; Activate
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
