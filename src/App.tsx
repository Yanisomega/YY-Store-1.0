import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import { AccountLoyaltyDialog } from './components/AccountLoyaltyDialog';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { Header } from './components/Header';
import { InfoDialog, OrdersDialog } from './components/InfoAndOrdersDialog';
import { ProductCard } from './components/ProductCard';
import { ProductDetailView } from './components/ProductDetailView';
import { ProductVisual } from './components/ProductVisual';
import {
  CATEGORIES,
  DEFAULT_REVIEWS,
  DEFAULT_SITE_CONTENT,
  HERO_IMAGE_URL,
  PRODUCTS as DEFAULT_PRODUCTS,
  PROMO_CODES as DEFAULT_PROMO_CODES,
  STORY_IMAGE_URL,
  getProductImages,
} from './data/catalog';
import {
  CartItem,
  CategorySlug,
  CollectionFilter,
  InfoTopic,
  OrderRecord,
  Product,
  ProductReview,
  PromoCode,
  ShippingDetails,
  SiteContent,
  SortOption,
  StockAlert,
} from './types/store';

const PRODUCTS_STORAGE_KEY = 'yy-store-products-v1';
const PROMOS_STORAGE_KEY = 'yy-store-promos-v1';
const CONTENT_STORAGE_KEY = 'yy-store-content-v1';
const CART_STORAGE_KEY = 'yy-store-cart-v1';
const ORDERS_STORAGE_KEY = 'yy-store-orders-v1';
const WISHLIST_STORAGE_KEY = 'yy-store-wishlist-v1';
const RECENT_STORAGE_KEY = 'yy-store-recent-v1';
const ADMIN_EMAIL = 'yanisomegals@gmail.com';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveToStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function hasLegacyLocalCatalogData(): boolean {
  try {
    return Boolean(
      localStorage.getItem(PRODUCTS_STORAGE_KEY) !== null ||
        localStorage.getItem(CONTENT_STORAGE_KEY) !== null ||
        localStorage.getItem(PROMOS_STORAGE_KEY) !== null
    );
  } catch {
    return false;
  }
}

export default function App() {
  const [viewMode, setViewMode] = useState<'storefront' | 'admin'>('storefront');
  const [activeCategory, setActiveCategory] = useState<CategorySlug>('all');
  const [collectionFilter, setCollectionFilter] = useState<CollectionFilter>('all');
  const [sizeFilter, setSizeFilter] = useState<string>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [maxPriceCents, setMaxPriceCents] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('recent');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [infoTopic, setInfoTopic] = useState<InfoTopic | null>(null);
  const [promoBannerVisible, setPromoBannerVisible] = useState(true);
  const [heroLoaded, setHeroLoaded] = useState(false);

  const [products, setProducts] = useState<Product[]>(() =>
    loadFromStorage<Product[]>(PRODUCTS_STORAGE_KEY, DEFAULT_PRODUCTS)
  );
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>(() =>
    loadFromStorage<PromoCode[]>(PROMOS_STORAGE_KEY, DEFAULT_PROMO_CODES)
  );
  const [siteContent, setSiteContent] = useState<SiteContent>(() => ({
    ...DEFAULT_SITE_CONTENT,
    ...loadFromStorage<Partial<SiteContent>>(CONTENT_STORAGE_KEY, {}),
  }));
  const [reviews, setReviews] = useState<ProductReview[]>(DEFAULT_REVIEWS);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [externalConfirmedOrder, setExternalConfirmedOrder] = useState<OrderRecord | null>(null);
  const [serverLegacyMigrated, setServerLegacyMigrated] = useState(true);
  const [hasLegacyLocalData, setHasLegacyLocalData] = useState<boolean>(() =>
    hasLegacyLocalCatalogData()
  );
  const [syncNoticeDismissed, setSyncNoticeDismissed] = useState(false);

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthStatus, setAdminAuthStatus] = useState<{
    needsSetup: boolean;
    stripeConfigured: boolean;
  }>({ needsSetup: false, stripeConfigured: false });
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [adminPromos, setAdminPromos] = useState<PromoCode[]>(() =>
    loadFromStorage<PromoCode[]>(PROMOS_STORAGE_KEY, DEFAULT_PROMO_CODES)
  );
  const [stockAlerts, setStockAlerts] = useState<StockAlert[]>([]);

  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    loadFromStorage<CartItem[]>(CART_STORAGE_KEY, [])
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    loadFromStorage<OrderRecord[]>(ORDERS_STORAGE_KEY, [])
  );
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    loadFromStorage<string[]>(WISHLIST_STORAGE_KEY, [])
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    loadFromStorage<string[]>(RECENT_STORAGE_KEY, [])
  );
  const [showScrollTop, setShowScrollTop] = useState(false);

  const refreshStorefront = useCallback(async () => {
    try {
      const res = await fetch('/api/store');
      if (!res.ok) return;
      const data = (await res.json()) as {
        products?: Product[];
        promos?: PromoCode[];
        siteContent?: SiteContent;
        reviews?: ProductReview[];
        stripeConfigured?: boolean;
        legacyMigrated?: boolean;
      };
      const isMigratedOnServer = Boolean(data.legacyMigrated);
      setServerLegacyMigrated(isMigratedOnServer);
      const localCatalogExists = hasLegacyLocalCatalogData();
      setHasLegacyLocalData(localCatalogExists);

      if (isMigratedOnServer || !localCatalogExists) {
        if (Array.isArray(data.products)) {
          setProducts(data.products);
          if (isMigratedOnServer) saveToStorage(PRODUCTS_STORAGE_KEY, data.products);
        }
        if (Array.isArray(data.promos)) {
          setPromoCodes(data.promos);
          if (isMigratedOnServer) saveToStorage(PROMOS_STORAGE_KEY, data.promos);
        }
        if (data.siteContent) {
          const mergedContent = { ...DEFAULT_SITE_CONTENT, ...data.siteContent };
          setSiteContent(mergedContent);
          if (isMigratedOnServer) saveToStorage(CONTENT_STORAGE_KEY, mergedContent);
        }
      } else if (Array.isArray(data.promos)) {
        setPromoCodes((prev) => {
          const existingCodes = new Set(prev.map((p) => p.code));
          const extra = data.promos!.filter((p) => !existingCodes.has(p.code));
          return extra.length > 0 ? [...extra, ...prev] : prev;
        });
      }

      if (Array.isArray(data.reviews)) setReviews(data.reviews);
      if (typeof data.stripeConfigured === 'boolean') setStripeConfigured(data.stripeConfigured);
    } catch {
      // Fallback safely to initial / localStorage state if offline
    }
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status');
      if (!res.ok) return;
      const data = (await res.json()) as {
        needsSetup: boolean;
        stripeConfigured: boolean;
      };
      setAdminAuthStatus({
        needsSetup: Boolean(data.needsSetup),
        stripeConfigured: Boolean(data.stripeConfigured),
      });
    } catch {
      // Ignore network hiccup
    }
  }, []);

  const migrateLegacyToServer = useCallback(
    async (token: string) => {
      if (!hasLegacyLocalCatalogData()) return;
      try {
        const localProducts = loadFromStorage<Product[]>(PRODUCTS_STORAGE_KEY, products);
        const localPromos = loadFromStorage<PromoCode[]>(PROMOS_STORAGE_KEY, promoCodes);
        const localContent = {
          ...DEFAULT_SITE_CONTENT,
          ...loadFromStorage<Partial<SiteContent>>(CONTENT_STORAGE_KEY, siteContent),
        };
        const localOrders = loadFromStorage<OrderRecord[]>(ORDERS_STORAGE_KEY, orders);

        const res = await fetch('/api/admin/migrate-legacy', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            products: localProducts,
            promos: localPromos,
            siteContent: localContent,
            orders: localOrders,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          products?: Product[];
          promos?: PromoCode[];
          siteContent?: SiteContent;
          orders?: OrderRecord[];
        };
        if (Array.isArray(data.products)) {
          setProducts(data.products);
          saveToStorage(PRODUCTS_STORAGE_KEY, data.products);
        }
        if (Array.isArray(data.promos)) {
          setAdminPromos(data.promos);
          setPromoCodes(data.promos.filter((p) => p.isActive));
          saveToStorage(PROMOS_STORAGE_KEY, data.promos);
        }
        if (data.siteContent) {
          const mergedContent = { ...DEFAULT_SITE_CONTENT, ...data.siteContent };
          setSiteContent(mergedContent);
          saveToStorage(CONTENT_STORAGE_KEY, mergedContent);
        }
        if (Array.isArray(data.orders)) setAdminOrders(data.orders);
        setServerLegacyMigrated(true);
      } catch {
        // Keep local data intact if migration fails
      }
    },
    [products, promoCodes, siteContent, orders]
  );

  const refreshAdminDashboard = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        orders?: OrderRecord[];
        promos?: PromoCode[];
        stockAlerts?: StockAlert[];
        stripeConfigured?: boolean;
      };
      if (Array.isArray(data.orders)) setAdminOrders(data.orders);
      if (Array.isArray(data.promos)) setAdminPromos(data.promos);
      if (Array.isArray(data.stockAlerts)) setStockAlerts(data.stockAlerts);
      if (typeof data.stripeConfigured === 'boolean') {
        setAdminAuthStatus((prev) => ({ ...prev, stripeConfigured: Boolean(data.stripeConfigured) }));
      }
    } catch {
      // Ignore network hiccup
    }
  }, []);

  useEffect(() => {
    void refreshStorefront();
    void refreshAdminStatus();

    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('stripe_session_id');
    if (sessionId) {
      fetch(`/api/checkout/verify?session_id=${encodeURIComponent(sessionId)}`)
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as { order?: OrderRecord };
          if (data.order) {
            setOrders((prev) => [
              data.order!,
              ...prev.filter((o) => o.id !== data.order!.id),
            ]);
            setCartItems([]);
            setExternalConfirmedOrder(data.order);
            setCartOpen(true);
            void refreshStorefront();
          }
        })
        .catch(() => {
          // Ignore verification network error
        })
        .finally(() => {
          window.history.replaceState({}, '', window.location.pathname);
        });
    }
  }, [refreshStorefront, refreshAdminStatus]);

  useEffect(() => {
    if (viewMode === 'admin') {
      void refreshAdminStatus();
      if (adminToken) {
        void refreshAdminDashboard(adminToken);
      }
    }
  }, [viewMode, adminToken, refreshAdminStatus, refreshAdminDashboard]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(recentIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentIds]);

  useEffect(() => {
    function handleScroll() {
      setShowScrollTop(window.scrollY > 520);
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (activeCategory !== 'all' && p.category !== activeCategory) continue;
      for (const s of p.sizes) set.add(s);
    }
    return Array.from(set);
  }, [products, activeCategory]);

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.brand) set.add(p.brand);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [products]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (activeCategory !== 'all' && p.category !== activeCategory) continue;
      for (const c of p.colors) set.add(c);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [products, activeCategory]);

  const reviewStatsByProduct = useMemo(() => {
    const map: Record<string, { avg: number; count: number }> = {};
    const totals: Record<string, { sum: number; count: number }> = {};
    for (const rev of reviews) {
      const current = totals[rev.productId] || { sum: 0, count: 0 };
      totals[rev.productId] = {
        sum: current.sum + rev.rating,
        count: current.count + 1,
      };
    }
    for (const [productId, stat] of Object.entries(totals)) {
      map[productId] = {
        avg: stat.sum / stat.count,
        count: stat.count,
      };
    }
    return map;
  }, [reviews]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (activeCategory !== 'all') {
      list = list.filter((p) => p.category === activeCategory);
    }

    if (collectionFilter === 'new') {
      list = list.filter((p) => p.isNew);
    } else if (collectionFilter === 'best-seller') {
      list = list.filter((p) => p.isBestSeller);
    } else if (collectionFilter === 'promo') {
      list = list.filter(
        (p) => typeof p.compareAtPriceCents === 'number' && p.compareAtPriceCents > p.priceCents
      );
    } else if (collectionFilter === 'favorites') {
      list = list.filter((p) => wishlistIds.includes(p.id));
    }

    if (sizeFilter !== 'all') {
      list = list.filter((p) => p.sizes.includes(sizeFilter));
    }

    if (brandFilter !== 'all') {
      list = list.filter((p) => p.brand === brandFilter);
    }

    if (colorFilter !== 'all') {
      list = list.filter((p) => p.colors.includes(colorFilter));
    }

    if (maxPriceCents > 0) {
      list = list.filter((p) => p.priceCents <= maxPriceCents);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q) ||
          (p.brand ? p.brand.toLowerCase().includes(q) : false)
      );
    }

    if (sortBy === 'price-asc') {
      list.sort((a, b) => a.priceCents - b.priceCents);
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => b.priceCents - a.priceCents);
    } else if (sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    }

    return list;
  }, [
    products,
    activeCategory,
    collectionFilter,
    sizeFilter,
    brandFilter,
    colorFilter,
    maxPriceCents,
    searchQuery,
    sortBy,
    wishlistIds,
  ]);

  function addToCart(product: Product, color: string, size: string, quantity: number) {
    const sizeLimit = product.sizeStocks
      ? (product.sizeStocks[size] ?? 0)
      : product.stock;
    if (sizeLimit <= 0) return;

    setCartItems((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.productId === product.id && item.color === color && item.size === size
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(sizeLimit, next[idx].quantity + quantity),
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          categoryLabel: product.categoryLabel,
          priceCents: product.priceCents,
          imageUrl: getProductImages(product)[0],
          blueprint: product.blueprint,
          color,
          size,
          quantity: Math.min(sizeLimit, quantity),
        },
      ];
    });
  }

  function updateCartQuantity(productId: string, color: string, size: string, qty: number) {
    if (qty <= 0) {
      removeCartItem(productId, color, size);
      return;
    }
    setCartItems((prev) =>
      prev.map((item) =>
        item.productId === productId && item.color === color && item.size === size
          ? { ...item, quantity: Math.min(99, qty) }
          : item
      )
    );
  }

  function removeCartItem(productId: string, color: string, size: string) {
    setCartItems((prev) =>
      prev.filter(
        (item) =>
          !(item.productId === productId && item.color === color && item.size === size)
      )
    );
  }

  async function handleSubmitOrder(payload: {
    items: CartItem[];
    promoCode?: string;
    shipping: ShippingDetails;
  }): Promise<{
    ok: boolean;
    error?: string;
    order?: OrderRecord;
    checkoutUrl?: string;
    loyaltyPoints?: number;
  }> {
    try {
      if (payload.shipping.paymentMethod === 'card' && stripeConfigured) {
        const stripeRes = await fetch('/api/checkout/stripe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const stripeData = (await stripeRes.json()) as {
          stripeConfigured?: boolean;
          checkoutUrl?: string;
          error?: string;
        };
        if (!stripeRes.ok) {
          return { ok: false, error: stripeData.error || 'Erreur de paiement Stripe.' };
        }
        if (stripeData.stripeConfigured && stripeData.checkoutUrl) {
          return { ok: true, checkoutUrl: stripeData.checkoutUrl };
        }
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        order?: OrderRecord;
        loyaltyPoints?: number;
        error?: string;
      };
      if (!res.ok || !data.order) {
        return { ok: false, error: data.error || 'Impossible de valider la commande.' };
      }

      setOrders((prev) => [data.order!, ...prev.filter((o) => o.id !== data.order!.id)]);
      setCartItems([]);
      void refreshStorefront();
      return { ok: true, order: data.order, loyaltyPoints: data.loyaltyPoints };
    } catch {
      return { ok: false, error: 'Erreur de connexion avec le serveur.' };
    }
  }

  function handleNavigateCatalog(cat: CategorySlug, filter: CollectionFilter = 'all') {
    setSelectedProduct(null);
    setActiveCategory(cat);
    setCollectionFilter(filter);
    setSizeFilter('all');
    window.setTimeout(() => {
      document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  }

  function resetAllFilters() {
    setActiveCategory('all');
    setCollectionFilter('all');
    setSizeFilter('all');
    setBrandFilter('all');
    setColorFilter('all');
    setMaxPriceCents(0);
    setSearchQuery('');
    setSortBy('recent');
  }

  function openProductDetail(product: Product) {
    setSelectedProduct(product);
    setRecentIds((prev) => [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 4));
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, viewCount: (p.viewCount || 0) + 1 } : p))
    );
    void fetch(`/api/products/${encodeURIComponent(product.id)}/view`, { method: 'POST' }).catch(
      () => undefined
    );
  }

  function toggleFavorite(product: Product) {
    setWishlistIds((prev) =>
      prev.includes(product.id)
        ? prev.filter((id) => id !== product.id)
        : [product.id, ...prev]
    );
  }

  function handleReorder(order: OrderRecord) {
    for (const item of order.items) {
      const liveProduct = products.find((p) => p.id === item.productId);
      if (liveProduct && liveProduct.stock > 0) {
        addToCart(liveProduct, item.color, item.size, Math.min(item.quantity, liveProduct.stock));
      }
    }
    setOrdersOpen(false);
    setCartOpen(true);
  }

  async function handleSubmitReview(payload: {
    productId: string;
    authorName: string;
    rating: number;
    fitFeedback: 'petit' | 'normal' | 'grand';
    comment: string;
  }): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { review?: ProductReview; error?: string };
      if (!res.ok || !data.review) {
        return { ok: false, error: data.error || 'Impossible de publier votre avis.' };
      }
      setReviews((prev) => [data.review!, ...prev]);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Erreur réseau lors de la publication.' };
    }
  }

  async function handleSubscribeStockAlert(
    productId: string,
    size: string,
    email: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch('/api/stock-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, size, email }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        return { ok: false, error: data.error || 'Email invalide.' };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Erreur de connexion au serveur.' };
    }
  }

  async function adminFetch(url: string, options: RequestInit = {}) {
    if (!adminToken) return null;
    const res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${adminToken}`,
      },
    });
    if (res.status === 401) {
      setAdminToken(null);
      return null;
    }
    return res;
  }

  async function handleExportOrdersCsv() {
    const res = await adminFetch('/api/admin/export/orders.csv');
    if (!res || !res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'commandes-yy-store.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const relatedProducts = useMemo(() => {
    if (!selectedProduct) return [];
    return products.filter((p) => p.id !== selectedProduct.id).slice(0, 4);
  }, [products, selectedProduct]);

  const bestSellerProducts = useMemo(() => {
    return products.filter((p) => p.isBestSeller).slice(0, 4);
  }, [products]);

  const recentProducts = useMemo(() => {
    return recentIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p))
      .slice(0, 4);
  }, [recentIds, products]);

  const heroBannerSrc = siteContent.heroImageUrl || HERO_IMAGE_URL;
  const storyBannerSrc = siteContent.storyImageUrl || STORY_IMAGE_URL;

  if (viewMode === 'admin') {
    return (
      <AdminDashboard
        adminEmail={ADMIN_EMAIL}
        adminToken={adminToken}
        adminAuthStatus={adminAuthStatus}
        products={products}
        orders={adminOrders}
        promoCodes={adminPromos}
        stockAlerts={stockAlerts}
        siteContent={siteContent}
        onLoginSuccess={(token) => {
          setAdminToken(token);
          setAdminAuthStatus((prev) => ({ ...prev, needsSetup: false }));
          void (async () => {
            if (!serverLegacyMigrated && hasLegacyLocalCatalogData()) {
              await migrateLegacyToServer(token);
            }
            await refreshAdminDashboard(token);
          })();
        }}
        onLogoutAdmin={() => setAdminToken(null)}
        onAddProduct={async (newProduct) => {
          const res = await adminFetch('/api/admin/products', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newProduct),
          });
          if (res?.ok) {
            const data = (await res.json()) as { product?: Product };
            if (data.product) {
              setProducts((prev) => {
                const next = [data.product!, ...prev];
                saveToStorage(PRODUCTS_STORAGE_KEY, next);
                return next;
              });
              setServerLegacyMigrated(true);
            }
          }
        }}
        onUpdateProduct={async (updated) => {
          const res = await adminFetch(`/api/admin/products/${encodeURIComponent(updated.id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updated),
          });
          if (res?.ok) {
            const data = (await res.json()) as { product?: Product };
            const finalProd = data.product || updated;
            setProducts((prev) => {
              const next = prev.map((p) => (p.id === finalProd.id ? finalProd : p));
              saveToStorage(PRODUCTS_STORAGE_KEY, next);
              return next;
            });
            setSelectedProduct((prev) => (prev?.id === finalProd.id ? finalProd : prev));
            setServerLegacyMigrated(true);
          }
        }}
        onDeleteProduct={async (productId) => {
          const res = await adminFetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
            method: 'DELETE',
          });
          if (res?.ok) {
            setProducts((prev) => {
              const next = prev.filter((p) => p.id !== productId);
              saveToStorage(PRODUCTS_STORAGE_KEY, next);
              return next;
            });
            if (selectedProduct?.id === productId) setSelectedProduct(null);
            setServerLegacyMigrated(true);
          }
        }}
        onResetCatalog={async () => {
          const res = await adminFetch('/api/admin/products/reset', { method: 'POST' });
          if (res?.ok) {
            const data = (await res.json()) as { products?: Product[] };
            if (Array.isArray(data.products)) {
              setProducts(data.products);
              saveToStorage(PRODUCTS_STORAGE_KEY, data.products);
              setServerLegacyMigrated(true);
            }
          }
        }}
        onUpdateOrderStatus={async (orderId, status) => {
          const res = await adminFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
          });
          if (res?.ok) {
            setAdminOrders((prev) =>
              prev.map((o) => (o.id === orderId ? { ...o, status } : o))
            );
            setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
          }
        }}
        onExportOrdersCsv={() => {
          void handleExportOrdersCsv();
        }}
        onAddPromo={async (promo) => {
          const res = await adminFetch('/api/admin/promos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(promo),
          });
          if (res?.ok) {
            const data = (await res.json()) as { promo?: PromoCode };
            if (data.promo) {
              setAdminPromos((prev) => {
                const next = [data.promo!, ...prev];
                saveToStorage(PROMOS_STORAGE_KEY, next);
                return next;
              });
              setServerLegacyMigrated(true);
              void refreshStorefront();
            }
          }
        }}
        onTogglePromo={async (promoId) => {
          const res = await adminFetch(`/api/admin/promos/${encodeURIComponent(promoId)}/toggle`, {
            method: 'PATCH',
          });
          if (res?.ok) {
            const data = (await res.json()) as { promos?: PromoCode[] };
            if (Array.isArray(data.promos)) {
              setAdminPromos(data.promos);
              saveToStorage(PROMOS_STORAGE_KEY, data.promos);
              setServerLegacyMigrated(true);
              void refreshStorefront();
            }
          }
        }}
        onDeletePromo={async (promoId) => {
          const res = await adminFetch(`/api/admin/promos/${encodeURIComponent(promoId)}`, {
            method: 'DELETE',
          });
          if (res?.ok) {
            setAdminPromos((prev) => {
              const next = prev.filter((p) => p.id !== promoId);
              saveToStorage(PROMOS_STORAGE_KEY, next);
              return next;
            });
            setServerLegacyMigrated(true);
            void refreshStorefront();
          }
        }}
        onDeleteStockAlert={async (alertId) => {
          const res = await adminFetch(`/api/admin/stock-alerts/${encodeURIComponent(alertId)}`, {
            method: 'DELETE',
          });
          if (res?.ok) {
            setStockAlerts((prev) => prev.filter((a) => a.id !== alertId));
          }
        }}
        onSaveSiteContent={async (updatedContent) => {
          const res = await adminFetch('/api/admin/content', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedContent),
          });
          if (res?.ok) {
            const data = (await res.json()) as { siteContent?: SiteContent };
            if (data.siteContent) {
              const merged = { ...DEFAULT_SITE_CONTENT, ...data.siteContent };
              setSiteContent(merged);
              saveToStorage(CONTENT_STORAGE_KEY, merged);
              setServerLegacyMigrated(true);
            }
          }
        }}
        onResetSiteContent={async () => {
          const res = await adminFetch('/api/admin/content/reset', { method: 'POST' });
          if (res?.ok) {
            const data = (await res.json()) as { siteContent?: SiteContent };
            if (data.siteContent) {
              const merged = { ...DEFAULT_SITE_CONTENT, ...data.siteContent };
              setSiteContent(merged);
              saveToStorage(CONTENT_STORAGE_KEY, merged);
              setServerLegacyMigrated(true);
            }
          }
        }}
        onExitAdmin={() => {
          setViewMode('storefront');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  return (
    <div id="top" className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
      {/* Slim Dismissible Promo Bar (<= 40px) */}
      {promoBannerVisible && (
        <div className="relative flex h-9 items-center justify-center border-b border-zinc-800 bg-zinc-900 px-10 text-center text-xs text-zinc-300">
          <p className="truncate">
            <span className="font-semibold text-amber-400">
              {siteContent.promoBannerHighlight}
            </span>{' '}
            {siteContent.promoBannerText}
          </p>
          <button
            type="button"
            onClick={() => setPromoBannerVisible(false)}
            aria-label="Masquer la bannière promotionnelle"
            className="absolute right-3 flex h-7 w-7 items-center justify-center rounded text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Courir-style Uppercase Navigation Header */}
      <Header
        brandName={siteContent.brandName}
        activeCategory={activeCategory}
        activeCollection={collectionFilter}
        onSelectCategory={(slug) => {
          setSelectedProduct(null);
          setActiveCategory(slug);
          setCollectionFilter('all');
          setSizeFilter('all');
        }}
        onSelectCollection={(filter) => {
          setSelectedProduct(null);
          setCollectionFilter(filter);
          setSizeFilter('all');
        }}
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSelectedProduct(null);
          setSearchQuery(q);
        }}
        onOpenFavorites={() => handleNavigateCatalog('all', 'favorites')}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenAdmin={() => {
          setViewMode('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateHome={() => {
          setSelectedProduct(null);
          resetAllFilters();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {!serverLegacyMigrated && hasLegacyLocalData && !syncNoticeDismissed && (
        <div className="border-b border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-200 sm:px-6">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
            <p>
              Vos anciens articles et textes ont été restaurés depuis ce navigateur. Déverrouillez
              l’espace <strong className="text-amber-300">Admin</strong> une fois pour les
              publier définitivement sur le serveur.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setViewMode('admin');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="h-8 bg-amber-400 px-3 text-[11px] font-extrabold uppercase tracking-wider text-zinc-950 transition-colors hover:bg-amber-300 cursor-pointer"
              >
                Synchroniser dans Admin
              </button>
              <button
                type="button"
                onClick={() => setSyncNoticeDismissed(true)}
                aria-label="Fermer l’avis de synchronisation"
                className="flex h-8 w-8 items-center justify-center text-amber-300 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        {selectedProduct ? (
          <ProductDetailView
            product={selectedProduct}
            relatedProducts={relatedProducts}
            reviews={reviews.filter((r) => r.productId === selectedProduct.id)}
            allReviews={reviews}
            isFavorite={wishlistIds.includes(selectedProduct.id)}
            favoriteIds={wishlistIds}
            onToggleFavorite={toggleFavorite}
            onBack={() => setSelectedProduct(null)}
            onSelectProduct={openProductDetail}
            onAddToCart={addToCart}
            onOpenCart={() => setCartOpen(true)}
            onSubmitReview={handleSubmitReview}
            onSubscribeStockAlert={handleSubscribeStockAlert}
          />
        ) : (
          <>
            {/* Section 1: Compact Editorial Hero Campaign */}
            <section className="border-b border-zinc-800 bg-zinc-950">
              <div className="mx-auto grid max-w-[1400px] items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-12">
                <div className="lg:col-span-7">
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-400">
                    {siteContent.heroEyebrow}
                  </p>
                  <h1
                    className="mt-3 max-w-2xl font-display font-extrabold uppercase leading-[1.04] tracking-tight text-white"
                    style={{ fontSize: 'clamp(2rem, 3.8vw, 3.35rem)' }}
                  >
                    {siteContent.heroTitle}
                  </h1>
                  <p className="mt-4 max-w-lg text-sm leading-relaxed text-zinc-300 sm:text-base">
                    {siteContent.heroDescription}
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleNavigateCatalog('all', 'all')}
                      className="inline-flex h-11 items-center gap-2 bg-white px-6 text-xs font-extrabold uppercase tracking-wider text-zinc-950 transition-colors duration-150 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
                    >
                      <span>{siteContent.heroPrimaryCta}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigateCatalog('all', 'promo')}
                      className="inline-flex h-11 items-center border border-white/30 bg-zinc-900 px-6 text-xs font-extrabold uppercase tracking-wider text-white transition-colors duration-150 hover:border-amber-400 hover:text-amber-400 whitespace-nowrap cursor-pointer"
                    >
                      {siteContent.heroSecondaryCta}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 lg:flex lg:justify-end">
                  <div className="relative aspect-[4/3] w-full max-w-[360px] overflow-hidden border border-zinc-800 bg-zinc-900 sm:max-w-[400px]">
                    <img
                      src={heroBannerSrc}
                      alt={`Campagne ${siteContent.brandName}`}
                      referrerPolicy="no-referrer"
                      onLoad={() => setHeroLoaded(true)}
                      className={`h-full w-full object-cover object-center transition-opacity duration-500 ${
                        heroLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Courir-style 4-Column Category Universes ("Nos Univers") */}
            <section className="border-b border-zinc-800/80 bg-zinc-950">
              <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
                      Sélection par univers
                    </p>
                    <h2 className="mt-1 font-display text-xl font-extrabold uppercase tracking-tight text-white sm:text-2xl">
                      Explorer les rayons
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNavigateCatalog('all', 'all')}
                    className="text-xs font-bold uppercase tracking-wider text-zinc-400 transition-colors hover:text-amber-400 whitespace-nowrap cursor-pointer"
                  >
                    Tout voir →
                  </button>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {CATEGORIES.filter((c) => c.slug !== 'all').map((cat) => {
                    const catProducts = products.filter((p) => p.category === cat.slug);
                    const featured = catProducts[0];
                    const featuredImg = featured ? getProductImages(featured)[0] : undefined;
                    return (
                      <button
                        key={cat.slug}
                        type="button"
                        onClick={() => handleNavigateCatalog(cat.slug, 'all')}
                        className="group relative aspect-[4/3] overflow-hidden border border-zinc-800 bg-zinc-900 text-left cursor-pointer"
                      >
                        <ProductVisual
                          imageUrl={featuredImg}
                          blueprint={featured?.blueprint}
                          alt={cat.label}
                          colorName={featured?.colors[0]}
                          className="transition-transform duration-500 group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/30 to-transparent"
                        />
                        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
                          <div>
                            <p className="font-display text-sm font-extrabold uppercase tracking-wider text-white sm:text-base">
                              {cat.label}
                            </p>
                            <p className="font-mono text-[11px] text-zinc-300 tabular-nums">
                              {catProducts.length}{' '}
                              {catProducts.length > 1 ? 'articles' : 'article'}
                            </p>
                          </div>
                          <ArrowRight
                            className="h-4 w-4 shrink-0 text-amber-400 transition-transform group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Section 3: Courir-style "Les Incontournables" (Best-Sellers Row) */}
            {bestSellerProducts.length > 0 && (
              <section className="border-b border-zinc-800/80 bg-zinc-900/20">
                <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 lg:px-8">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
                        Sélection du moment
                      </p>
                      <h2 className="mt-1 font-display text-xl font-extrabold uppercase tracking-tight text-white sm:text-2xl">
                        Les Incontournables
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigateCatalog('all', 'best-seller')}
                      className="text-xs font-bold uppercase tracking-wider text-zinc-300 transition-colors hover:text-amber-400 whitespace-nowrap cursor-pointer"
                    >
                      Voir les top ventes →
                    </button>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {bestSellerProducts.map((product) => {
                      const stat = reviewStatsByProduct[product.id];
                      return (
                        <ProductCard
                          key={`best-${product.id}`}
                          product={product}
                          isFavorite={wishlistIds.includes(product.id)}
                          onToggleFavorite={toggleFavorite}
                          onSelect={openProductDetail}
                          onQuickAdd={(p, size) => addToCart(p, p.colors[0], size || p.sizes[0], 1)}
                          averageRating={stat?.avg}
                          reviewCount={stat?.count}
                        />
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* Section 4: Full Courir-style Catalog & Filter Toolbar */}
            <section id="collection" className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
              <div className="flex flex-col gap-5 border-b border-zinc-800 pb-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                      {siteContent.catalogEyebrow}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-extrabold uppercase tracking-tight text-white sm:text-3xl">
                      {activeCategory === 'all'
                        ? siteContent.catalogTitleAll
                        : CATEGORIES.find((c) => c.slug === activeCategory)?.label}
                    </h2>
                  </div>

                  <p className="font-mono text-xs tabular-nums text-zinc-400">
                    {filteredProducts.length}{' '}
                    {filteredProducts.length > 1 ? 'articles trouvés' : 'article trouvé'}
                  </p>
                </div>

                {/* Courir-style Filter Strip */}
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div
                        className="inline-flex flex-wrap items-center gap-1 border border-zinc-800 bg-zinc-900/70 p-1"
                        role="tablist"
                        aria-label="Filtrer par catégorie"
                      >
                        {CATEGORIES.map((cat) => {
                          const active = activeCategory === cat.slug;
                          return (
                            <button
                              key={cat.slug}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => {
                                setActiveCategory(cat.slug);
                                setSizeFilter('all');
                                setColorFilter('all');
                              }}
                              className={`h-9 px-3.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                active
                                  ? 'bg-white text-zinc-950'
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              {cat.label}
                            </button>
                          );
                        })}
                      </div>

                      <div
                        className="inline-flex flex-wrap items-center gap-1 border border-zinc-800 bg-zinc-900/70 p-1"
                        role="tablist"
                        aria-label="Filtrer par sélection"
                      >
                        {(
                          [
                            { id: 'all', label: 'Tout' },
                            { id: 'new', label: 'Nouveautés' },
                            { id: 'best-seller', label: 'Meilleures ventes' },
                            { id: 'promo', label: 'Promotions' },
                            { id: 'favorites', label: `Favoris (${wishlistIds.length})` },
                          ] as { id: CollectionFilter; label: string }[]
                        ).map((tab) => {
                          const active = collectionFilter === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setCollectionFilter(tab.id)}
                              className={`h-9 px-3 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                active
                                  ? 'bg-amber-400 text-zinc-950'
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Courir Faceted Row: Size + Color + Brand + Max Price + Search + Sort */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      value={sizeFilter}
                      onChange={(e) => setSizeFilter(e.target.value)}
                      aria-label="Filtrer par taille ou pointure"
                      className="h-10 cursor-pointer border border-zinc-800 bg-zinc-900 px-3 text-xs font-bold uppercase tracking-wider text-zinc-200 focus:border-amber-400 focus:outline-none"
                    >
                      <option value="all">Toutes tailles</option>
                      {availableSizes.map((size) => (
                        <option key={size} value={size}>
                          Taille {size}
                        </option>
                      ))}
                    </select>

                    <select
                      value={colorFilter}
                      onChange={(e) => setColorFilter(e.target.value)}
                      aria-label="Filtrer par coloris"
                      className="h-10 cursor-pointer border border-zinc-800 bg-zinc-900 px-3 text-xs font-bold uppercase tracking-wider text-zinc-200 focus:border-amber-400 focus:outline-none"
                    >
                      <option value="all">Tous coloris</option>
                      {availableColors.map((color) => (
                        <option key={color} value={color}>
                          {color}
                        </option>
                      ))}
                    </select>

                    {availableBrands.length > 0 && (
                      <select
                        value={brandFilter}
                        onChange={(e) => setBrandFilter(e.target.value)}
                        aria-label="Filtrer par marque"
                        className="h-10 cursor-pointer border border-zinc-800 bg-zinc-900 px-3 text-xs font-bold uppercase tracking-wider text-zinc-200 focus:border-amber-400 focus:outline-none"
                      >
                        <option value="all">Toutes marques</option>
                        {availableBrands.map((brand) => (
                          <option key={brand} value={brand}>
                            {brand}
                          </option>
                        ))}
                      </select>
                    )}

                    <select
                      value={maxPriceCents}
                      onChange={(e) => setMaxPriceCents(Number(e.target.value))}
                      aria-label="Filtrer par budget maximum"
                      className="h-10 cursor-pointer border border-zinc-800 bg-zinc-900 px-3 text-xs font-bold uppercase tracking-wider text-zinc-200 focus:border-amber-400 focus:outline-none"
                    >
                      <option value={0}>Tout budget</option>
                      <option value={5000}>Moins de 50 €</option>
                      <option value={10000}>Moins de 100 €</option>
                      <option value={15000}>Moins de 150 €</option>
                    </select>

                    <div className="relative min-w-48 flex-1">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Rechercher un article, une marque..."
                        aria-label="Rechercher un article"
                        className={`h-10 w-full border border-zinc-800 bg-zinc-900 pl-9 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none ${
                          searchQuery ? 'pr-9' : 'pr-3'
                        }`}
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Effacer la recherche"
                          className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="relative">
                      <SlidersHorizontal
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
                        aria-hidden="true"
                      />
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        aria-label="Trier les articles"
                        className="h-10 cursor-pointer appearance-none border border-zinc-800 bg-zinc-900 pl-9 pr-8 text-xs font-bold uppercase tracking-wider text-zinc-200 focus:border-amber-400 focus:outline-none"
                      >
                        <option value="recent">Plus récents</option>
                        <option value="price-asc">Prix croissant</option>
                        <option value="price-desc">Prix décroissant</option>
                        <option value="name">Nom (A–Z)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4-Column Courir Product Grid */}
              {filteredProducts.length === 0 ? (
                <div className="mt-10 border border-zinc-800 bg-zinc-900/40 px-6 py-14 text-center">
                  <p className="font-display text-lg font-bold uppercase text-white">
                    Aucun article ne correspond à ces critères
                  </p>
                  <p className="mt-2 text-sm text-zinc-400">
                    Modifiez votre recherche ou réinitialisez les filtres actifs.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-6 h-10 bg-white px-6 text-xs font-extrabold uppercase tracking-wider text-zinc-950 transition-colors hover:bg-amber-400 cursor-pointer"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              ) : (
                <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {filteredProducts.map((product) => {
                    const stat = reviewStatsByProduct[product.id];
                    return (
                      <ProductCard
                        key={product.id}
                        product={product}
                        isFavorite={wishlistIds.includes(product.id)}
                        onToggleFavorite={toggleFavorite}
                        onSelect={openProductDetail}
                        onQuickAdd={(p, size) => addToCart(p, p.colors[0], size || p.sizes[0], 1)}
                        averageRating={stat?.avg}
                        reviewCount={stat?.count}
                      />
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recently Viewed Products */}
            {recentProducts.length > 0 && (
              <section className="border-t border-zinc-800/80 bg-zinc-950">
                <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 lg:px-8">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-500">
                        Accès rapide
                      </p>
                      <h2 className="mt-1 font-display text-xl font-extrabold uppercase text-white sm:text-2xl">
                        Consultés récemment
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecentIds([])}
                      className="text-xs font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
                    >
                      Effacer l’historique
                    </button>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {recentProducts.map((product) => {
                      const stat = reviewStatsByProduct[product.id];
                      return (
                        <ProductCard
                          key={`recent-${product.id}`}
                          product={product}
                          isFavorite={wishlistIds.includes(product.id)}
                          onToggleFavorite={toggleFavorite}
                          onSelect={openProductDetail}
                          onQuickAdd={(p, size) => addToCart(p, p.colors[0], size || p.sizes[0], 1)}
                          averageRating={stat?.avg}
                          reviewCount={stat?.count}
                        />
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* Section 5: Brand Story & Service Guarantees */}
            <section className="border-t border-zinc-800/80 bg-zinc-900/25">
              <div className="mx-auto max-w-[1400px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
                <div className="grid items-stretch gap-8 overflow-hidden border border-zinc-800 bg-zinc-950 lg:grid-cols-12">
                  <div className="relative aspect-[4/3] overflow-hidden bg-zinc-900 lg:col-span-5 lg:aspect-auto">
                    <img
                      src={storyBannerSrc}
                      alt="Détail matière laine et cuir atelier YY STORE"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="flex flex-col justify-between p-8 sm:p-10 lg:col-span-7 lg:p-12">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                        {siteContent.storyEyebrow}
                      </p>
                      <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                        {siteContent.storyTitle}
                      </h2>
                      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-300">
                        {siteContent.storyBody}
                      </p>

                      <div className="mt-8 grid gap-5 border-t border-zinc-800 pt-7 sm:grid-cols-3">
                        <div className="flex items-start gap-3">
                          <Truck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {siteContent.guarantee1Title}
                            </p>
                            <p className="mt-0.5 text-xs text-zinc-400">
                              {siteContent.guarantee1Subtitle}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {siteContent.guarantee2Title}
                            </p>
                            <p className="mt-0.5 text-xs text-zinc-400">
                              {siteContent.guarantee2Subtitle}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {siteContent.guarantee3Title}
                            </p>
                            <p className="mt-0.5 text-xs text-zinc-400">
                              {siteContent.guarantee3Subtitle}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Full-width aligned proof strip */}
                    <div className="mt-8 grid grid-cols-3 gap-4 border-t border-zinc-800 pt-6 tabular-nums">
                      <div>
                        <p className="font-mono text-xl font-bold text-white">
                          {siteContent.stat1Value}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">{siteContent.stat1Label}</p>
                      </div>
                      <div>
                        <p className="font-mono text-xl font-bold text-white">
                          {siteContent.stat2Value}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">{siteContent.stat2Label}</p>
                      </div>
                      <div>
                        <p className="font-mono text-xl font-bold text-white">
                          {siteContent.stat3Value}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">{siteContent.stat3Label}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800 bg-zinc-950">
        <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  setSelectedProduct(null);
                  resetAllFilters();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-label={siteContent.brandName}
                className="inline-flex items-center"
              >
                <img
                  src="/assets/aistudio/Capture_d__cran_2026-12-15_012205_e25a8520.png"
                  alt={siteContent.brandName}
                  className="h-7 w-auto object-contain mix-blend-screen select-none"
                />
              </a>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                {siteContent.footerTagline}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                Boutique
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigateCatalog('all', 'all')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Tous les produits
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigateCatalog('streetwear', 'all')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Streetwear
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigateCatalog('sneakers', 'all')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Sneakers
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigateCatalog('all', 'promo')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Promotions
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                Aide &amp; suivi
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
                <li>
                  <button
                    type="button"
                    onClick={() => setAccountOpen(true)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Compte &amp; Fidélité YY
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setOrdersOpen(true)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Mes commandes ({orders.length})
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavigateCatalog('all', 'favorites')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Mes favoris ({wishlistIds.length})
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoTopic('livraison-retours')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Livraison &amp; retours
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoTopic('faq')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Questions fréquentes
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoTopic('contact')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Nous contacter
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                Informations
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
                <li>
                  <button
                    type="button"
                    onClick={() => setViewMode('admin')}
                    className="font-medium text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
                  >
                    Espace administrateur
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoTopic('mentions-legales')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Mentions légales
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoTopic('cgv')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Conditions générales de vente
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoTopic('confidentialite')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Politique de confidentialité
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800/80 pt-6 text-xs text-zinc-500">
            <p>
              © {new Date().getFullYear()} {siteContent.brandName}. Tous droits réservés.
            </p>
            <p>{siteContent.footerRightNote}</p>
          </div>
        </div>
      </footer>

      {/* Slide-over Cart & Checkout Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cartItems}
        promoCodes={promoCodes}
        stripeConfigured={stripeConfigured}
        externalConfirmedOrder={externalConfirmedOrder}
        onClearExternalConfirmation={() => setExternalConfirmedOrder(null)}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={updateCartQuantity}
        onRemoveItem={removeCartItem}
        onClearCart={() => setCartItems([])}
        onSubmitOrder={handleSubmitOrder}
        onOpenOrdersHistory={() => setOrdersOpen(true)}
      />

      {/* Customer Account & Loyalty Club Dialog */}
      <AccountLoyaltyDialog
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        onApplyPromoToCart={(promo) => {
          setPromoCodes((prev) => [promo, ...prev.filter((p) => p.code !== promo.code)]);
        }}
        onReorder={handleReorder}
      />

      {/* Order Tracking & Help Dialogs */}
      <OrdersDialog
        open={ordersOpen}
        orders={orders}
        onClose={() => setOrdersOpen(false)}
        onReorder={handleReorder}
      />
      <InfoDialog
        topic={infoTopic}
        brandName={siteContent.brandName}
        contactEmail={siteContent.contactEmail}
        onClose={() => setInfoTopic(null)}
      />

      {showScrollTop && !cartOpen && !ordersOpen && !accountOpen && !infoTopic && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Revenir en haut de la page"
          className="fixed bottom-6 right-6 z-30 flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900/90 text-zinc-200 shadow-xl backdrop-blur-sm transition-colors hover:border-amber-400 hover:text-amber-400 cursor-pointer"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
