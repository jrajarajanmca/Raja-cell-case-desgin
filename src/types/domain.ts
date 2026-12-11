export type Language = 'en' | 'ta';

export type CaseFinish = 'matte' | 'glossy' | 'tempered-glass' | 'magsafe-armor';

export type CutoutType =
  | 'square-island'
  | 'vertical-pill'
  | 'horizontal-bar'
  | 'circle-island'
  | 'triple-ring'
  | 'dual-corner';

export interface PhoneModel {
  id: string;
  brand: string;
  name: string;
  year?: number;
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
  cornerRadiusMm: number;
  cutoutType: CutoutType;
  cutoutX: number; // mm from left edge (back view)
  cutoutY: number; // mm from top edge
  cutoutW: number; // mm width
  cutoutH: number; // mm height
  cutoutRadius?: number; // mm corner radius
  basePriceInr: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DesignTemplate {
  id: string;
  title: string;
  titleTa?: string;
  category: string;
  previewUrl?: string;
  bgColor: string;
  accentColor: string;
  headlineText?: string;
  subText?: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StudioLayerType = 'text' | 'image' | 'sticker';

export interface StudioLayer {
  id: string;
  type: StudioLayerType;
  name: string;
  x: number; // normalized 0..1 of canvas width
  y: number; // normalized 0..1 of canvas height
  width: number; // normalized 0..1
  height: number; // normalized 0..1
  rotation: number; // degrees -180..180
  opacity: number; // 0..1
  visible: boolean;
  locked: boolean;
  // Text properties
  text?: string;
  fontFamily?: string;
  fontSize?: number; // px at 600px reference width
  fontWeight?: number;
  color?: string;
  textAlign?: 'left' | 'center' | 'right';
  // Image properties
  src?: string;
  cropX?: number; // 0..1
  cropY?: number; // 0..1
  cropScale?: number; // 1..3
  // Sticker properties
  stickerKind?: string;
  stickerColor?: string;
}

export interface SavedDesign {
  id: string;
  ownerId: string;
  title: string;
  modelId: string;
  modelName: string;
  brand: string;
  finish: CaseFinish;
  bgColor: string;
  thumbnailUrl?: string;
  storagePath?: string;
  layersCount: number;
  sourceType: 'studio' | 'ai' | 'template';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreProduct {
  id: string;
  title: string;
  titleTa?: string;
  category: string;
  material: string;
  finish: CaseFinish;
  priceInr: number;
  compareAtInr?: number;
  imageUrl: string;
  description?: string;
  descriptionTa?: string;
  inStock: boolean;
  featured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  id: string;
  productId?: string;
  designId?: string;
  title: string;
  brand: string;
  modelId: string;
  modelName: string;
  finish: CaseFinish;
  unitPriceInr: number;
  quantity: number;
  previewImage?: string;
}

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type OrderStatus = 'placed' | 'verified' | 'printing' | 'shipped' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  ownerId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  items: CartItem[];
  subtotalInr: number;
  shippingInr: number;
  totalInr: number;
  currency: 'INR';
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  paymentId?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  paymentProof?: string;
  printingPartnerId?: string;
  trackingCode?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  ownerId: string;
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentProof: string;
  amountInr: number;
  currency: 'INR';
  status: 'verified' | 'refunded';
  createdAt?: unknown;
}

export interface Subscription {
  id: string;
  ownerId: string;
  planId: 'free' | 'creator' | 'studio';
  priceInr: number;
  status: 'active' | 'cancelled' | 'expired';
  aiCreditsMonthly: number;
  razorpayPaymentId?: string;
  paymentProof?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiGenerationLog {
  id: string;
  ownerId: string;
  prompt: string;
  stylePreset: string;
  modelUsed: string;
  status: 'succeeded' | 'failed';
  createdAt?: unknown;
}

export interface PrintingPartner {
  id: string;
  name: string;
  city: string;
  state: string;
  turnaroundHours: number;
  active: boolean;
  ordersFulfilled: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PricingConfig {
  baseMatteInr: number;
  baseGlossyInr: number;
  baseGlassInr: number;
  baseMagSafeInr: number;
  shippingFeeInr: number;
  freeShippingThresholdInr: number;
  creatorPlanInr: number;
  studioPlanInr: number;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  preferredLang: Language;
  plan: 'free' | 'creator' | 'studio';
  aiCredits: number;
  role: 'customer' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  defaultAddress?: string;
  city?: string;
  state?: string;
  pincode?: string;
  updatedAt?: unknown;
}
