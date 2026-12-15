import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  FileText,
  ImagePlus,
  Lock,
  LogOut,
  Minus,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  HERO_IMAGE_URL,
  PRESET_STUDIO_IMAGES,
  STORY_IMAGE_URL,
  formatEuro,
  getProductImages,
} from '../data/catalog';
import {
  BlueprintVariant,
  CategorySlug,
  OrderRecord,
  Product,
  PromoCode,
  SiteContent,
  StockAlert,
} from '../types/store';
import { ProductVisual } from './ProductVisual';

type AdminTab = 'overview' | 'products' | 'orders' | 'promos' | 'content';

interface AdminDashboardProps {
  adminEmail: string;
  adminToken: string | null;
  adminAuthStatus: { needsSetup: boolean; stripeConfigured: boolean };
  products: Product[];
  orders: OrderRecord[];
  promoCodes: PromoCode[];
  stockAlerts: StockAlert[];
  siteContent: SiteContent;
  onLoginSuccess: (token: string) => void;
  onLogoutAdmin: () => void;
  onAddProduct: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onResetCatalog: () => void;
  onUpdateOrderStatus: (orderId: string, status: OrderRecord['status']) => void;
  onExportOrdersCsv: () => void;
  onAddPromo: (promo: PromoCode) => void;
  onTogglePromo: (promoId: string) => void;
  onDeletePromo: (promoId: string) => void;
  onDeleteStockAlert: (alertId: string) => void;
  onSaveSiteContent: (content: SiteContent) => void;
  onResetSiteContent: () => void;
  onExitAdmin: () => void;
}

const CATEGORY_LABELS: Record<Exclude<CategorySlug, 'all'>, string> = {
  streetwear: 'Streetwear',
  sneakers: 'Sneakers',
  vetements: 'Vêtements',
  accessoires: 'Accessoires',
};

const BLUEPRINT_OPTIONS: { id: BlueprintVariant; label: string }[] = [
  { id: 'tee-boxy', label: 'Patron T-Shirt Boxy' },
  { id: 'runner-onyx', label: 'Patron Sneakers Technique' },
  { id: 'cap-nylon', label: 'Patron Casquette 6P' },
];

const MAX_PRODUCT_IMAGES = 6;

interface ProductDraft {
  id?: string;
  name: string;
  brand: string;
  category: Exclude<CategorySlug, 'all'>;
  priceEuro: string;
  compareEuro: string;
  stock: string;
  useSizeStocks: boolean;
  sizeStocks: Record<string, string>;
  colorsText: string;
  sizesText: string;
  description: string;
  materialNote: string;
  fitNote: string;
  tag: string;
  isNew: boolean;
  isBestSeller: boolean;
  visualKind: 'image' | 'blueprint';
  images: string[];
  blueprint: BlueprintVariant;
}

function emptyDraft(): ProductDraft {
  return {
    name: '',
    brand: 'YY STUDIO',
    category: 'streetwear',
    priceEuro: '79.00',
    compareEuro: '',
    stock: '15',
    useSizeStocks: false,
    sizeStocks: {},
    colorsText: 'Noir Profond, Craie',
    sizesText: 'S, M, L, XL',
    description: '',
    materialNote: '100 % coton épais 420 g/m² · Finitions renforcées',
    fitNote: 'Coupe droite contemporaine. Prenez votre taille habituelle.',
    tag: 'Nouveauté',
    isNew: true,
    isBestSeller: false,
    visualKind: 'image',
    images: [PRESET_STUDIO_IMAGES[0].url],
    blueprint: 'tee-boxy',
  };
}

function productToDraft(product: Product): ProductDraft {
  const existingImages = getProductImages(product);
  const sizeStocksStrings: Record<string, string> = {};
  if (product.sizeStocks) {
    for (const [sz, qty] of Object.entries(product.sizeStocks)) {
      sizeStocksStrings[sz] = String(qty);
    }
  }
  return {
    id: product.id,
    name: product.name,
    brand: product.brand || '',
    category: product.category,
    priceEuro: (product.priceCents / 100).toFixed(2),
    compareEuro: product.compareAtPriceCents
      ? (product.compareAtPriceCents / 100).toFixed(2)
      : '',
    stock: String(product.stock),
    useSizeStocks: Boolean(product.sizeStocks && Object.keys(product.sizeStocks).length > 0),
    sizeStocks: sizeStocksStrings,
    colorsText: product.colors.join(', '),
    sizesText: product.sizes.join(', '),
    description: product.description,
    materialNote: product.materialNote,
    fitNote: product.fitNote,
    tag: product.tag ?? '',
    isNew: Boolean(product.isNew),
    isBestSeller: Boolean(product.isBestSeller),
    visualKind: existingImages.length > 0 ? 'image' : 'blueprint',
    images: existingImages.length > 0 ? existingImages : [PRESET_STUDIO_IMAGES[0].url],
    blueprint: product.blueprint || 'tee-boxy',
  };
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

async function compressUploadedImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format image non pris en charge.'));
      img.onload = () => {
        const maxDim = 840;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AdminDashboard({
  adminEmail,
  adminToken,
  adminAuthStatus,
  products,
  orders,
  promoCodes,
  stockAlerts,
  siteContent,
  onLoginSuccess,
  onLogoutAdmin,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onResetCatalog,
  onUpdateOrderStatus,
  onExportOrdersCsv,
  onAddPromo,
  onTogglePromo,
  onDeletePromo,
  onDeleteStockAlert,
  onSaveSiteContent,
  onResetSiteContent,
  onExitAdmin,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategorySlug>('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderRecord['status']>('all');

  const [authPasscode, setAuthPasscode] = useState('');
  const [authConfirm, setAuthConfirm] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [previewPhotoIndex, setPreviewPhotoIndex] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [printOrder, setPrintOrder] = useState<OrderRecord | null>(null);

  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoKind, setPromoKind] = useState<'percent' | 'fixed'>('percent');
  const [promoValue, setPromoValue] = useState('15');
  const [promoMinEuro, setPromoMinEuro] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);

  const [contentDraft, setContentDraft] = useState<SiteContent>(siteContent);

  useEffect(() => {
    setContentDraft(siteContent);
  }, [siteContent]);

  function showToast(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 2600);
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (adminAuthStatus.needsSetup && authPasscode !== authConfirm) {
      setAuthError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setAuthLoading(true);
    try {
      const endpoint = adminAuthStatus.needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: authPasscode }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Connexion refusée.');
        return;
      }
      setAuthPasscode('');
      setAuthConfirm('');
      onLoginSuccess(data.token);
    } catch {
      setAuthError('Impossible de joindre le serveur.');
    } finally {
      setAuthLoading(false);
    }
  }

  const totalRevenueCents = useMemo(
    () => orders.reduce((sum, o) => sum + o.totalCents, 0),
    [orders]
  );

  const totalUnitsInStock = useMemo(
    () => products.reduce((sum, p) => sum + p.stock, 0),
    [products]
  );

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= 10).sort((a, b) => a.stock - b.stock),
    [products]
  );

  const topProductsAnalytics = useMemo(() => {
    return [...products]
      .sort(
        (a, b) =>
          (b.salesCount || 0) * 10 + (b.viewCount || 0) - ((a.salesCount || 0) * 10 + (a.viewCount || 0))
      )
      .slice(0, 5);
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      const q = searchTerm.trim().toLowerCase();
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [products, categoryFilter, searchTerm]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  function openNewProductEditor() {
    setDraft(emptyDraft());
    setPreviewPhotoIndex(0);
    setFormError(null);
    setEditorOpen(true);
  }

  function openEditProductEditor(product: Product) {
    setDraft(productToDraft(product));
    setPreviewPhotoIndex(0);
    setFormError(null);
    setEditorOpen(true);
  }

  async function handleImageFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const currentImages = draft.visualKind === 'image' ? draft.images : [];
    const remainingSlots = MAX_PRODUCT_IMAGES - currentImages.length;

    if (remainingSlots <= 0) {
      setFormError(`Maximum ${MAX_PRODUCT_IMAGES} photos par article. Supprimez une photo pour en ajouter d’autres.`);
      e.target.value = '';
      return;
    }

    const filesToProcess = files.slice(0, remainingSlots);
    try {
      const encoded = await Promise.all(filesToProcess.map((file) => compressUploadedImage(file)));
      const nextImages = [...currentImages, ...encoded];
      setDraft((prev) => ({ ...prev, visualKind: 'image', images: nextImages }));
      setPreviewPhotoIndex(currentImages.length);
      if (files.length > remainingSlots) {
        setFormError(
          `${filesToProcess.length} photo(s) ajoutée(s) · limite maximale de ${MAX_PRODUCT_IMAGES} photos par article atteinte.`
        );
      } else {
        setFormError(null);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur lors du chargement des photos.');
    } finally {
      e.target.value = '';
    }
  }

  function handleAddPresetImage(url: string) {
    setFormError(null);
    if (draft.visualKind === 'blueprint') {
      setDraft((prev) => ({ ...prev, visualKind: 'image', images: [url] }));
      setPreviewPhotoIndex(0);
      return;
    }
    const existingIndex = draft.images.indexOf(url);
    if (existingIndex >= 0) {
      setPreviewPhotoIndex(existingIndex);
      return;
    }
    if (draft.images.length >= MAX_PRODUCT_IMAGES) {
      setFormError(`Maximum ${MAX_PRODUCT_IMAGES} photos par article.`);
      return;
    }
    const nextImages = [...draft.images, url];
    setDraft((prev) => ({ ...prev, visualKind: 'image', images: nextImages }));
    setPreviewPhotoIndex(nextImages.length - 1);
  }

  function handleRemoveDraftImage(indexToRemove: number) {
    setFormError(null);
    const nextImages = draft.images.filter((_, idx) => idx !== indexToRemove);
    setDraft((prev) => ({ ...prev, images: nextImages }));
    setPreviewPhotoIndex((prevIdx) => {
      if (nextImages.length === 0) return 0;
      if (prevIdx >= nextImages.length) return nextImages.length - 1;
      if (prevIdx > indexToRemove) return prevIdx - 1;
      return prevIdx;
    });
  }

  function handleSetPrimaryImage(index: number) {
    if (index <= 0 || index >= draft.images.length) return;
    const selected = draft.images[index];
    const reordered = [selected, ...draft.images.filter((_, idx) => idx !== index)];
    setDraft((prev) => ({ ...prev, images: reordered }));
    setPreviewPhotoIndex(0);
  }

  function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedName = draft.name.trim();
    const parsedPrice = Math.round(parseFloat(draft.priceEuro.replace(',', '.')) * 100);
    const parsedCompare = draft.compareEuro.trim()
      ? Math.round(parseFloat(draft.compareEuro.replace(',', '.')) * 100)
      : undefined;
    const parsedStock = Math.max(0, parseInt(draft.stock || '0', 10) || 0);

    if (!trimmedName) {
      setFormError('Le nom de l’article est obligatoire.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError('Veuillez saisir un prix valide supérieur à 0 €.');
      return;
    }
    if (parsedCompare !== undefined && (!Number.isFinite(parsedCompare) || parsedCompare <= parsedPrice)) {
      setFormError('Le prix barré doit être supérieur au prix de vente.');
      return;
    }
    if (draft.visualKind === 'image' && draft.images.length === 0) {
      setFormError('Ajoutez au moins une photo ou sélectionnez un patron technique studio.');
      return;
    }

    const colors = draft.colorsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const sizes = draft.sizesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const finalSizes = sizes.length > 0 ? sizes : ['Unique'];

    let computedSizeStocks: Record<string, number> | undefined;
    let finalStock = parsedStock;
    if (draft.useSizeStocks) {
      computedSizeStocks = {};
      let sum = 0;
      for (const sz of finalSizes) {
        const qty = Math.max(0, parseInt(draft.sizeStocks[sz] ?? '0', 10) || 0);
        computedSizeStocks[sz] = qty;
        sum += qty;
      }
      finalStock = sum;
    }

    const productPayload: Product = {
      id: draft.id || `yy-${slugify(trimmedName)}-${Date.now().toString(36)}`,
      slug: `${slugify(trimmedName)}-${Date.now().toString(36).slice(-4)}`,
      name: trimmedName,
      brand: draft.brand.trim() || undefined,
      category: draft.category,
      categoryLabel: CATEGORY_LABELS[draft.category],
      priceCents: parsedPrice,
      compareAtPriceCents: parsedCompare,
      description:
        draft.description.trim() ||
        `${trimmedName} — Pièce sélectionnée YY STORE, finitions soignées et expédition sous 48 h.`,
      materialNote: draft.materialNote.trim() || 'Matière sélectionnée YY STORE',
      fitNote: draft.fitNote.trim() || 'Coupe standard.',
      imageUrl: draft.visualKind === 'image' ? draft.images[0] : undefined,
      images: draft.visualKind === 'image' ? draft.images : undefined,
      blueprint: draft.visualKind === 'blueprint' ? draft.blueprint : undefined,
      colors: colors.length > 0 ? colors : ['Noir'],
      sizes: finalSizes,
      stock: finalStock,
      sizeStocks: computedSizeStocks,
      isNew: draft.isNew,
      isBestSeller: draft.isBestSeller,
      tag: draft.tag.trim() || undefined,
    };

    if (draft.id) {
      const existing = products.find((p) => p.id === draft.id);
      if (existing) {
        productPayload.slug = existing.slug;
        productPayload.viewCount = existing.viewCount;
        productPayload.salesCount = existing.salesCount;
      }
      onUpdateProduct(productPayload);
      showToast(`Article « ${productPayload.name} » mis à jour.`);
    } else {
      onAddProduct(productPayload);
      showToast(`Article « ${productPayload.name} » ajouté à la boutique.`);
    }

    setEditorOpen(false);
  }

  function handleCreatePromo(e: React.FormEvent) {
    e.preventDefault();
    setPromoError(null);
    const code = promoCodeInput.trim().toUpperCase();
    const numericValue = parseFloat(promoValue.replace(',', '.'));
    const minCents = promoMinEuro.trim()
      ? Math.round(parseFloat(promoMinEuro.replace(',', '.')) * 100)
      : undefined;

    if (!code || code.length < 3) {
      setPromoError('Le code doit contenir au moins 3 caractères.');
      return;
    }
    if (promoCodes.some((p) => p.code === code)) {
      setPromoError('Ce code existe déjà.');
      return;
    }
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      setPromoError('Saisissez une valeur de remise positive.');
      return;
    }
    if (promoKind === 'percent' && numericValue > 90) {
      setPromoError('Une remise en pourcentage doit être ≤ 90 %.');
      return;
    }

    const storedValue = promoKind === 'percent' ? Math.round(numericValue) : Math.round(numericValue * 100);
    const minSuffix = minCents ? ` dès ${formatEuro(minCents)} d’achat` : '';
    const label =
      promoKind === 'percent'
        ? `-${storedValue} %${minSuffix || ' sur toute la commande'}`
        : `-${formatEuro(storedValue)}${minSuffix}`;

    onAddPromo({
      id: `promo-${Date.now().toString(36)}`,
      code,
      kind: promoKind,
      value: storedValue,
      minSubtotalCents: minCents,
      label,
      isActive: true,
    });

    setPromoCodeInput('');
    setPromoValue('15');
    setPromoMinEuro('');
    showToast(`Code promo ${code} activé.`);
  }

  const inputClass =
    'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none';

  const tabTitles: Record<AdminTab, string> = {
    overview: 'Tableau de bord',
    products: 'Gestion des articles',
    orders: 'Commandes clients',
    promos: 'Codes promotionnels',
    content: 'Textes du site',
  };

  if (!adminToken) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-4 text-zinc-100">
        <div className="w-full max-w-md border border-zinc-800 bg-zinc-950 p-7 shadow-2xl">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-5">
            <img
              src="/assets/aistudio/Capture_d__cran_2026-12-15_012205_e25a8520.png"
              alt={siteContent.brandName}
              className="h-7 w-auto object-contain mix-blend-screen select-none"
            />
            <span className="inline-flex items-center gap-1.5 border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-400">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Admin
            </span>
          </div>

          <h1 className="mt-6 font-display text-xl font-extrabold uppercase text-white">
            {adminAuthStatus.needsSetup
              ? 'Créer votre mot de passe administrateur'
              : 'Connexion administrateur'}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            {adminAuthStatus.needsSetup
              ? 'Protégez votre catalogue, vos prix, vos commandes et les textes du site avant de partager la boutique.'
              : 'Saisissez votre mot de passe administrateur pour accéder à l’espace de gestion.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            {authError && (
              <div className="border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                {authError}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="adm-pass">
                Mot de passe administrateur *
              </label>
              <input
                id="adm-pass"
                type="password"
                required
                minLength={4}
                value={authPasscode}
                onChange={(e) => setAuthPasscode(e.target.value)}
                placeholder="4 caractères minimum"
                className={inputClass}
              />
            </div>

            {adminAuthStatus.needsSetup && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="adm-pass2">
                  Confirmer le mot de passe *
                </label>
                <input
                  id="adm-pass2"
                  type="password"
                  required
                  minLength={4}
                  value={authConfirm}
                  onChange={(e) => setAuthConfirm(e.target.value)}
                  placeholder="Répétez le mot de passe"
                  className={inputClass}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="h-11 w-full bg-amber-400 text-xs font-extrabold uppercase tracking-wider text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
            >
              {authLoading
                ? 'Vérification...'
                : adminAuthStatus.needsSetup
                  ? 'Activer et accéder à l’administration'
                  : 'Déverrouiller l’administration'}
            </button>
          </form>

          <button
            type="button"
            onClick={onExitAdmin}
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 border border-zinc-800 text-xs font-semibold text-zinc-400 transition-colors hover:border-zinc-600 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retour à la boutique</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
      {/* Admin Top Header (Breadcrumb Left, Actions Right) */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/Capture_d__cran_2026-12-15_012205_e25a8520.png"
              alt={siteContent.brandName}
              className="h-7 w-auto shrink-0 object-contain mix-blend-screen select-none"
            />
            <span className="text-zinc-600" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-medium text-zinc-400 whitespace-nowrap shrink-0">
              Administration
            </span>
            <span className="hidden sm:inline text-zinc-600" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline truncate text-sm font-semibold text-white">
              {tabTitles[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden md:inline text-xs text-zinc-400">{adminEmail}</span>
            <button
              type="button"
              onClick={onLogoutAdmin}
              title="Verrouiller l’espace administrateur"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs font-medium text-zinc-400 transition-colors hover:border-zinc-600 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Verrouiller</span>
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 text-xs font-semibold text-zinc-100 transition-colors hover:border-amber-400 hover:text-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voir la boutique</span>
            </button>
          </div>
        </div>
      </header>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-lg border border-emerald-500/40 bg-zinc-900 px-4 py-3 text-sm font-medium text-emerald-300 shadow-xl"
        >
          <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Sidebar Navigation (240px desktop, horizontal strip mobile) */}
        <aside className="border-b border-zinc-800 bg-zinc-950 lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
          <nav
            className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:p-4"
            aria-label="Navigation administration"
          >
            {(
              [
                { id: 'overview', label: 'Tableau de bord', icon: BarChart3 },
                { id: 'products', label: `Articles (${products.length})`, icon: Package },
                { id: 'orders', label: `Commandes (${orders.length})`, icon: ShoppingCart },
                { id: 'promos', label: `Codes promo (${promoCodes.length})`, icon: Tag },
                { id: 'content', label: 'Textes du site', icon: FileText },
              ] as { id: AdminTab; label: string; icon: typeof Package }[]
            ).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex h-11 items-center gap-3 rounded-lg px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-zinc-900 text-amber-400'
                      : 'text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-extrabold text-white">
                      Vue d’ensemble boutique
                    </h1>
                    <p className="mt-1 text-sm text-zinc-400">
                      Indicateurs synchronisés en direct avec votre catalogue et vos commandes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('products');
                      openNewProductEditor();
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-400 px-4 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Ajouter un article</span>
                  </button>
                </div>

                {/* 4 KPI Strip */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
                    <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Articles actifs
                    </p>
                    <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
                      {products.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
                    <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Unités en stock
                    </p>
                    <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
                      {totalUnitsInStock}
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
                    <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Commandes passées
                    </p>
                    <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
                      {orders.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
                    <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                      Chiffre d’affaires
                    </p>
                    <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-400">
                      {formatEuro(totalRevenueCents)}
                    </p>
                  </div>
                </div>

                {/* Low Stock & Recent Orders Split */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                    <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                      <h2 className="font-display text-base font-bold text-white">
                        Stocks à surveiller (≤ 10)
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('products')}
                        className="text-xs font-semibold text-amber-400 hover:underline cursor-pointer"
                      >
                        Gérer tout
                      </button>
                    </div>
                    {lowStockProducts.length === 0 ? (
                      <p className="py-8 text-center text-sm text-zinc-400">
                        Tous les articles disposent d’un stock confortable.
                      </p>
                    ) : (
                      <div className="mt-3 divide-y divide-zinc-800">
                        {lowStockProducts.slice(0, 5).map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 py-3 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-zinc-100">{item.name}</p>
                              <p className="text-xs text-zinc-400">{item.categoryLabel}</p>
                            </div>
                            <span
                              className={`font-mono text-xs font-bold tabular-nums ${
                                item.stock === 0 ? 'text-red-400' : 'text-amber-400'
                              }`}
                            >
                              {item.stock} restants
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                    <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                      <h2 className="font-display text-base font-bold text-white">
                        Dernières commandes
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs font-semibold text-amber-400 hover:underline cursor-pointer"
                      >
                        Voir tout
                      </button>
                    </div>
                    {orders.length === 0 ? (
                      <p className="py-8 text-center text-sm text-zinc-400">
                        Aucune commande client enregistrée pour le moment.
                      </p>
                    ) : (
                      <div className="mt-3 divide-y divide-zinc-800">
                        {orders.slice(0, 5).map((order) => (
                          <div
                            key={order.id}
                            className="flex items-center justify-between gap-3 py-3 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-bold text-white">
                                #{order.id} · {order.shipping.fullName}
                              </p>
                              <p className="text-xs text-zinc-400">{order.status}</p>
                            </div>
                            <span className="font-mono text-xs font-bold tabular-nums text-white">
                              {formatEuro(order.totalCents)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>

                {/* Analytics & Stock Alerts Split */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                    <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                      <h2 className="font-display text-base font-bold text-white">
                        Articles les plus consultés &amp; vendus
                      </h2>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        {adminAuthStatus.stripeConfigured ? 'Stripe actif' : 'Paiement direct / COD'}
                      </span>
                    </div>
                    <div className="mt-3 divide-y divide-zinc-800">
                      {topProductsAnalytics.map((item) => (
                        <div
                          key={`stat-${item.id}`}
                          className="flex items-center justify-between gap-3 py-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-zinc-100">{item.name}</p>
                            <p className="text-xs text-zinc-400">
                              {item.brand || item.categoryLabel}
                            </p>
                          </div>
                          <div className="flex items-center gap-4 font-mono text-xs tabular-nums shrink-0">
                            <span className="inline-flex items-center gap-1 text-zinc-300">
                              <Eye className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                              {item.viewCount || 0}
                            </span>
                            <span className="font-bold text-amber-400">
                              {item.salesCount || 0} vente{(item.salesCount || 0) > 1 ? 's' : ''}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                    <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                      <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-white">
                        <Bell className="h-4 w-4 text-amber-400" aria-hidden="true" />
                        <span>Alertes retour en stock ({stockAlerts.length})</span>
                      </h2>
                    </div>
                    {stockAlerts.length === 0 ? (
                      <p className="py-8 text-center text-sm text-zinc-400">
                        Aucune demande de réassort client en attente.
                      </p>
                    ) : (
                      <div className="mt-3 divide-y divide-zinc-800">
                        {stockAlerts.map((alert) => (
                          <div
                            key={alert.id}
                            className="flex items-center justify-between gap-3 py-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-white">
                                {alert.productName} · Taille {alert.size}
                              </p>
                              <p className="truncate text-zinc-400">{alert.email}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteStockAlert(alert.id)}
                              aria-label={`Marquer l'alerte de ${alert.email} comme traitée`}
                              className="inline-flex h-8 items-center rounded border border-zinc-700 px-2.5 text-[11px] font-medium text-zinc-300 hover:border-emerald-500/50 hover:text-emerald-400 cursor-pointer shrink-0"
                            >
                              Traitée
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            )}

            {/* TAB 2: PRODUCTS CRUD */}
            {activeTab === 'products' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-extrabold text-white">
                      Catalogue &amp; articles
                    </h1>
                    <p className="mt-1 text-sm text-zinc-400">
                      Ajoutez, modifiez ou retirez vos pièces. Chaque changement apparaît
                      instantanément en boutique.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onResetCatalog();
                        showToast('Catalogue par défaut restauré.');
                      }}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Réinitialiser</span>
                    </button>
                    <button
                      type="button"
                      onClick={openNewProductEditor}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-400 px-4 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Ajouter un article</span>
                    </button>
                  </div>
                </div>

                {/* Filters toolbar */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-1">
                    {CATEGORIES.map((cat) => {
                      const active = categoryFilter === cat.slug;
                      return (
                        <button
                          key={cat.slug}
                          type="button"
                          onClick={() => setCategoryFilter(cat.slug)}
                          className={`h-9 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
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

                  <div className="relative w-full sm:w-64">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Filtrer les articles..."
                      aria-label="Filtrer les articles"
                      className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Product Data Table */}
                <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/30">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="border-b border-zinc-800 bg-zinc-900/80 text-xs uppercase tracking-wider text-zinc-400">
                      <tr>
                        <th className="px-4 py-3 font-medium">Article</th>
                        <th className="px-4 py-3 font-medium">Catégorie</th>
                        <th className="px-4 py-3 font-medium text-right">Prix</th>
                        <th className="px-4 py-3 font-medium text-center">Stock</th>
                        <th className="px-4 py-3 font-medium">Mise en avant</th>
                        <th className="px-4 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/80">
                      {filteredProducts.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-12 text-center text-zinc-400">
                            Aucun article trouvé. Cliquez sur « Ajouter un article » pour créer une
                            référence.
                          </td>
                        </tr>
                      ) : (
                        filteredProducts.map((product) => {
                          const productImages = getProductImages(product);
                          return (
                            <tr
                              key={product.id}
                              className="transition-colors hover:bg-zinc-900/50"
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <div className="h-12 w-16 shrink-0 overflow-hidden rounded-md border border-zinc-800 bg-zinc-900">
                                    <ProductVisual
                                      imageUrl={productImages[0]}
                                      blueprint={product.blueprint}
                                      alt={product.name}
                                      colorName={product.colors[0]}
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-white">
                                      {product.name}
                                    </p>
                                    <p className="truncate text-xs text-zinc-400">
                                      {product.sizes.join(' · ')}
                                      {productImages.length > 1 ? ` · ${productImages.length} photos` : ''}
                                    </p>
                                  </div>
                                </div>
                              </td>
                            <td className="px-4 py-3 text-xs font-medium text-zinc-300">
                              {product.categoryLabel}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              <span className="font-semibold text-white">
                                {formatEuro(product.priceCents)}
                              </span>
                              {product.compareAtPriceCents && (
                                <span className="ml-2 text-xs text-zinc-500 line-through">
                                  {formatEuro(product.compareAtPriceCents)}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="mx-auto flex h-8 w-fit items-center rounded-md border border-zinc-800 bg-zinc-950">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateProduct({
                                      ...product,
                                      stock: Math.max(0, product.stock - 1),
                                    })
                                  }
                                  aria-label={`Diminuer le stock de ${product.name}`}
                                  className="flex h-full w-7 items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span
                                  className={`w-8 text-center font-mono text-xs font-bold tabular-nums ${
                                    product.stock === 0
                                      ? 'text-red-400'
                                      : product.stock <= 10
                                        ? 'text-amber-400'
                                        : 'text-zinc-100'
                                  }`}
                                >
                                  {product.stock}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateProduct({
                                      ...product,
                                      stock: product.stock + 1,
                                    })
                                  }
                                  aria-label={`Augmenter le stock de ${product.name}`}
                                  className="flex h-full w-7 items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-zinc-400">
                              {[
                                product.isNew && 'Nouveau',
                                product.isBestSeller && 'Top vente',
                                product.tag,
                              ]
                                .filter(Boolean)
                                .join(' · ') || 'Standard'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditProductEditor(product)}
                                  aria-label={`Modifier ${product.name}`}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white cursor-pointer"
                                >
                                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Modifier</span>
                                </button>

                                {confirmDeleteId === product.id ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteProduct(product.id);
                                      setConfirmDeleteId(null);
                                      showToast(`Article « ${product.name} » supprimé.`);
                                    }}
                                    className="inline-flex h-9 items-center rounded-lg bg-red-600 px-3 text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
                                  >
                                    Confirmer
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(product.id)}
                                    aria-label={`Supprimer ${product.name}`}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-400 transition-colors hover:border-red-500/40 hover:text-red-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: ORDERS */}
            {activeTab === 'orders' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-extrabold text-white">
                      Suivi des commandes
                    </h1>
                    <p className="mt-1 text-sm text-zinc-400">
                      Mettez à jour l’état d’avancement des commandes clients.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {orders.length > 0 && (
                      <button
                        type="button"
                        onClick={onExportOrdersCsv}
                        className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-amber-400 hover:text-amber-400 whitespace-nowrap cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Exporter CSV</span>
                      </button>
                    )}

                    <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-1">
                      {(['all', 'Confirmée', 'En préparation', 'Expédiée'] as const).map(
                        (status) => {
                          const active = orderStatusFilter === status;
                          return (
                            <button
                              key={status}
                              type="button"
                              onClick={() => setOrderStatusFilter(status)}
                              className={`h-9 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                active
                                  ? 'bg-zinc-100 text-zinc-950'
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              {status === 'all' ? 'Toutes' : status}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 px-6 py-14 text-center">
                    <ShoppingCart className="mx-auto h-7 w-7 text-zinc-500" aria-hidden="true" />
                    <p className="mt-4 font-display text-base font-bold text-white">
                      Aucune commande dans cette vue
                    </p>
                    <p className="mt-1 text-sm text-zinc-400">
                      Les commandes passées depuis le panier boutique s’afficheront ici.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredOrders.map((order) => (
                      <div
                        key={order.id}
                        className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
                          <div>
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono text-sm font-bold text-white">
                                #{order.id}
                              </span>
                              <span className="text-zinc-600">·</span>
                              <span className="text-sm font-medium text-zinc-200">
                                {order.shipping.fullName}
                              </span>
                              <span className="text-zinc-600">·</span>
                              <span className="text-xs text-zinc-400">{order.shipping.email}</span>
                            </div>
                            <p className="mt-1 text-xs text-zinc-400">
                              {order.shipping.address}, {order.shipping.postalCode}{' '}
                              {order.shipping.city} ·{' '}
                              {order.paidWithStripe
                                ? 'Carte (Stripe vérifié)'
                                : order.shipping.paymentMethod === 'cod'
                                  ? 'Paiement à la livraison'
                                  : 'Carte bancaire'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <span className="font-mono text-base font-bold tabular-nums text-amber-400">
                              {formatEuro(order.totalCents)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setPrintOrder(order)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white cursor-pointer"
                            >
                              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Bon de préparation</span>
                            </button>
                            <select
                              value={order.status}
                              onChange={(e) => {
                                const nextStatus = e.target.value as OrderRecord['status'];
                                onUpdateOrderStatus(order.id, nextStatus);
                                showToast(`Commande #${order.id} passée en « ${nextStatus} ».`);
                              }}
                              aria-label={`Statut de la commande ${order.id}`}
                              className="h-9 cursor-pointer rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
                            >
                              <option value="Confirmée">Confirmée</option>
                              <option value="En préparation">En préparation</option>
                              <option value="Expédiée">Expédiée</option>
                            </select>
                          </div>
                        </div>

                        <div className="mt-3 space-y-1 text-xs text-zinc-300">
                          {order.items.map((item) => (
                            <div
                              key={`${order.id}-${item.productId}-${item.color}-${item.size}`}
                              className="flex justify-between"
                            >
                              <span>
                                {item.quantity} × {item.name} ({item.color}, {item.size})
                              </span>
                              <span className="font-mono tabular-nums">
                                {formatEuro(item.priceCents * item.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: PROMO CODES */}
            {activeTab === 'promos' && (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-white">
                    Codes promotionnels
                  </h1>
                  <p className="mt-1 text-sm text-zinc-400">
                    Créez et activez les codes de remise utilisables dans le panier boutique.
                  </p>
                </div>

                <form
                  onSubmit={handleCreatePromo}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6"
                >
                  <h2 className="font-display text-base font-bold text-white">
                    Nouveau code promo
                  </h2>

                  {promoError && (
                    <p className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
                      {promoError}
                    </p>
                  )}

                  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="p-code">
                        Code *
                      </label>
                      <input
                        id="p-code"
                        type="text"
                        value={promoCodeInput}
                        onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                        placeholder="EX. ETE20"
                        className={`${inputClass} font-mono uppercase`}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="p-kind">
                        Type de remise
                      </label>
                      <select
                        id="p-kind"
                        value={promoKind}
                        onChange={(e) => setPromoKind(e.target.value as 'percent' | 'fixed')}
                        className={inputClass}
                      >
                        <option value="percent">Pourcentage (%)</option>
                        <option value="fixed">Montant fixe (€)</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="p-val">
                        {promoKind === 'percent' ? 'Valeur (%)' : 'Montant (€)'} *
                      </label>
                      <input
                        id="p-val"
                        type="number"
                        step="any"
                        min="1"
                        value={promoValue}
                        onChange={(e) => setPromoValue(e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="p-min">
                        Minimum d’achat (€)
                      </label>
                      <input
                        id="p-min"
                        type="number"
                        step="any"
                        min="0"
                        value={promoMinEuro}
                        onChange={(e) => setPromoMinEuro(e.target.value)}
                        placeholder="Optionnel"
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-400 px-5 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Créer le code</span>
                    </button>
                  </div>
                </form>

                <div className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-zinc-900/30">
                  {promoCodes.map((promo) => (
                    <div
                      key={promo.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div>
                        <p className="font-mono text-sm font-bold text-white">{promo.code}</p>
                        <p className="mt-0.5 text-xs text-zinc-400">{promo.label}</p>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onTogglePromo(promo.id)}
                          className={`h-9 rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                            promo.isActive
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                              : 'border-zinc-700 bg-zinc-900 text-zinc-400'
                          }`}
                        >
                          {promo.isActive ? 'Actif' : 'Inactif'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePromo(promo.id);
                            showToast(`Code ${promo.code} supprimé.`);
                          }}
                          aria-label={`Supprimer le code ${promo.code}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 text-zinc-400 hover:border-red-500/40 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 5: SITE CONTENT / TEXTS EDITOR */}
            {activeTab === 'content' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSaveSiteContent(contentDraft);
                  showToast('Textes de la boutique enregistrés et publiés.');
                }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-extrabold text-white">
                      Textes du site
                    </h1>
                    <p className="mt-1 text-sm text-zinc-400">
                      Modifiez tous les titres, slogans, boutons et textes affichés sur la boutique.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onResetSiteContent();
                        showToast('Textes par défaut rétablis.');
                      }}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Rétablir par défaut</span>
                    </button>
                    <button
                      type="submit"
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-400 px-5 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300 whitespace-nowrap cursor-pointer"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Enregistrer les textes</span>
                    </button>
                  </div>
                </div>

                {/* Group 1: Header & Promo Bar */}
                <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                  <h2 className="font-display text-base font-bold text-white">
                    En-tête &amp; bannière promotionnelle
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-brand">
                        Nom de la boutique
                      </label>
                      <input
                        id="txt-brand"
                        type="text"
                        value={contentDraft.brandName}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, brandName: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-promo-hl">
                        Accroche bannière (en couleur)
                      </label>
                      <input
                        id="txt-promo-hl"
                        type="text"
                        value={contentDraft.promoBannerHighlight}
                        onChange={(e) =>
                          setContentDraft({
                            ...contentDraft,
                            promoBannerHighlight: e.target.value,
                          })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-promo-body">
                        Message bannière
                      </label>
                      <input
                        id="txt-promo-body"
                        type="text"
                        value={contentDraft.promoBannerText}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, promoBannerText: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                </section>

                {/* Group 2: Hero Section */}
                <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                  <h2 className="font-display text-base font-bold text-white">
                    Accueil — Bannière principale (Héros)
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-hero-eye">
                        Surtitre collection
                      </label>
                      <input
                        id="txt-hero-eye"
                        type="text"
                        value={contentDraft.heroEyebrow}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, heroEyebrow: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-hero-title">
                        Grand titre d’accueil
                      </label>
                      <input
                        id="txt-hero-title"
                        type="text"
                        value={contentDraft.heroTitle}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, heroTitle: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-hero-desc">
                        Sous-titre / description
                      </label>
                      <textarea
                        id="txt-hero-desc"
                        rows={2}
                        value={contentDraft.heroDescription}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, heroDescription: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-hero-cta1">
                        Bouton principal
                      </label>
                      <input
                        id="txt-hero-cta1"
                        type="text"
                        value={contentDraft.heroPrimaryCta}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, heroPrimaryCta: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-hero-cta2">
                        Bouton secondaire
                      </label>
                      <input
                        id="txt-hero-cta2"
                        type="text"
                        value={contentDraft.heroSecondaryCta}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, heroSecondaryCta: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                </section>

                {/* Group 3: Catalog & Story */}
                <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                  <h2 className="font-display text-base font-bold text-white">
                    Catalogue &amp; section engagements
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-cat-eye">
                        Surtitre catalogue
                      </label>
                      <input
                        id="txt-cat-eye"
                        type="text"
                        value={contentDraft.catalogEyebrow}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, catalogEyebrow: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-cat-title">
                        Titre « Toutes les pièces »
                      </label>
                      <input
                        id="txt-cat-title"
                        type="text"
                        value={contentDraft.catalogTitleAll}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, catalogTitleAll: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-story-eye">
                        Surtitre histoire / approche
                      </label>
                      <input
                        id="txt-story-eye"
                        type="text"
                        value={contentDraft.storyEyebrow}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, storyEyebrow: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-story-title">
                        Titre histoire / approche
                      </label>
                      <input
                        id="txt-story-title"
                        type="text"
                        value={contentDraft.storyTitle}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, storyTitle: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-story-body">
                        Texte de présentation de la marque
                      </label>
                      <textarea
                        id="txt-story-body"
                        rows={3}
                        value={contentDraft.storyBody}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, storyBody: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {/* 3 Guarantees */}
                  <div className="mt-5 grid gap-4 border-t border-zinc-800 pt-5 sm:grid-cols-3">
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-zinc-400" htmlFor="txt-g1-t">
                        Garantie 1
                      </label>
                      <input
                        id="txt-g1-t"
                        type="text"
                        value={contentDraft.guarantee1Title}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, guarantee1Title: e.target.value })
                        }
                        className={inputClass}
                      />
                      <input
                        type="text"
                        aria-label="Sous-titre garantie 1"
                        value={contentDraft.guarantee1Subtitle}
                        onChange={(e) =>
                          setContentDraft({
                            ...contentDraft,
                            guarantee1Subtitle: e.target.value,
                          })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-zinc-400" htmlFor="txt-g2-t">
                        Garantie 2
                      </label>
                      <input
                        id="txt-g2-t"
                        type="text"
                        value={contentDraft.guarantee2Title}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, guarantee2Title: e.target.value })
                        }
                        className={inputClass}
                      />
                      <input
                        type="text"
                        aria-label="Sous-titre garantie 2"
                        value={contentDraft.guarantee2Subtitle}
                        onChange={(e) =>
                          setContentDraft({
                            ...contentDraft,
                            guarantee2Subtitle: e.target.value,
                          })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-zinc-400" htmlFor="txt-g3-t">
                        Garantie 3
                      </label>
                      <input
                        id="txt-g3-t"
                        type="text"
                        value={contentDraft.guarantee3Title}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, guarantee3Title: e.target.value })
                        }
                        className={inputClass}
                      />
                      <input
                        type="text"
                        aria-label="Sous-titre garantie 3"
                        value={contentDraft.guarantee3Subtitle}
                        onChange={(e) =>
                          setContentDraft({
                            ...contentDraft,
                            guarantee3Subtitle: e.target.value,
                          })
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {/* 3 Proof Metrics */}
                  <div className="mt-5 grid gap-4 border-t border-zinc-800 pt-5 sm:grid-cols-3">
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-zinc-400" htmlFor="txt-s1-v">
                        Chiffre clé 1
                      </label>
                      <input
                        id="txt-s1-v"
                        type="text"
                        value={contentDraft.stat1Value}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, stat1Value: e.target.value })
                        }
                        className={`${inputClass} font-mono`}
                      />
                      <input
                        type="text"
                        aria-label="Libellé chiffre clé 1"
                        value={contentDraft.stat1Label}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, stat1Label: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-zinc-400" htmlFor="txt-s2-v">
                        Chiffre clé 2
                      </label>
                      <input
                        id="txt-s2-v"
                        type="text"
                        value={contentDraft.stat2Value}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, stat2Value: e.target.value })
                        }
                        className={`${inputClass} font-mono`}
                      />
                      <input
                        type="text"
                        aria-label="Libellé chiffre clé 2"
                        value={contentDraft.stat2Label}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, stat2Label: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-zinc-400" htmlFor="txt-s3-v">
                        Chiffre clé 3
                      </label>
                      <input
                        id="txt-s3-v"
                        type="text"
                        value={contentDraft.stat3Value}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, stat3Value: e.target.value })
                        }
                        className={`${inputClass} font-mono`}
                      />
                      <input
                        type="text"
                        aria-label="Libellé chiffre clé 3"
                        value={contentDraft.stat3Label}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, stat3Label: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                </section>

                {/* Group 4: Hero & Story Banners Visuals */}
                <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                  <h2 className="font-display text-base font-bold text-white">
                    Images principales de la boutique (Héros &amp; Histoire)
                  </h2>
                  <p className="mt-1 text-xs text-zinc-400">
                    Conservez vos visuels actuels ou remplacez-les directement depuis votre ordinateur ou par URL.
                  </p>
                  <div className="mt-4 grid gap-6 sm:grid-cols-2">
                    <div className="space-y-3 border border-zinc-800 bg-zinc-950 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                          Image bannière Héros
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setContentDraft({ ...contentDraft, heroImageUrl: HERO_IMAGE_URL })
                          }
                          className="text-[11px] text-zinc-400 underline hover:text-amber-400 cursor-pointer"
                        >
                          Image par défaut
                        </button>
                      </div>
                      <div className="aspect-[16/9] overflow-hidden border border-zinc-800 bg-zinc-900">
                        <img
                          src={contentDraft.heroImageUrl || HERO_IMAGE_URL}
                          alt="Aperçu bannière Héros"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <label className="flex h-9 cursor-pointer items-center justify-center gap-2 border border-dashed border-zinc-700 bg-zinc-900/60 px-3 text-xs font-semibold text-zinc-200 hover:border-amber-400 hover:text-amber-400">
                        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Importer une image Héros</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const encoded = await compressUploadedImage(file);
                              setContentDraft((prev) => ({ ...prev, heroImageUrl: encoded }));
                            } catch {
                              // Ignore invalid file
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>

                    <div className="space-y-3 border border-zinc-800 bg-zinc-950 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                          Image section Histoire / Atelier
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setContentDraft({ ...contentDraft, storyImageUrl: STORY_IMAGE_URL })
                          }
                          className="text-[11px] text-zinc-400 underline hover:text-amber-400 cursor-pointer"
                        >
                          Image par défaut
                        </button>
                      </div>
                      <div className="aspect-[16/9] overflow-hidden border border-zinc-800 bg-zinc-900">
                        <img
                          src={contentDraft.storyImageUrl || STORY_IMAGE_URL}
                          alt="Aperçu image Histoire"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <label className="flex h-9 cursor-pointer items-center justify-center gap-2 border border-dashed border-zinc-700 bg-zinc-900/60 px-3 text-xs font-semibold text-zinc-200 hover:border-amber-400 hover:text-amber-400">
                        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Importer une image Histoire</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const encoded = await compressUploadedImage(file);
                              setContentDraft((prev) => ({ ...prev, storyImageUrl: encoded }));
                            } catch {
                              // Ignore invalid file
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </section>

                {/* Group 5: Footer & Contact */}
                <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                  <h2 className="font-display text-base font-bold text-white">
                    Pied de page &amp; contact
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-footer-tag">
                        Description pied de page
                      </label>
                      <textarea
                        id="txt-footer-tag"
                        rows={2}
                        value={contentDraft.footerTagline}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, footerTagline: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-footer-right">
                        Mention bas de page (droite)
                      </label>
                      <input
                        id="txt-footer-right"
                        type="text"
                        value={contentDraft.footerRightNote}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, footerRightNote: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="txt-contact-email">
                        Email de contact client
                      </label>
                      <input
                        id="txt-contact-email"
                        type="email"
                        value={contentDraft.contactEmail}
                        onChange={(e) =>
                          setContentDraft({ ...contentDraft, contactEmail: e.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                </section>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex h-11 items-center gap-2 rounded-lg bg-amber-400 px-6 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300 cursor-pointer"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Enregistrer tous les textes</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>

      {/* Add / Edit Product Slide-Over Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={draft.id ? 'Modifier un article' : 'Ajouter un article'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditorOpen(false);
          }}
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
              <h2 className="font-display text-lg font-bold text-white">
                {draft.id ? 'Modifier l’article' : 'Ajouter un nouvel article'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Fermer l’éditeur"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveProduct}
              className="grid flex-1 gap-8 overflow-y-auto p-6 lg:grid-cols-12"
            >
              {/* Form Fields */}
              <div className="space-y-4 lg:col-span-7">
                {formError && (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                    {formError}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="ed-name">
                      Nom de l’article *
                    </label>
                    <input
                      id="ed-name"
                      type="text"
                      required
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      placeholder="Ex. Hoodie Zip Heavyweight Graphite"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="ed-brand">
                      Marque / Ligne
                    </label>
                    <input
                      id="ed-brand"
                      type="text"
                      value={draft.brand}
                      onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
                      placeholder="Ex. YY STUDIO, Nike, New Balance..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="ed-cat">
                      Catégorie *
                    </label>
                    <select
                      id="ed-cat"
                      value={draft.category}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          category: e.target.value as Exclude<CategorySlug, 'all'>,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="streetwear">Streetwear</option>
                      <option value="sneakers">Sneakers</option>
                      <option value="vetements">Vêtements</option>
                      <option value="accessoires">Accessoires</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="ed-stock">
                      Stock disponible {draft.useSizeStocks ? '(auto-calculé)' : '*'}
                    </label>
                    <input
                      id="ed-stock"
                      type="number"
                      min="0"
                      required
                      disabled={draft.useSizeStocks}
                      value={
                        draft.useSizeStocks
                          ? String(
                              draft.sizesText
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .reduce(
                                  (sum, sz) =>
                                    sum + Math.max(0, parseInt(draft.sizeStocks[sz] ?? '0', 10) || 0),
                                  0
                                )
                            )
                          : draft.stock
                      }
                      onChange={(e) => setDraft({ ...draft, stock: e.target.value })}
                      className={`${inputClass} font-mono disabled:opacity-60`}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="ed-price">
                      Prix de vente (€) *
                    </label>
                    <input
                      id="ed-price"
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={draft.priceEuro}
                      onChange={(e) => setDraft({ ...draft, priceEuro: e.target.value })}
                      className={`${inputClass} font-mono`}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="ed-compare">
                      Prix barré promo (€)
                    </label>
                    <input
                      id="ed-compare"
                      type="number"
                      step="0.01"
                      min="0"
                      value={draft.compareEuro}
                      onChange={(e) => setDraft({ ...draft, compareEuro: e.target.value })}
                      placeholder="Optionnel"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="ed-colors">
                      Coloris (séparés par virgule)
                    </label>
                    <input
                      id="ed-colors"
                      type="text"
                      value={draft.colorsText}
                      onChange={(e) => setDraft({ ...draft, colorsText: e.target.value })}
                      placeholder="Noir, Craie"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="ed-sizes">
                      Tailles (séparées par virgule)
                    </label>
                    <input
                      id="ed-sizes"
                      type="text"
                      value={draft.sizesText}
                      onChange={(e) => setDraft({ ...draft, sizesText: e.target.value })}
                      placeholder="S, M, L, XL"
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Optional Per-Size Stock Management */}
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3.5">
                  <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium text-zinc-200">
                    <span>Gérer le stock par taille / pointure</span>
                    <input
                      type="checkbox"
                      checked={draft.useSizeStocks}
                      onChange={(e) => setDraft({ ...draft, useSizeStocks: e.target.checked })}
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                  {draft.useSizeStocks && (
                    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {draft.sizesText
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .map((sz) => (
                          <div key={`sz-${sz}`} className="flex items-center gap-1.5">
                            <span className="w-9 font-mono text-xs font-bold text-zinc-300">
                              {sz}
                            </span>
                            <input
                              type="number"
                              min="0"
                              value={draft.sizeStocks[sz] ?? '0'}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  sizeStocks: {
                                    ...prev.sizeStocks,
                                    [sz]: e.target.value,
                                  },
                                }))
                              }
                              aria-label={`Stock taille ${sz}`}
                              className="h-8 w-full rounded border border-zinc-700 bg-zinc-950 px-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                            />
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="ed-desc">
                    Description produit
                  </label>
                  <textarea
                    id="ed-desc"
                    rows={3}
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    placeholder="Décrivez la coupe, le grammage et les détails techniques..."
                    className={inputClass}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="ed-tag">
                      Mention courte
                    </label>
                    <input
                      id="ed-tag"
                      type="text"
                      value={draft.tag}
                      onChange={(e) => setDraft({ ...draft, tag: e.target.value })}
                      placeholder="Ex. Série limitée"
                      className={inputClass}
                    />
                  </div>

                  <div className="flex items-end gap-5 pb-2">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-200">
                      <input
                        type="checkbox"
                        checked={draft.isNew}
                        onChange={(e) => setDraft({ ...draft, isNew: e.target.checked })}
                        className="h-4 w-4 accent-amber-400"
                      />
                      <span>Nouveauté</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-200">
                      <input
                        type="checkbox"
                        checked={draft.isBestSeller}
                        onChange={(e) => setDraft({ ...draft, isBestSeller: e.target.checked })}
                        className="h-4 w-4 accent-amber-400"
                      />
                      <span>Meilleure vente</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Right Column: Multi-Photo Gallery Selector & Live Preview */}
              <div className="space-y-4 lg:col-span-5">
                {(() => {
                  const safePreviewIdx =
                    draft.images.length > 0
                      ? Math.min(previewPhotoIndex, draft.images.length - 1)
                      : 0;
                  const activePreviewImage =
                    draft.visualKind === 'image' ? draft.images[safePreviewIdx] : undefined;

                  return (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          Photos de l’article
                        </p>
                        {draft.visualKind === 'image' && (
                          <span className="font-mono text-xs tabular-nums text-zinc-400">
                            {draft.images.length} / {MAX_PRODUCT_IMAGES}
                          </span>
                        )}
                      </div>

                      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
                        <ProductVisual
                          imageUrl={activePreviewImage}
                          blueprint={draft.visualKind === 'blueprint' ? draft.blueprint : undefined}
                          alt={draft.name || 'Aperçu article'}
                          colorName={draft.colorsText.split(',')[0]?.trim()}
                        />

                        {draft.visualKind === 'image' && draft.images.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPhotoIndex(
                                  (safePreviewIdx - 1 + draft.images.length) % draft.images.length
                                )
                              }
                              aria-label="Photo précédente"
                              className="absolute left-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950/80 text-white hover:border-amber-400 hover:text-amber-400 cursor-pointer"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPhotoIndex((safePreviewIdx + 1) % draft.images.length)
                              }
                              aria-label="Photo suivante"
                              className="absolute right-2.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950/80 text-white hover:border-amber-400 hover:text-amber-400 cursor-pointer"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>

                      {/* Attached Photos Gallery Strip */}
                      {draft.visualKind === 'image' && draft.images.length > 0 && (
                        <div className="space-y-2.5 rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-zinc-300">
                              {safePreviewIdx === 0
                                ? 'Photo principale (couverture)'
                                : `Photo ${safePreviewIdx + 1} sur ${draft.images.length}`}
                            </span>

                            <div className="flex items-center gap-2">
                              {safePreviewIdx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleSetPrimaryImage(safePreviewIdx)}
                                  className="inline-flex h-7 items-center gap-1 rounded border border-amber-400/50 bg-amber-400/10 px-2 text-[11px] font-semibold text-amber-400 transition-colors hover:bg-amber-400 hover:text-zinc-950 cursor-pointer whitespace-nowrap"
                                >
                                  <Star className="h-3 w-3" aria-hidden="true" />
                                  <span>Principale</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveDraftImage(safePreviewIdx)}
                                aria-label={`Supprimer la photo ${safePreviewIdx + 1}`}
                                className="inline-flex h-7 items-center gap-1 rounded border border-zinc-700 px-2 text-[11px] font-medium text-zinc-300 transition-colors hover:border-red-500/50 hover:text-red-400 cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                                <span>Retirer</span>
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-6 gap-1.5">
                            {draft.images.map((imgUrl, idx) => {
                              const active = idx === safePreviewIdx;
                              return (
                                <div key={`${imgUrl.slice(0, 32)}-${idx}`} className="relative group/thumb">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewPhotoIndex(idx)}
                                    aria-label={`Prévisualiser la photo ${idx + 1}`}
                                    className={`aspect-square w-full overflow-hidden rounded-md border-2 bg-zinc-950 transition-colors cursor-pointer ${
                                      active
                                        ? 'border-amber-400'
                                        : 'border-zinc-800 hover:border-zinc-600'
                                    }`}
                                  >
                                    <img
                                      src={imgUrl}
                                      alt={`Miniature ${idx + 1}`}
                                      className="h-full w-full object-cover"
                                    />
                                  </button>
                                  {idx === 0 && (
                                    <span className="pointer-events-none absolute left-1 top-1 rounded bg-zinc-950/85 px-1 font-mono text-[9px] font-bold text-amber-400">
                                      1
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <label className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-700 bg-zinc-900/50 px-3 py-2 text-center text-xs font-semibold text-zinc-200 transition-colors hover:border-amber-400 hover:text-amber-400">
                        <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Ajouter une ou plusieurs photos ({MAX_PRODUCT_IMAGES} max)</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageFileChange}
                          className="sr-only"
                        />
                      </label>

                      <div>
                        <p className="mb-2 text-xs text-zinc-400">
                          Ou ajouter un visuel studio :
                        </p>
                        <div className="grid grid-cols-5 gap-2">
                          {PRESET_STUDIO_IMAGES.map((preset) => {
                            const alreadyAdded =
                              draft.visualKind === 'image' && draft.images.includes(preset.url);
                            return (
                              <button
                                key={preset.url}
                                type="button"
                                title={
                                  alreadyAdded
                                    ? `${preset.label} (déjà ajouté)`
                                    : `Ajouter ${preset.label}`
                                }
                                onClick={() => handleAddPresetImage(preset.url)}
                                className={`relative aspect-square overflow-hidden rounded-lg border-2 transition-colors cursor-pointer ${
                                  alreadyAdded
                                    ? 'border-amber-400'
                                    : 'border-zinc-800 hover:border-zinc-600'
                                }`}
                              >
                                <img
                                  src={preset.url}
                                  alt={preset.label}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="mb-2 text-xs text-zinc-400">
                          Ou un patron technique studio :
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {BLUEPRINT_OPTIONS.map((bp) => {
                            const active =
                              draft.visualKind === 'blueprint' && draft.blueprint === bp.id;
                            return (
                              <button
                                key={bp.id}
                                type="button"
                                onClick={() => {
                                  setFormError(null);
                                  setDraft({ ...draft, visualKind: 'blueprint', blueprint: bp.id });
                                }}
                                className={`h-8 rounded-md border px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'border-amber-400 bg-amber-400 text-zinc-950'
                                    : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600'
                                }`}
                              >
                                {bp.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-3 border-t border-zinc-800 pt-4">
                        <button
                          type="button"
                          onClick={() => setEditorOpen(false)}
                          className="h-11 rounded-lg border border-zinc-700 px-4 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          type="submit"
                          className="h-11 rounded-lg bg-amber-400 px-6 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300 cursor-pointer"
                        >
                          {draft.id ? 'Enregistrer' : 'Publier l’article'}
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Packing Slip Modal */}
      {printOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Bon de préparation ${printOrder.id}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPrintOrder(null);
          }}
        >
          <div className="w-full max-w-lg border border-zinc-700 bg-white p-6 text-zinc-950 shadow-2xl">
            <div className="flex items-start justify-between border-b border-zinc-200 pb-4">
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-500">
                  {siteContent.brandName} · Bon de préparation
                </p>
                <h2 className="mt-1 font-display text-xl font-extrabold text-zinc-950">
                  Commande #{printOrder.id}
                </h2>
                <p className="text-xs text-zinc-600">
                  Passée le {new Date(printOrder.createdAt).toLocaleString('fr-FR')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintOrder(null)}
                aria-label="Fermer l’aperçu d’impression"
                className="flex h-8 w-8 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer print:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-bold uppercase tracking-wider text-zinc-500">Destinataire</p>
                <p className="mt-1 font-semibold">{printOrder.shipping.fullName}</p>
                <p>{printOrder.shipping.address}</p>
                <p>
                  {printOrder.shipping.postalCode} {printOrder.shipping.city}
                </p>
                <p>{printOrder.shipping.country}</p>
              </div>
              <div>
                <p className="font-bold uppercase tracking-wider text-zinc-500">Contact &amp; Règlement</p>
                <p className="mt-1">{printOrder.shipping.email}</p>
                <p>{printOrder.shipping.phone}</p>
                <p className="mt-1 font-semibold">
                  {printOrder.paidWithStripe
                    ? 'Payé par Stripe'
                    : printOrder.shipping.paymentMethod === 'cod'
                      ? `À encaisser : ${formatEuro(printOrder.totalCents)}`
                      : 'Payé par carte'}
                </p>
              </div>
            </div>

            <table className="mt-5 w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-zinc-300 text-zinc-600">
                  <th className="py-2 font-bold">Article</th>
                  <th className="py-2 font-bold">Variante</th>
                  <th className="py-2 text-center font-bold">Qté</th>
                  <th className="py-2 text-right font-bold">Sous-total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {printOrder.items.map((item) => (
                  <tr key={`${item.productId}-${item.color}-${item.size}`}>
                    <td className="py-2 font-medium">{item.name}</td>
                    <td className="py-2 text-zinc-600">
                      {item.color} · {item.size}
                    </td>
                    <td className="py-2 text-center font-mono font-bold">{item.quantity}</td>
                    <td className="py-2 text-right font-mono">
                      {formatEuro(item.priceCents * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 border-t border-zinc-300 pt-3 text-right font-mono text-sm font-bold">
              Total commande : {formatEuro(printOrder.totalCents)}
            </div>

            <div className="mt-6 flex justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => setPrintOrder(null)}
                className="h-9 border border-zinc-300 px-4 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 bg-zinc-950 px-4 text-xs font-bold text-white hover:bg-zinc-800 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Imprimer le bon</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
