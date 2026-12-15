import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { Header } from './components/Header';
import { InfoDialog, OrdersDialog } from './components/InfoAndOrdersDialog';
import { ProductCard } from './components/ProductCard';
import { ProductDetailView } from './components/ProductDetailView';
import {
  CATEGORIES,
  DEFAULT_SITE_CONTENT,
  HERO_IMAGE_URL,
  PRODUCTS as DEFAULT_PRODUCTS,
  PROMO_CODES as DEFAULT_PROMO_CODES,
  getProductImages,
} from './data/catalog';
import {
  CartItem,
  CategorySlug,
  CollectionFilter,
  InfoTopic,
  OrderRecord,
  Product,
  PromoCode,
  SiteContent,
  SortOption,
} from './types/store';

const PRODUCTS_STORAGE_KEY = 'yy-store-products-v1';
const PROMOS_STORAGE_KEY = 'yy-store-promos-v1';
const CONTENT_STORAGE_KEY = 'yy-store-content-v1';
const CART_STORAGE_KEY = 'yy-store-cart-v1';
const ORDERS_STORAGE_KEY = 'yy-store-orders-v1';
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

export default function App() {
  const [viewMode, setViewMode] = useState<'storefront' | 'admin'>('admin');
  const [activeCategory, setActiveCategory] = useState<CategorySlug>('all');
  const [collectionFilter, setCollectionFilter] = useState<CollectionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('recent');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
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
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    loadFromStorage<CartItem[]>(CART_STORAGE_KEY, [])
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    loadFromStorage<OrderRecord[]>(ORDERS_STORAGE_KEY, [])
  );

  useEffect(() => {
    try {
      localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
    } catch {
      // Ignore storage quota errors
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem(PROMOS_STORAGE_KEY, JSON.stringify(promoCodes));
    } catch {
      // Ignore storage quota errors
    }
  }, [promoCodes]);

  useEffect(() => {
    try {
      localStorage.setItem(CONTENT_STORAGE_KEY, JSON.stringify(siteContent));
    } catch {
      // Ignore storage quota errors
    }
  }, [siteContent]);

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

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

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
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q)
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
  }, [products, activeCategory, collectionFilter, searchQuery, sortBy]);

  function addToCart(product: Product, color: string, size: string, quantity: number) {
    setCartItems((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.productId === product.id && item.color === color && item.size === size
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(product.stock, next[idx].quantity + quantity),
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
          quantity,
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

  function handlePlaceOrder(order: OrderRecord) {
    setOrders((prev) => [order, ...prev]);
    setProducts((prev) =>
      prev.map((product) => {
        const orderedQty = order.items
          .filter((i) => i.productId === product.id)
          .reduce((sum, i) => sum + i.quantity, 0);
        if (orderedQty === 0) return product;
        return { ...product, stock: Math.max(0, product.stock - orderedQty) };
      })
    );
    setCartItems([]);
  }

  function handleNavigateCatalog(cat: CategorySlug, filter: CollectionFilter = 'all') {
    setSelectedProduct(null);
    setActiveCategory(cat);
    setCollectionFilter(filter);
    window.setTimeout(() => {
      document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  }

  function resetAllFilters() {
    setActiveCategory('all');
    setCollectionFilter('all');
    setSearchQuery('');
    setSortBy('recent');
  }

  const relatedProducts = useMemo(() => {
    if (!selectedProduct) return [];
    return products.filter((p) => p.id !== selectedProduct.id).slice(0, 3);
  }, [products, selectedProduct]);

  if (viewMode === 'admin') {
    return (
      <AdminDashboard
        adminEmail={ADMIN_EMAIL}
        products={products}
        orders={orders}
        promoCodes={promoCodes}
        siteContent={siteContent}
        onAddProduct={(newProduct) => setProducts((prev) => [newProduct, ...prev])}
        onUpdateProduct={(updated) => {
          setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          setSelectedProduct((prev) => (prev?.id === updated.id ? updated : prev));
        }}
        onDeleteProduct={(productId) => {
          setProducts((prev) => prev.filter((p) => p.id !== productId));
          if (selectedProduct?.id === productId) setSelectedProduct(null);
        }}
        onResetCatalog={() => setProducts(DEFAULT_PRODUCTS)}
        onUpdateOrderStatus={(orderId, status) =>
          setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)))
        }
        onAddPromo={(promo) => setPromoCodes((prev) => [promo, ...prev])}
        onTogglePromo={(promoId) =>
          setPromoCodes((prev) =>
            prev.map((p) => (p.id === promoId ? { ...p, isActive: !p.isActive } : p))
          )
        }
        onDeletePromo={(promoId) =>
          setPromoCodes((prev) => prev.filter((p) => p.id !== promoId))
        }
        onSaveSiteContent={(updatedContent) => setSiteContent(updatedContent)}
        onResetSiteContent={() => setSiteContent(DEFAULT_SITE_CONTENT)}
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

      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <Header
        brandName={siteContent.brandName}
        activeCategory={activeCategory}
        onSelectCategory={(slug) => {
          setSelectedProduct(null);
          setActiveCategory(slug);
          setCollectionFilter('all');
        }}
        cartCount={cartCount}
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

      <main className="flex-1">
        {selectedProduct ? (
          <ProductDetailView
            product={selectedProduct}
            relatedProducts={relatedProducts}
            onBack={() => setSelectedProduct(null)}
            onSelectProduct={(p) => setSelectedProduct(p)}
            onAddToCart={addToCart}
            onOpenCart={() => setCartOpen(true)}
          />
        ) : (
          <>
            {/* Section 1: Storefront Hero */}
            <section className="relative overflow-hidden border-b border-zinc-800/80 bg-zinc-950">
              <div className="mx-auto grid max-w-7xl items-stretch lg:grid-cols-12">
                <div className="relative z-10 flex flex-col justify-center px-4 py-14 sm:px-6 lg:col-span-6 lg:px-8 lg:py-24">
                  <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                    {siteContent.heroEyebrow}
                  </p>
                  <h1
                    className="mt-4 max-w-xl font-display font-extrabold leading-[1.06] tracking-tight text-white"
                    style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)' }}
                  >
                    {siteContent.heroTitle}
                  </h1>
                  <p className="mt-5 max-w-lg text-base leading-relaxed text-zinc-300">
                    {siteContent.heroDescription}
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleNavigateCatalog('all', 'all')}
                      className="inline-flex h-12 items-center gap-2 rounded-lg bg-amber-400 px-6 text-sm font-bold text-zinc-950 transition-colors duration-150 hover:bg-amber-300 whitespace-nowrap cursor-pointer"
                    >
                      <span>{siteContent.heroPrimaryCta}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavigateCatalog('all', 'promo')}
                      className="inline-flex h-12 items-center rounded-lg border border-zinc-700 bg-zinc-900/60 px-6 text-sm font-semibold text-zinc-100 transition-colors duration-150 hover:border-zinc-500 hover:bg-zinc-900 whitespace-nowrap cursor-pointer"
                    >
                      {siteContent.heroSecondaryCta}
                    </button>
                  </div>
                </div>

                <div className="relative aspect-[16/9] w-full overflow-hidden bg-zinc-900 lg:col-span-6 lg:aspect-auto lg:min-h-[480px]">
                  <img
                    src={HERO_IMAGE_URL}
                    alt={`Silhouette streetwear ${siteContent.brandName} à Paris`}
                    referrerPolicy="no-referrer"
                    onLoad={() => setHeroLoaded(true)}
                    className={`h-full w-full object-cover object-center transition-opacity duration-500 ${
                      heroLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-zinc-950 lg:via-zinc-950/25 lg:to-transparent"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: Featured Collection & Live Filter Toolbar */}
            <section id="collection" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
              <div className="flex flex-col gap-6 border-b border-zinc-800 pb-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
                      {siteContent.catalogEyebrow}
                    </p>
                    <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                      {activeCategory === 'all'
                        ? siteContent.catalogTitleAll
                        : CATEGORIES.find((c) => c.slug === activeCategory)?.label}
                    </h2>
                  </div>

                  <p className="font-mono text-xs tabular-nums text-zinc-400">
                    {filteredProducts.length}{' '}
                    {filteredProducts.length > 1 ? 'références affichées' : 'référence affichée'}
                  </p>
                </div>

                {/* Search + Filter Controls */}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* Category + Collection Segmented Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-1"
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
                            onClick={() => setActiveCategory(cat.slug)}
                            className={`h-9 rounded-md px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-zinc-100 text-zinc-950'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>

                    <div
                      className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-1"
                      role="tablist"
                      aria-label="Filtrer par sélection"
                    >
                      {(
                        [
                          { id: 'all', label: 'Tout' },
                          { id: 'new', label: 'Nouveautés' },
                          { id: 'best-seller', label: 'Meilleures ventes' },
                          { id: 'promo', label: 'Promotions' },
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
                            className={`h-9 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

                  {/* Search & Sort */}
                  <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
                    <div className="relative flex-1 sm:w-60">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Rechercher un article..."
                        aria-label="Rechercher un article"
                        className="h-11 w-full rounded-lg border border-zinc-800 bg-zinc-900 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                      />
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
                        className="h-11 cursor-pointer appearance-none rounded-lg border border-zinc-800 bg-zinc-900 pl-9 pr-8 text-xs font-semibold text-zinc-200 focus:border-amber-400 focus:outline-none"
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

              {/* 3-Column Uniform Product Grid */}
              {filteredProducts.length === 0 ? (
                <div className="mt-12 rounded-xl border border-zinc-800 bg-zinc-900/40 px-6 py-14 text-center">
                  <p className="font-display text-lg font-bold text-white">
                    Aucun article ne correspond à ces critères
                  </p>
                  <p className="mt-2 text-sm text-zinc-400">
                    Modifiez votre recherche ou réinitialisez les filtres actifs.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-6 h-10 rounded-lg bg-zinc-100 px-5 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-400 cursor-pointer"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              ) : (
                <div className="mt-8 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={(p) => setSelectedProduct(p)}
                      onQuickAdd={(p) => addToCart(p, p.colors[0], p.sizes[0], 1)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Section 3: Brand Story & Service Guarantees */}
            <section className="border-t border-zinc-800/80 bg-zinc-900/25">
              <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
                <div className="grid items-stretch gap-8 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 lg:grid-cols-12">
                  <div className="relative aspect-[4/3] overflow-hidden bg-zinc-900 lg:col-span-5 lg:aspect-auto">
                    <img
                      src="/src/assets/images/regenerated_image_1797299657406.png"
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
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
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
                    onClick={() => setOrdersOpen(true)}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Mes commandes ({orders.length})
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
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={updateCartQuantity}
        onRemoveItem={removeCartItem}
        onPlaceOrder={handlePlaceOrder}
        onOpenOrdersHistory={() => setOrdersOpen(true)}
      />

      {/* Order Tracking & Help Dialogs */}
      <OrdersDialog
        open={ordersOpen}
        orders={orders}
        onClose={() => setOrdersOpen(false)}
      />
      <InfoDialog
        topic={infoTopic}
        brandName={siteContent.brandName}
        contactEmail={siteContent.contactEmail}
        onClose={() => setInfoTopic(null)}
      />
    </div>
  );
}
