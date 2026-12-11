import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Cpu,
  Database,
  Layers,
  Package,
  Plus,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  IndianRupee,
  Trash2,
  Users,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import {
  PHONE_BRANDS,
  SEED_PHONE_MODELS,
  SEED_PRINTING_PARTNERS,
  SEED_PRODUCTS,
  SEED_TEMPLATES,
} from '../data/catalogSeed';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AiGenerationLog,
  CaseFinish,
  CutoutType,
  DesignTemplate,
  Order,
  OrderStatus,
  PhoneModel,
  PricingConfig,
  PrintingPartner,
  StoreProduct,
  UserProfile,
} from '../types/domain';
import { DEFAULT_PRICING_CONFIG, formatInr } from '../utils/pricing';

type AdminTab =
  | 'analytics'
  | 'orders'
  | 'products'
  | 'devices'
  | 'templates'
  | 'customers'
  | 'ai'
  | 'pricing'
  | 'partners';

export function AdminDashboardPage() {
  const {
    t,
    user,
    authReady,
    isAdmin,
    phoneModels,
    products,
    templates,
    printingPartners,
    pricingConfig,
    refreshCatalog,
    navigate,
    notify,
  } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [serverVerified, setServerVerified] = useState<boolean | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [aiLogs, setAiLogs] = useState<AiGenerationLog[]>([]);
  const [localPartners, setLocalPartners] = useState<PrintingPartner[]>(printingPartners);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [syncingSeed, setSyncingSeed] = useState(false);

  // Add Product Form State
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState('Minimalist');
  const [prodMaterial, setProdMaterial] = useState('Impact Polycarbonate');
  const [prodFinish, setProdFinish] = useState<CaseFinish>('matte');
  const [prodPrice, setProdPrice] = useState('599');
  const [prodImageUrl, setProdImageUrl] = useState('/src/assets/images/case_cyber_drift_1796908331166.jpg');

  // Add Phone Model Form State
  const [devBrand, setDevBrand] = useState<string>(PHONE_BRANDS[0]);
  const [devName, setDevName] = useState('');
  const [devWidthMm, setDevWidthMm] = useState('75.5');
  const [devHeightMm, setDevHeightMm] = useState('162.0');
  const [devThicknessMm, setDevThicknessMm] = useState('8.4');
  const [devCornerMm, setDevCornerMm] = useState('10.0');
  const [devCutoutType, setDevCutoutType] = useState<CutoutType>('square-island');
  const [devCutoutX, setDevCutoutX] = useState('7.0');
  const [devCutoutY, setDevCutoutY] = useState('7.5');
  const [devCutoutW, setDevCutoutW] = useState('34.0');
  const [devCutoutH, setDevCutoutH] = useState('35.0');
  const [devBasePrice, setDevBasePrice] = useState('549');

  // Add Template Form State
  const [tplTitle, setTplTitle] = useState('');
  const [tplCategory, setTplCategory] = useState('Tamil Typography');
  const [tplBg, setTplBg] = useState('#09090B');
  const [tplAccent, setTplAccent] = useState('#2563EB');
  const [tplHeadline, setTplHeadline] = useState('தமிழ் வெல்க');

  // Add Printing Partner Form State
  const [partnerName, setPartnerName] = useState('');
  const [partnerCity, setPartnerCity] = useState('');
  const [partnerState, setPartnerState] = useState('');
  const [partnerHours, setPartnerHours] = useState('24');

  // Pricing Form State
  const [pricingForm, setPricingForm] = useState<PricingConfig>(pricingConfig);

  useEffect(() => {
    setPricingForm(pricingConfig);
  }, [pricingConfig]);

  useEffect(() => {
    setLocalPartners(printingPartners);
  }, [printingPartners]);

  const loadAdminRecords = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoadingAdmin(true);
    try {
      const idToken = await user.getIdToken();
      const verifyRes = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (verifyRes.ok) {
        const vData = (await verifyRes.json()) as { isAdmin?: boolean };
        setServerVerified(Boolean(vData.isAdmin));
      } else {
        setServerVerified(false);
      }

      const [ordersSnap, usersSnap, aiSnap, partnersSnap] = await Promise.all([
        getDocs(query(collection(db, 'orders'), limit(50))),
        getDocs(query(collection(db, 'users'), limit(50))),
        getDocs(query(collection(db, 'aiGenerations'), limit(50))),
        getDocs(query(collection(db, 'printingPartners'), limit(30))),
      ]);

      setOrders(ordersSnap.docs.map((d) => d.data() as Order));
      setCustomers(usersSnap.docs.map((d) => d.data() as UserProfile));
      setAiLogs(aiSnap.docs.map((d) => d.data() as AiGenerationLog));
      if (!partnersSnap.empty) {
        setLocalPartners(partnersSnap.docs.map((d) => d.data() as PrintingPartner));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_collections');
    } finally {
      setLoadingAdmin(false);
    }
  }, [isAdmin, user]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAdminRecords();
    }
  }, [authReady, isAdmin, loadAdminRecords]);

  const metrics = useMemo(() => {
    const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
    const revenueInr = paidOrders.reduce((sum, o) => sum + (o.totalInr || 0), 0);
    const activeModels = phoneModels.filter((m) => m.isActive).length;
    return {
      revenueInr,
      paidCount: paidOrders.length,
      totalOrders: orders.length,
      customersCount: customers.length,
      aiCount: aiLogs.length,
      activeModels,
    };
  }, [aiLogs.length, customers.length, orders, phoneModels]);

  if (!authReady) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-zinc-400">
        Verifying administrator credentials...
      </main>
    );
  }

  if (!user || !isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-[#121216] border border-zinc-800 rounded-xl p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-white">Admin Access Restricted</h1>
          <p className="text-sm text-zinc-400">
            This operations console requires a verified administrator account.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="px-4 py-2 bg-[#2563EB] text-white text-xs font-semibold rounded-lg"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2 bg-[#09090B] border border-zinc-700 text-zinc-200 text-xs font-semibold rounded-lg"
            >
              Return Home
            </button>
          </div>
        </div>
      </main>
    );
  }

  const handleSyncSeedToFirestore = async () => {
    setSyncingSeed(true);
    try {
      const [mSnap, pSnap, tSnap, partSnap] = await Promise.all([
        getDocs(query(collection(db, 'phoneModels'), limit(100))),
        getDocs(query(collection(db, 'products'), limit(100))),
        getDocs(query(collection(db, 'templates'), limit(100))),
        getDocs(query(collection(db, 'printingPartners'), limit(50))),
      ]);

      const existingModels = new Set(mSnap.docs.map((d) => d.id));
      const existingProducts = new Set(pSnap.docs.map((d) => d.id));
      const existingTemplates = new Set(tSnap.docs.map((d) => d.id));
      const existingPartners = new Set(partSnap.docs.map((d) => d.id));

      const batch = writeBatch(db);
      let ops = 0;

      for (const m of SEED_PHONE_MODELS) {
        if (!existingModels.has(m.id)) {
          batch.set(doc(db, 'phoneModels', m.id), {
            ...m,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          ops++;
        }
      }
      for (const p of SEED_PRODUCTS) {
        if (!existingProducts.has(p.id)) {
          batch.set(doc(db, 'products', p.id), {
            ...p,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          ops++;
        }
      }
      for (const tpl of SEED_TEMPLATES) {
        if (!existingTemplates.has(tpl.id)) {
          batch.set(doc(db, 'templates', tpl.id), {
            ...tpl,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          ops++;
        }
      }
      for (const hub of SEED_PRINTING_PARTNERS) {
        if (!existingPartners.has(hub.id)) {
          batch.set(doc(db, 'printingPartners', hub.id), {
            ...hub,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          ops++;
        }
      }

      batch.set(doc(db, 'pricingConfig', 'global'), {
        ...DEFAULT_PRICING_CONFIG,
        updatedAt: serverTimestamp(),
      });
      ops++;

      await batch.commit();
      await refreshCatalog();
      await loadAdminRecords();
      notify(`Synced catalog to Firestore (${ops} operations committed).`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'catalog_seed_sync');
    } finally {
      setSyncingSeed(false);
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    orderStatus: OrderStatus,
    printingPartnerId: string,
    trackingCode: string,
  ) => {
    try {
      const payload: Record<string, unknown> = {
        orderStatus,
        updatedAt: serverTimestamp(),
      };
      if (printingPartnerId.trim()) payload.printingPartnerId = printingPartnerId.trim();
      if (trackingCode.trim()) payload.trackingCode = trackingCode.trim();

      await updateDoc(doc(db, 'orders', orderId), payload);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                orderStatus,
                ...(printingPartnerId.trim() ? { printingPartnerId: printingPartnerId.trim() } : {}),
                ...(trackingCode.trim() ? { trackingCode: trackingCode.trim() } : {}),
              }
            : o,
        ),
      );
      notify(`Order ${orderId} updated to ${orderStatus}.`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(prodPrice);
    if (prodTitle.trim().length < 2 || !Number.isFinite(price) || price < 99) {
      notify('Enter a valid product title and price (>= ₹99).', 'error');
      return;
    }
    const id = `prod_${Date.now()}`;
    const docData: StoreProduct = {
      id,
      title: prodTitle.trim(),
      category: prodCategory.trim() || 'Minimalist',
      material: prodMaterial.trim() || 'Impact Polycarbonate',
      finish: prodFinish,
      priceInr: price,
      imageUrl: prodImageUrl.trim() || '/src/assets/images/case_cyber_drift_1796908331166.jpg',
      inStock: true,
      featured: true,
    };
    try {
      await setDoc(doc(db, 'products', id), {
        ...docData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setProdTitle('');
      await refreshCatalog();
      notify(`Added product "${docData.title}".`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `products/${id}`);
    }
  };

  const handleAddPhoneModel = async (e: React.FormEvent) => {
    e.preventDefault();
    const widthMm = Number(devWidthMm);
    const heightMm = Number(devHeightMm);
    const thicknessMm = Number(devThicknessMm);
    const cornerRadiusMm = Number(devCornerMm);
    const cutoutX = Number(devCutoutX);
    const cutoutY = Number(devCutoutY);
    const cutoutW = Number(devCutoutW);
    const cutoutH = Number(devCutoutH);
    const basePriceInr = Number(devBasePrice);

    if (
      devName.trim().length < 2 ||
      widthMm < 40 ||
      widthMm > 120 ||
      heightMm < 100 ||
      heightMm > 220 ||
      basePriceInr < 99
    ) {
      notify('Check model name and millimeter constraints (W: 40-120mm, H: 100-220mm).', 'error');
      return;
    }

    const id = `${devBrand.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${devName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')}_${String(Date.now()).slice(-4)}`;

    const modelDoc: PhoneModel = {
      id,
      brand: devBrand,
      name: devName.trim(),
      year: new Date().getFullYear(),
      widthMm,
      heightMm,
      thicknessMm,
      cornerRadiusMm,
      cutoutType: devCutoutType,
      cutoutX,
      cutoutY,
      cutoutW,
      cutoutH,
      cutoutRadius: 7.0,
      basePriceInr,
      isActive: true,
    };

    try {
      await setDoc(doc(db, 'phoneModels', id), {
        ...modelDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDevName('');
      await refreshCatalog();
      notify(`Added CAD blueprint for ${modelDoc.brand} ${modelDoc.name}.`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `phoneModels/${id}`);
    }
  };

  const handleAddTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tplTitle.trim().length < 2) {
      notify('Enter a template title.', 'error');
      return;
    }
    const id = `tpl_${Date.now()}`;
    const tplDoc: DesignTemplate = {
      id,
      title: tplTitle.trim(),
      category: tplCategory,
      bgColor: tplBg,
      accentColor: tplAccent,
      headlineText: tplHeadline.trim() || 'RAJA STUDIO',
      isActive: true,
    };
    try {
      await setDoc(doc(db, 'templates', id), {
        ...tplDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTplTitle('');
      await refreshCatalog();
      notify(`Added template "${tplDoc.title}".`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `templates/${id}`);
    }
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'pricingConfig', 'global'), {
        baseMatteInr: Number(pricingForm.baseMatteInr),
        baseGlossyInr: Number(pricingForm.baseGlossyInr),
        baseGlassInr: Number(pricingForm.baseGlassInr),
        baseMagSafeInr: Number(pricingForm.baseMagSafeInr),
        shippingFeeInr: Number(pricingForm.shippingFeeInr),
        freeShippingThresholdInr: Number(pricingForm.freeShippingThresholdInr),
        creatorPlanInr: Number(pricingForm.creatorPlanInr),
        studioPlanInr: Number(pricingForm.studioPlanInr),
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      notify('Global INR pricing saved to Firestore.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'pricingConfig/global');
    }
  };

  const handleAddPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    const turnaroundHours = Math.max(1, Math.floor(Number(partnerHours)));
    if (partnerName.trim().length < 2 || partnerCity.trim().length < 2 || partnerState.trim().length < 2) {
      notify('Enter valid printing partner name, city, and state.', 'error');
      return;
    }
    const id = `hub_${Date.now()}`;
    const partnerDoc: PrintingPartner = {
      id,
      name: partnerName.trim(),
      city: partnerCity.trim(),
      state: partnerState.trim(),
      turnaroundHours,
      active: true,
      ordersFulfilled: 0,
    };
    try {
      await setDoc(doc(db, 'printingPartners', id), {
        ...partnerDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLocalPartners((prev) => [partnerDoc, ...prev]);
      setPartnerName('');
      setPartnerCity('');
      setPartnerState('');
      notify(`Added printing hub "${partnerDoc.name}".`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `printingPartners/${id}`);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders', icon: <Package className="w-4 h-4" /> },
    { id: 'products', label: 'Products', icon: <Layers className="w-4 h-4" /> },
    { id: 'devices', label: 'Devices', icon: <Smartphone className="w-4 h-4" /> },
    { id: 'templates', label: 'Templates', icon: <Plus className="w-4 h-4" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" /> },
    { id: 'ai', label: 'AI Usage', icon: <Cpu className="w-4 h-4" /> },
    { id: 'pricing', label: 'Pricing', icon: <IndianRupee className="w-4 h-4" /> },
    { id: 'partners', label: 'Print Hubs', icon: <Printer className="w-4 h-4" /> },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#3B82F6] font-medium">
            <ShieldCheck className="w-4 h-4" />
            <span>
              {serverVerified
                ? `Server-verified admin (${user.email})`
                : `Admin console (${user.email})`}
            </span>
          </div>
          <h1 className="font-display text-3xl font-bold text-white">{t.admin.title}</h1>
          <p className="text-xs text-zinc-400">{t.admin.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={syncingSeed}
            onClick={() => void handleSyncSeedToFirestore()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#121216] border border-zinc-700 hover:border-[#2563EB] text-xs font-semibold text-white rounded-lg"
          >
            <Database className="w-4 h-4 text-[#3B82F6]" />
            <span>{syncingSeed ? 'Syncing...' : 'Sync Seed Catalog'}</span>
          </button>
          <button
            type="button"
            disabled={loadingAdmin}
            onClick={() => void loadAdminRecords()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-xs font-semibold text-white rounded-lg"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAdmin ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-[#2563EB] text-white'
                : 'bg-[#121216] border border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 1. ANALYTICS */}
      {activeTab === 'analytics' && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-zinc-400">Verified Revenue (INR)</p>
              <p className="font-mono-num text-2xl font-bold text-white">
                {formatInr(metrics.revenueInr)}
              </p>
            </div>
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-zinc-400">Paid / Total Orders</p>
              <p className="font-mono-num text-2xl font-bold text-white">
                {metrics.paidCount} / {metrics.totalOrders}
              </p>
            </div>
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-zinc-400">Customers</p>
              <p className="font-mono-num text-2xl font-bold text-white">{metrics.customersCount}</p>
            </div>
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-zinc-400">AI Generations</p>
              <p className="font-mono-num text-2xl font-bold text-[#3B82F6]">{metrics.aiCount}</p>
            </div>
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-1">
              <p className="text-xs text-zinc-400">Active Phone Models</p>
              <p className="font-mono-num text-2xl font-bold text-white">{metrics.activeModels}</p>
            </div>
          </div>

          <div className="bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-white">Recent Orders Feed</h2>
            {orders.length === 0 ? (
              <p className="text-xs text-zinc-500">No orders recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-400">
                      <th className="py-2 pr-4">Order</th>
                      <th className="py-2 pr-4">Customer</th>
                      <th className="py-2 pr-4">City</th>
                      <th className="py-2 pr-4">Payment</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {orders.slice(0, 10).map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-2.5 pr-4 font-mono-num text-white">{ord.orderNumber}</td>
                        <td className="py-2.5 pr-4 text-zinc-300">{ord.customerName}</td>
                        <td className="py-2.5 pr-4 text-zinc-400">{ord.city}</td>
                        <td className="py-2.5 pr-4 uppercase text-zinc-300">{ord.paymentStatus}</td>
                        <td className="py-2.5 pr-4 uppercase text-[#3B82F6]">{ord.orderStatus}</td>
                        <td className="py-2.5 text-right font-mono-num text-white">
                          {formatInr(ord.totalInr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. ORDERS */}
      {activeTab === 'orders' && (
        <section className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-8 text-center text-sm text-zinc-400">
              No customer orders yet.
            </div>
          ) : (
            orders.map((ord) => (
              <AdminOrderRow
                key={ord.id}
                order={ord}
                partners={localPartners}
                onUpdate={handleUpdateOrder}
              />
            ))
          )}
        </section>
      )}

      {/* 3. PRODUCTS */}
      {activeTab === 'products' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddProduct}
            className="lg:col-span-4 bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-white">Add Store Product</h2>
            <input
              type="text"
              required
              placeholder="Product Title"
              value={prodTitle}
              onChange={(e) => setProdTitle(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Category"
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
              />
              <select
                value={prodFinish}
                onChange={(e) => setProdFinish(e.target.value as CaseFinish)}
                className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
              >
                <option value="matte">Matte</option>
                <option value="glossy">Glossy</option>
                <option value="tempered-glass">9H Glass</option>
                <option value="magsafe-armor">MagSafe Armor</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Material"
                value={prodMaterial}
                onChange={(e) => setProdMaterial(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
              />
              <input
                type="number"
                min={99}
                placeholder="Price INR"
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white font-mono-num"
              />
            </div>
            <input
              type="text"
              placeholder="Image URL"
              value={prodImageUrl}
              onChange={(e) => setProdImageUrl(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
            >
              Add Product
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {products.map((p) => (
              <div
                key={p.id}
                className="bg-[#121216] border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{p.title}</p>
                  <p className="text-xs text-zinc-400">
                    {p.category} · {p.finish} ·{' '}
                    <span className="font-mono-num text-white">{formatInr(p.priceInr)}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateDoc(doc(db, 'products', p.id), {
                        inStock: !p.inStock,
                        updatedAt: serverTimestamp(),
                      });
                      await refreshCatalog();
                    }}
                    className="px-3 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-xs text-zinc-200"
                  >
                    {p.inStock ? 'In Stock' : 'Out of Stock'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${p.title}`}
                    onClick={async () => {
                      await deleteDoc(doc(db, 'products', p.id));
                      await refreshCatalog();
                    }}
                    className="p-2 text-zinc-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. DEVICES */}
      {activeTab === 'devices' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddPhoneModel}
            className="lg:col-span-4 bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-3"
          >
            <h2 className="font-display text-base font-semibold text-white">
              Add Phone CAD Blueprint
            </h2>
            <select
              value={devBrand}
              onChange={(e) => setDevBrand(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
            >
              {PHONE_BRANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Model Name (e.g. Pixel 9 Pro XL)"
              value={devName}
              onChange={(e) => setDevName(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="space-y-1 text-zinc-400">
                <span>Width (mm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={devWidthMm}
                  onChange={(e) => setDevWidthMm(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-white font-mono-num"
                />
              </label>
              <label className="space-y-1 text-zinc-400">
                <span>Height (mm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={devHeightMm}
                  onChange={(e) => setDevHeightMm(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-white font-mono-num"
                />
              </label>
              <label className="space-y-1 text-zinc-400">
                <span>Thickness (mm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={devThicknessMm}
                  onChange={(e) => setDevThicknessMm(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-white font-mono-num"
                />
              </label>
              <label className="space-y-1 text-zinc-400">
                <span>Corner R (mm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={devCornerMm}
                  onChange={(e) => setDevCornerMm(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-white font-mono-num"
                />
              </label>
            </div>
            <select
              value={devCutoutType}
              onChange={(e) => setDevCutoutType(e.target.value as CutoutType)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
            >
              <option value="square-island">square-island</option>
              <option value="vertical-pill">vertical-pill</option>
              <option value="horizontal-bar">horizontal-bar</option>
              <option value="circle-island">circle-island</option>
              <option value="triple-ring">triple-ring</option>
              <option value="dual-corner">dual-corner</option>
            </select>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <label className="space-y-1 text-zinc-400">
                <span>X</span>
                <input
                  type="number"
                  step="0.1"
                  value={devCutoutX}
                  onChange={(e) => setDevCutoutX(e.target.value)}
                  className="w-full px-2 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-white font-mono-num"
                />
              </label>
              <label className="space-y-1 text-zinc-400">
                <span>Y</span>
                <input
                  type="number"
                  step="0.1"
                  value={devCutoutY}
                  onChange={(e) => setDevCutoutY(e.target.value)}
                  className="w-full px-2 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-white font-mono-num"
                />
              </label>
              <label className="space-y-1 text-zinc-400">
                <span>W</span>
                <input
                  type="number"
                  step="0.1"
                  value={devCutoutW}
                  onChange={(e) => setDevCutoutW(e.target.value)}
                  className="w-full px-2 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-white font-mono-num"
                />
              </label>
              <label className="space-y-1 text-zinc-400">
                <span>H</span>
                <input
                  type="number"
                  step="0.1"
                  value={devCutoutH}
                  onChange={(e) => setDevCutoutH(e.target.value)}
                  className="w-full px-2 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-white font-mono-num"
                />
              </label>
            </div>
            <input
              type="number"
              min={99}
              placeholder="Base Price INR"
              value={devBasePrice}
              onChange={(e) => setDevBasePrice(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white font-mono-num"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
            >
              Add Device Model
            </button>
          </form>

          <div className="lg:col-span-8 space-y-2.5">
            {phoneModels.map((m) => (
              <div
                key={m.id}
                className="bg-[#121216] border border-zinc-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-white">
                    {m.brand} — {m.name}
                  </p>
                  <p className="text-xs text-zinc-400 font-mono-num">
                    {m.widthMm} × {m.heightMm} × {m.thicknessMm} mm · {m.cutoutType} (
                    {m.cutoutW}×{m.cutoutH}mm) · {formatInr(m.basePriceInr)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await updateDoc(doc(db, 'phoneModels', m.id), {
                      isActive: !m.isActive,
                      updatedAt: serverTimestamp(),
                    });
                    await refreshCatalog();
                  }}
                  className="px-3 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-xs text-zinc-200"
                >
                  {m.isActive ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. TEMPLATES */}
      {activeTab === 'templates' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddTemplate}
            className="lg:col-span-4 bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-3"
          >
            <h2 className="font-display text-base font-semibold text-white">Add Studio Template</h2>
            <input
              type="text"
              required
              placeholder="Template Title"
              value={tplTitle}
              onChange={(e) => setTplTitle(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
            />
            <input
              type="text"
              placeholder="Category"
              value={tplCategory}
              onChange={(e) => setTplCategory(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
            />
            <input
              type="text"
              placeholder="Headline Text (Tamil or English)"
              value={tplHeadline}
              onChange={(e) => setTplHeadline(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-zinc-400 space-y-1">
                <span>Background</span>
                <input
                  type="color"
                  value={tplBg}
                  onChange={(e) => setTplBg(e.target.value)}
                  className="w-full h-9 bg-[#09090B] border border-zinc-700 rounded"
                />
              </label>
              <label className="text-xs text-zinc-400 space-y-1">
                <span>Accent</span>
                <input
                  type="color"
                  value={tplAccent}
                  onChange={(e) => setTplAccent(e.target.value)}
                  className="w-full h-9 bg-[#09090B] border border-zinc-700 rounded"
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
            >
              Add Template
            </button>
          </form>

          <div className="lg:col-span-8 space-y-2.5">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-[#121216] border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="w-8 h-8 rounded border border-zinc-700 shrink-0"
                    style={{ backgroundColor: tpl.bgColor }}
                  />
                  <div>
                    <p className="text-sm font-semibold text-white">{tpl.title}</p>
                    <p className="text-xs text-zinc-400">{tpl.category}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await updateDoc(doc(db, 'templates', tpl.id), {
                      isActive: !tpl.isActive,
                      updatedAt: serverTimestamp(),
                    });
                    await refreshCatalog();
                  }}
                  className="px-3 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-xs text-zinc-200"
                >
                  {tpl.isActive ? 'Active' : 'Hidden'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. CUSTOMERS */}
      {activeTab === 'customers' && (
        <section className="bg-[#121216] border border-zinc-800 rounded-xl p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">UID</th>
                <th className="py-2 pr-4">Plan</th>
                <th className="py-2 pr-4">AI Credits</th>
                <th className="py-2 pr-4">Language</th>
                <th className="py-2">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {customers.map((c) => (
                <tr key={c.uid}>
                  <td className="py-2.5 pr-4 font-medium text-white">{c.displayName}</td>
                  <td className="py-2.5 pr-4 font-mono-num text-zinc-500">{c.uid.slice(0, 10)}</td>
                  <td className="py-2.5 pr-4 uppercase text-[#3B82F6]">{c.plan}</td>
                  <td className="py-2.5 pr-4 font-mono-num text-white">{c.aiCredits}</td>
                  <td className="py-2.5 pr-4 uppercase text-zinc-300">{c.preferredLang}</td>
                  <td className="py-2.5 uppercase text-zinc-300">{c.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* 7. AI USAGE */}
      {activeTab === 'ai' && (
        <section className="space-y-3">
          {aiLogs.length === 0 ? (
            <div className="bg-[#121216] border border-zinc-800 rounded-xl p-8 text-center text-sm text-zinc-400">
              No AI generation usage logs recorded yet.
            </div>
          ) : (
            aiLogs.map((log) => (
              <div
                key={log.id}
                className="bg-[#121216] border border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm text-white">{log.prompt}</p>
                  <p className="text-xs text-zinc-400 font-mono-num">
                    Preset: {log.stylePreset} · Model: {log.modelUsed} · User: {log.ownerId.slice(0, 8)}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold uppercase ${
                    log.status === 'succeeded' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {log.status}
                </span>
              </div>
            ))
          )}
        </section>
      )}

      {/* 8. PRICING */}
      {activeTab === 'pricing' && (
        <form
          onSubmit={handleSavePricing}
          className="max-w-2xl bg-[#121216] border border-zinc-800 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-white">
            Global INR Pricing Configuration
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {(
              [
                ['baseMatteInr', 'Matte Case Base (₹)'],
                ['baseGlossyInr', 'Glossy Case Base (₹)'],
                ['baseGlassInr', '9H Tempered Glass Base (₹)'],
                ['baseMagSafeInr', 'MagSafe Armor Base (₹)'],
                ['shippingFeeInr', 'Standard India Shipping (₹)'],
                ['freeShippingThresholdInr', 'Free Shipping Threshold (₹)'],
                ['creatorPlanInr', 'Creator Plan / month (₹)'],
                ['studioPlanInr', 'Studio Plan / month (₹)'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="space-y-1 text-zinc-300">
                <span>{label}</span>
                <input
                  type="number"
                  min={0}
                  value={pricingForm[key]}
                  onChange={(e) =>
                    setPricingForm((prev) => ({
                      ...prev,
                      [key]: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-sm text-white font-mono-num"
                />
              </label>
            ))}
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
          >
            Save Pricing Rules
          </button>
        </form>
      )}

      {/* 9. PRINTING PARTNERS */}
      {activeTab === 'partners' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddPartner}
            className="lg:col-span-4 bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-3"
          >
            <h2 className="font-display text-base font-semibold text-white">
              Add UV Printing Partner
            </h2>
            <input
              type="text"
              required
              placeholder="Hub / Partner Name"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="City"
                value={partnerCity}
                onChange={(e) => setPartnerCity(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
              />
              <input
                type="text"
                required
                placeholder="State"
                value={partnerState}
                onChange={(e) => setPartnerState(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
              />
            </div>
            <input
              type="number"
              min={1}
              max={720}
              placeholder="Turnaround Hours"
              value={partnerHours}
              onChange={(e) => setPartnerHours(e.target.value)}
              className="w-full px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white font-mono-num"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
            >
              Add Printing Hub
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {localPartners.map((hub) => (
              <div
                key={hub.id}
                className="bg-[#121216] border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{hub.name}</p>
                  <p className="text-xs text-zinc-400">
                    {hub.city}, {hub.state} · {hub.turnaroundHours}h turnaround ·{' '}
                    <span className="font-mono-num text-white">{hub.ordersFulfilled}</span> fulfilled
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await updateDoc(doc(db, 'printingPartners', hub.id), {
                      active: !hub.active,
                      updatedAt: serverTimestamp(),
                    });
                    setLocalPartners((prev) =>
                      prev.map((h) => (h.id === hub.id ? { ...h, active: !h.active } : h)),
                    );
                  }}
                  className="px-3 py-1.5 bg-[#09090B] border border-zinc-700 rounded text-xs text-zinc-200"
                >
                  {hub.active ? 'Active Hub' : 'Paused'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function AdminOrderRow({
  order,
  partners,
  onUpdate,
}: {
  order: Order;
  partners: PrintingPartner[];
  onUpdate: (
    orderId: string,
    orderStatus: OrderStatus,
    printingPartnerId: string,
    trackingCode: string,
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState<OrderStatus>(order.orderStatus);
  const [partnerId, setPartnerId] = useState(order.printingPartnerId || '');
  const [tracking, setTracking] = useState(order.trackingCode || '');

  return (
    <div className="bg-[#121216] border border-zinc-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono-num text-sm font-bold text-white">
            {order.orderNumber} · {formatInr(order.totalInr)}
          </p>
          <p className="text-xs text-zinc-400">
            {order.customerName} ({order.customerPhone}) · {order.shippingAddress}, {order.city},{' '}
            {order.state} - {order.pincode}
          </p>
        </div>
        <span className="text-xs font-semibold uppercase text-zinc-300">
          Payment: {order.paymentStatus}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as OrderStatus)}
          className="px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
        >
          <option value="placed">placed</option>
          <option value="verified">verified</option>
          <option value="printing">printing</option>
          <option value="shipped">shipped</option>
          <option value="delivered">delivered</option>
          <option value="cancelled">cancelled</option>
        </select>

        <select
          value={partnerId}
          onChange={(e) => setPartnerId(e.target.value)}
          className="px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white"
        >
          <option value="">Assign Print Hub...</option>
          {partners.map((hub) => (
            <option key={hub.id} value={hub.id}>
              {hub.city} — {hub.name}
            </option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Courier Tracking Code"
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          className="px-3 py-2 bg-[#09090B] border border-zinc-700 rounded-lg text-xs text-white font-mono-num"
        />

        <button
          type="button"
          onClick={() => void onUpdate(order.id, status, partnerId, tracking)}
          className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg"
        >
          Update Order
        </button>
      </div>
    </div>
  );
}
