import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  SEED_PHONE_MODELS,
  SEED_PRINTING_PARTNERS,
  SEED_PRODUCTS,
  SEED_TEMPLATES,
} from '../data/catalogSeed';
import { getCopy } from '../i18n/translations';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  CartItem,
  CaseFinish,
  DesignTemplate,
  Language,
  Order,
  PhoneModel,
  PricingConfig,
  PrintingPartner,
  SavedDesign,
  StoreProduct,
  StudioLayer,
  UserPrivateInfo,
  UserProfile,
} from '../types/domain';
import { DEFAULT_PRICING_CONFIG } from '../utils/pricing';

export type RoutePath =
  | '/'
  | '/ai-generator'
  | '/studio'
  | '/templates'
  | '/brands'
  | '/models'
  | '/preview-3d'
  | '/store'
  | `/product/${string}`
  | '/cart'
  | '/checkout'
  | '/my-designs'
  | '/my-orders'
  | '/pricing'
  | '/auth'
  | '/admin';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: ReturnType<typeof getCopy>;
  route: string;
  navigate: (to: string) => void;
  user: User | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  userPrivate: UserPrivateInfo | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  // Catalog
  phoneModels: PhoneModel[];
  products: StoreProduct[];
  templates: DesignTemplate[];
  printingPartners: PrintingPartner[];
  pricingConfig: PricingConfig;
  refreshCatalog: () => Promise<void>;
  // Studio & 3D active workspace
  selectedBrandFilter: string;
  setSelectedBrandFilter: (brand: string) => void;
  selectedModel: PhoneModel;
  setSelectedModel: (model: PhoneModel) => void;
  selectedFinish: CaseFinish;
  setSelectedFinish: (finish: CaseFinish) => void;
  studioBgColor: string;
  setStudioBgColor: (hex: string) => void;
  studioLayers: StudioLayer[];
  setStudioLayers: (layers: StudioLayer[]) => void;
  studioExportDataUrl: string | null;
  setStudioExportDataUrl: (url: string | null) => void;
  applyTemplateToStudio: (template: DesignTemplate) => void;
  applyAiImageToStudio: (imageUrl: string, title?: string) => void;
  // Cart
  cartItems: CartItem[];
  addToCart: (item: Omit<CartItem, 'id'>) => void;
  updateCartQty: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  // User Data
  myDesigns: SavedDesign[];
  myOrders: Order[];
  refreshUserData: () => Promise<void>;
  // Notifications
  toast: ToastMessage | null;
  notify: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const GUEST_CART_KEY = 'raja_case_studio_cart_v1';
const LANG_KEY = 'raja_case_studio_lang_v1';
const MODEL_KEY = 'raja_case_studio_model_v1';
const ADMIN_EMAIL = 'jrajarajang@gmail.com';

const DEFAULT_LAYERS: StudioLayer[] = [
  {
    id: 'layer_title_1',
    type: 'text',
    name: 'Title Text',
    x: 0.5,
    y: 0.52,
    width: 0.72,
    height: 0.14,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    text: 'RAJA STUDIO',
    fontFamily: 'Outfit',
    fontSize: 42,
    fontWeight: 700,
    color: '#FAFAFA',
    textAlign: 'center',
  },
  {
    id: 'layer_sub_2',
    type: 'text',
    name: 'Tamil Subtitle',
    x: 0.5,
    y: 0.62,
    width: 0.7,
    height: 0.08,
    rotation: 0,
    opacity: 0.9,
    visible: true,
    locked: false,
    text: 'யாதும் ஊரே · யாவரும் கேளிர்',
    fontFamily: 'Noto Sans Tamil',
    fontSize: 22,
    fontWeight: 600,
    color: '#3B82F6',
    textAlign: 'center',
  },
];

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(LANG_KEY) : null;
    return saved === 'ta' ? 'ta' : 'en';
  });

  const [route, setRoute] = useState<string>(() => {
    if (typeof window === 'undefined') return '/';
    return window.location.pathname || '/';
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userPrivate, setUserPrivate] = useState<UserPrivateInfo | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);

  const [phoneModels, setPhoneModels] = useState<PhoneModel[]>(SEED_PHONE_MODELS);
  const [products, setProducts] = useState<StoreProduct[]>(SEED_PRODUCTS);
  const [templates, setTemplates] = useState<DesignTemplate[]>(SEED_TEMPLATES);
  const [printingPartners, setPrintingPartners] = useState<PrintingPartner[]>(SEED_PRINTING_PARTNERS);
  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(DEFAULT_PRICING_CONFIG);

  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>('All');
  const [selectedModel, setSelectedModelState] = useState<PhoneModel>(() => {
    try {
      const savedId = window.localStorage.getItem(MODEL_KEY);
      if (savedId) {
        const found = SEED_PHONE_MODELS.find((m) => m.id === savedId);
        if (found) return found;
      }
    } catch {
      // ignore
    }
    return SEED_PHONE_MODELS[0];
  });
  const setSelectedModel = useCallback((model: PhoneModel) => {
    setSelectedModelState(model);
    try {
      window.localStorage.setItem(MODEL_KEY, model.id);
    } catch {
      // ignore
    }
  }, []);
  const [selectedFinish, setSelectedFinish] = useState<CaseFinish>('matte');
  const [studioBgColor, setStudioBgColor] = useState<string>('#09090B');
  const [studioLayers, setStudioLayers] = useState<StudioLayer[]>(DEFAULT_LAYERS);
  const [studioExportDataUrl, setStudioExportDataUrl] = useState<string | null>(null);

  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(GUEST_CART_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore invalid storage
    }
    return [];
  });

  const [myDesigns, setMyDesigns] = useState<SavedDesign[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    window.localStorage.setItem(LANG_KEY, next);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to !== window.location.pathname) {
      window.history.pushState({}, '', to);
    }
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Load public catalog collections from Firestore (with clean seed fallback if empty)
  const refreshCatalog = useCallback(async () => {
    try {
      const [modelsSnap, productsSnap, templatesSnap, pricingSnap] = await Promise.all([
        getDocs(query(collection(db, 'phoneModels'), limit(100))),
        getDocs(query(collection(db, 'products'), limit(50))),
        getDocs(query(collection(db, 'templates'), limit(50))),
        getDoc(doc(db, 'pricingConfig', 'global')),
      ]);

      if (!modelsSnap.empty) {
        const loaded = modelsSnap.docs.map((d) => d.data() as PhoneModel);
        setPhoneModels(loaded);
      }
      if (!productsSnap.empty) {
        setProducts(productsSnap.docs.map((d) => d.data() as StoreProduct));
      }
      if (!templatesSnap.empty) {
        setTemplates(templatesSnap.docs.map((d) => d.data() as DesignTemplate));
      }
      if (pricingSnap.exists()) {
        setPricingConfig(pricingSnap.data() as PricingConfig);
      }
    } catch (err) {
      // Non-fatal on unauthenticated cold start if rules or network fail
      console.warn('Using bundled catalog fallback:', err);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const refreshUserData = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setMyDesigns([]);
      setMyOrders([]);
      return;
    }
    try {
      const [designsSnap, ordersSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'designs'),
            where('ownerId', '==', uid),
            orderBy('createdAt', 'desc'),
            limit(40),
          ),
        ),
        getDocs(
          query(
            collection(db, 'orders'),
            where('ownerId', '==', uid),
            orderBy('createdAt', 'desc'),
            limit(40),
          ),
        ),
      ]);
      setMyDesigns(designsSnap.docs.map((d) => d.data() as SavedDesign));
      setMyOrders(ordersSnap.docs.map((d) => d.data() as Order));
    } catch (err) {
      // Fallback query without composite index if index isn't built yet
      try {
        const [designsSnap, ordersSnap] = await Promise.all([
          getDocs(query(collection(db, 'designs'), where('ownerId', '==', uid), limit(40))),
          getDocs(query(collection(db, 'orders'), where('ownerId', '==', uid), limit(40))),
        ]);
        setMyDesigns(designsSnap.docs.map((d) => d.data() as SavedDesign));
        setMyOrders(ordersSnap.docs.map((d) => d.data() as Order));
      } catch (innerErr) {
        handleFirestoreError(innerErr, OperationType.LIST, 'designs|orders');
      }
      void err;
    }
  }, []);

  // Auth listener & user profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserProfile(null);
        setUserPrivate(null);
        setIsAdminDoc(false);
        setMyDesigns([]);
        setMyOrders([]);
        setAuthReady(true);
        return;
      }

      try {
        const uid = firebaseUser.uid;
        const userRef = doc(db, 'users', uid);
        const privateRef = doc(db, 'users', uid, 'private', 'info');
        const adminRef = doc(db, 'admins', uid);

        const [userSnap, privSnap, adminSnap] = await Promise.all([
          getDoc(userRef),
          getDoc(privateRef),
          getDoc(adminRef),
        ]);

        setIsAdminDoc(adminSnap.exists());

        if (!userSnap.exists()) {
          const initialProfile: UserProfile = {
            uid,
            displayName: firebaseUser.displayName || 'Creator',
            photoURL: firebaseUser.photoURL || undefined,
            preferredLang: lang,
            plan: 'free',
            aiCredits: 10,
            role: 'customer',
          };
          await setDoc(userRef, {
            ...initialProfile,
            ...(firebaseUser.photoURL ? { photoURL: firebaseUser.photoURL } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setUserProfile(initialProfile);
        } else {
          setUserProfile(userSnap.data() as UserProfile);
        }

        if (!privSnap.exists()) {
          const priv: UserPrivateInfo = {
            uid,
            email: firebaseUser.email || 'user@example.com',
          };
          await setDoc(privateRef, {
            ...priv,
            updatedAt: serverTimestamp(),
          });
          setUserPrivate(priv);
        } else {
          setUserPrivate(privSnap.data() as UserPrivateInfo);
        }

        // Load printing partners when signed in
        const partnersSnap = await getDocs(query(collection(db, 'printingPartners'), limit(30)));
        if (!partnersSnap.empty) {
          setPrintingPartners(partnersSnap.docs.map((d) => d.data() as PrintingPartner));
        }

        // Load cart from Firestore if present
        const cartSnap = await getDoc(doc(db, 'carts', uid));
        if (cartSnap.exists()) {
          const serverItems = (cartSnap.data().items || []) as CartItem[];
          if (serverItems.length > 0) {
            setCartItems(serverItems);
          }
        }

        await refreshUserData();
      } catch (err) {
        console.warn('Auth bootstrap warning:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [lang, refreshUserData]);

  // Persist cart locally & sync to Firestore when authenticated
  useEffect(() => {
    try {
      window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cartItems));
    } catch {
      // ignore
    }
    if (authReady && user && user.emailVerified) {
      const sanitized = cartItems.slice(0, 20).map((item) => ({
        id: item.id,
        title: item.title.slice(0, 120),
        brand: item.brand,
        modelId: item.modelId,
        modelName: item.modelName,
        finish: item.finish,
        unitPriceInr: item.unitPriceInr,
        quantity: item.quantity,
      }));
      void setDoc(
        doc(db, 'carts', user.uid),
        {
          ownerId: user.uid,
          items: sanitized,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ).catch((err) => console.warn('Cart sync skipped:', err));
    }
  }, [cartItems, authReady, user]);

  const isAdmin = useMemo(() => {
    if (!user || !user.emailVerified) return false;
    return user.email === ADMIN_EMAIL || isAdminDoc || userProfile?.role === 'admin';
  }, [user, isAdminDoc, userProfile]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify(lang === 'ta' ? 'வெற்றிகரமாக உள்நுழைந்தீர்கள்!' : 'Signed in successfully.', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      notify(msg, 'error');
    }
  }, [lang, notify]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    notify(lang === 'ta' ? 'வெளியேறினீர்கள்.' : 'Signed out.', 'info');
    navigate('/');
  }, [lang, navigate, notify]);

  const applyTemplateToStudio = useCallback(
    (tpl: DesignTemplate) => {
      setStudioBgColor(tpl.bgColor);
      const nextLayers: StudioLayer[] = [];
      if (tpl.previewUrl) {
        nextLayers.push({
          id: `tpl_img_${Date.now()}`,
          type: 'image',
          name: tpl.title,
          x: 0.5,
          y: 0.5,
          width: 1,
          height: 1,
          rotation: 0,
          opacity: 0.92,
          visible: true,
          locked: false,
          src: tpl.previewUrl,
          cropX: 0.5,
          cropY: 0.5,
          cropScale: 1,
        });
      }
      if (tpl.headlineText) {
        nextLayers.push({
          id: `tpl_head_${Date.now()}`,
          type: 'text',
          name: 'Headline',
          x: 0.5,
          y: 0.56,
          width: 0.78,
          height: 0.14,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: tpl.headlineText,
          fontFamily: /[\u0B80-\u0BFF]/.test(tpl.headlineText) ? 'Noto Sans Tamil' : 'Outfit',
          fontSize: 38,
          fontWeight: 700,
          color: tpl.accentColor === '#09090B' ? '#111827' : '#FAFAFA',
          textAlign: 'center',
        });
      }
      if (tpl.subText) {
        nextLayers.push({
          id: `tpl_sub_${Date.now()}`,
          type: 'text',
          name: 'Subtext',
          x: 0.5,
          y: 0.67,
          width: 0.7,
          height: 0.08,
          rotation: 0,
          opacity: 0.9,
          visible: true,
          locked: false,
          text: tpl.subText,
          fontFamily: /[\u0B80-\u0BFF]/.test(tpl.subText) ? 'Noto Sans Tamil' : 'JetBrains Mono',
          fontSize: 18,
          fontWeight: 600,
          color: tpl.accentColor,
          textAlign: 'center',
        });
      }
      setStudioLayers(nextLayers);
      setStudioExportDataUrl(null);
      navigate('/studio');
      notify(`Loaded template "${tpl.title}" in Studio.`, 'success');
    },
    [navigate, notify],
  );

  const applyAiImageToStudio = useCallback(
    (imageUrl: string, title = 'AI Artwork') => {
      setStudioBgColor('#09090B');
      setStudioLayers([
        {
          id: `ai_img_${Date.now()}`,
          type: 'image',
          name: title,
          x: 0.5,
          y: 0.5,
          width: 1,
          height: 1,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          src: imageUrl,
          cropX: 0.5,
          cropY: 0.5,
          cropScale: 1,
        },
      ]);
      setStudioExportDataUrl(imageUrl);
      navigate('/studio');
    },
    [navigate],
  );

  const addToCart = useCallback(
    (item: Omit<CartItem, 'id'>) => {
      const id = `ci_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setCartItems((prev) => {
        const existingIdx = prev.findIndex(
          (p) =>
            p.modelId === item.modelId &&
            p.finish === item.finish &&
            p.title === item.title &&
            !item.designId,
        );
        if (existingIdx > -1) {
          const copy = [...prev];
          copy[existingIdx] = {
            ...copy[existingIdx],
            quantity: Math.min(10, copy[existingIdx].quantity + item.quantity),
          };
          return copy;
        }
        return [{ ...item, id }, ...prev].slice(0, 20);
      });
      notify(
        lang === 'ta'
          ? `${item.title} கூடையில் சேர்க்கப்பட்டது.`
          : `Added ${item.title} to cart.`,
        'success',
      );
    },
    [lang, notify],
  );

  const updateCartQty = useCallback((id: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, quantity: Math.max(0, Math.min(10, item.quantity + delta)) } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const t = useMemo(() => getCopy(lang), [lang]);

  const value: AppContextValue = {
    lang,
    setLang,
    t,
    route,
    navigate,
    user,
    authReady,
    userProfile,
    userPrivate,
    isAdmin,
    signInWithGoogle,
    signOutUser,
    phoneModels,
    products,
    templates,
    printingPartners,
    pricingConfig,
    refreshCatalog,
    selectedBrandFilter,
    setSelectedBrandFilter,
    selectedModel,
    setSelectedModel,
    selectedFinish,
    setSelectedFinish,
    studioBgColor,
    setStudioBgColor,
    studioLayers,
    setStudioLayers,
    studioExportDataUrl,
    setStudioExportDataUrl,
    applyTemplateToStudio,
    applyAiImageToStudio,
    cartItems,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    myDesigns,
    myOrders,
    refreshUserData,
    toast,
    notify,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
