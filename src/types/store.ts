export type CategorySlug = 'all' | 'streetwear' | 'sneakers' | 'vetements' | 'accessoires';

export type SortOption = 'recent' | 'price-asc' | 'price-desc' | 'name';

export type CollectionFilter = 'all' | 'new' | 'best-seller' | 'promo' | 'favorites';

export type BlueprintVariant = 'tee-boxy' | 'runner-onyx' | 'cap-nylon';

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: Exclude<CategorySlug, 'all'>;
  categoryLabel: string;
  priceCents: number;
  compareAtPriceCents?: number;
  description: string;
  materialNote: string;
  fitNote: string;
  imageUrl?: string;
  images?: string[];
  blueprint?: BlueprintVariant;
  brand?: string;
  colors: string[];
  sizes: string[];
  stock: number;
  sizeStocks?: Record<string, number>;
  viewCount?: number;
  salesCount?: number;
  isNew?: boolean;
  isBestSeller?: boolean;
  tag?: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  categoryLabel: string;
  priceCents: number;
  imageUrl?: string;
  blueprint?: BlueprintVariant;
  color: string;
  size: string;
  quantity: number;
}

export interface PromoCode {
  id: string;
  code: string;
  kind: 'percent' | 'fixed';
  value: number;
  minSubtotalCents?: number;
  label: string;
  isActive: boolean;
}

export interface ShippingDetails {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  postalCode: string;
  city: string;
  country: string;
  paymentMethod: 'card' | 'cod';
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  status: 'Confirmée' | 'En préparation' | 'Expédiée';
  items: CartItem[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  promoCode?: string;
  paidWithStripe?: boolean;
  stripeSessionId?: string;
  shipping: ShippingDetails;
}

export interface ProductReview {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  fitFeedback: 'petit' | 'normal' | 'grand';
  comment: string;
  createdAt: string;
  verifiedPurchase?: boolean;
}

export interface StockAlert {
  id: string;
  productId: string;
  productName: string;
  size: string;
  email: string;
  createdAt: string;
}

export interface LoyaltyProfile {
  email: string;
  points: number;
  totalSpentCents: number;
  generatedCodes: string[];
  orders: OrderRecord[];
}

export type InfoTopic =
  | 'livraison-retours'
  | 'faq'
  | 'contact'
  | 'mentions-legales'
  | 'cgv'
  | 'confidentialite';

export interface SiteContent {
  brandName: string;
  promoBannerHighlight: string;
  promoBannerText: string;
  heroEyebrow: string;
  heroTitle: string;
  heroDescription: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroImageUrl?: string;
  catalogEyebrow: string;
  catalogTitleAll: string;
  storyEyebrow: string;
  storyTitle: string;
  storyBody: string;
  storyImageUrl?: string;
  guarantee1Title: string;
  guarantee1Subtitle: string;
  guarantee2Title: string;
  guarantee2Subtitle: string;
  guarantee3Title: string;
  guarantee3Subtitle: string;
  stat1Value: string;
  stat1Label: string;
  stat2Value: string;
  stat2Label: string;
  stat3Value: string;
  stat3Label: string;
  footerTagline: string;
  footerRightNote: string;
  contactEmail: string;
}

