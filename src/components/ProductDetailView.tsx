import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { formatEuro, getProductImages } from '../data/catalog';
import { Product, ProductReview } from '../types/store';
import { ProductCard } from './ProductCard';
import { ProductVisual } from './ProductVisual';
import { SizeGuideDialog } from './SizeGuideDialog';

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  reviews?: ProductReview[];
  allReviews?: ProductReview[];
  isFavorite?: boolean;
  favoriteIds?: string[];
  onToggleFavorite?: (product: Product) => void;
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, color: string, size: string, quantity: number) => void;
  onOpenCart: () => void;
  onSubmitReview?: (payload: {
    productId: string;
    authorName: string;
    rating: number;
    fitFeedback: 'petit' | 'normal' | 'grand';
    comment: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSubscribeStockAlert?: (
    productId: string,
    size: string,
    email: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function ProductDetailView({
  product,
  relatedProducts,
  reviews = [],
  allReviews = [],
  isFavorite = false,
  favoriteIds = [],
  onToggleFavorite,
  onBack,
  onSelectProduct,
  onAddToCart,
  onOpenCart,
  onSubmitReview,
  onSubscribeStockAlert,
}: ProductDetailViewProps) {
  const [selectedColor, setSelectedColor] = useState(product.colors[0] || 'Standard');
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || 'Unique');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  const [alertEmail, setAlertEmail] = useState('');
  const [alertStatus, setAlertStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewFit, setReviewFit] = useState<'petit' | 'normal' | 'grand'>('normal');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const galleryImages = getProductImages(product);
  const safePhotoIndex =
    galleryImages.length > 0 ? Math.min(activePhotoIndex, galleryImages.length - 1) : 0;

  useEffect(() => {
    setSelectedColor(product.colors[0] || 'Standard');
    const firstAvailableSize = product.sizeStocks
      ? product.sizes.find((s) => (product.sizeStocks?.[s] ?? 0) > 0) || product.sizes[0]
      : product.sizes[0];
    setSelectedSize(firstAvailableSize || 'Unique');
    setQuantity(1);
    setAddedFeedback(false);
    setActivePhotoIndex(0);
    setAlertStatus('idle');
    setAlertMessage(null);
    setReviewFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product]);

  const sizeStock = product.sizeStocks
    ? (product.sizeStocks[selectedSize] ?? 0)
    : product.stock;
  const maxQuantity = Math.max(1, sizeStock);

  useEffect(() => {
    setQuantity((q) => Math.min(q, maxQuantity));
  }, [maxQuantity]);

  const hasDiscount =
    typeof product.compareAtPriceCents === 'number' &&
    product.compareAtPriceCents > product.priceCents;
  const discountPct = hasDiscount
    ? Math.round((1 - product.priceCents / product.compareAtPriceCents!) * 100)
    : 0;
  const isOutOfStock = product.stock <= 0 || sizeStock <= 0;

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return null;
    return reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  }, [reviews]);

  const fitConsensus = useMemo(() => {
    if (reviews.length === 0) return null;
    const counts = { petit: 0, normal: 0, grand: 0 };
    for (const r of reviews) counts[r.fitFeedback]++;
    if (counts.normal >= counts.petit && counts.normal >= counts.grand) return 'Taille normalement';
    if (counts.petit > counts.grand) return 'Taille légèrement petit';
    return 'Taille légèrement grand';
  }, [reviews]);

  function handleAdd() {
    if (isOutOfStock) return;
    onAddToCart(product, selectedColor, selectedSize, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 2200);
  }

  function showPreviousPhoto() {
    if (galleryImages.length <= 1) return;
    setActivePhotoIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  }

  function showNextPhoto() {
    if (galleryImages.length <= 1) return;
    setActivePhotoIndex((prev) => (prev + 1) % galleryImages.length);
  }

  async function handleStockAlertSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onSubscribeStockAlert) return;
    setAlertStatus('loading');
    setAlertMessage(null);
    const res = await onSubscribeStockAlert(product.id, selectedSize, alertEmail);
    if (res.ok) {
      setAlertStatus('success');
      setAlertMessage(`Alerte enregistrée pour la taille ${selectedSize}. Vous serez prévenu dès le retour en stock.`);
      setAlertEmail('');
    } else {
      setAlertStatus('error');
      setAlertMessage(res.error || 'Veuillez vérifier votre adresse email.');
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onSubmitReview) return;
    setSubmittingReview(true);
    setReviewFeedback(null);
    const res = await onSubmitReview({
      productId: product.id,
      authorName: reviewAuthor,
      rating: reviewRating,
      fitFeedback: reviewFit,
      comment: reviewComment,
    });
    setSubmittingReview(false);
    if (res.ok) {
      setReviewAuthor('');
      setReviewComment('');
      setReviewRating(5);
      setReviewFit('normal');
      setReviewFeedback({ ok: true, text: 'Merci ! Votre avis est maintenant publié.' });
    } else {
      setReviewFeedback({ ok: false, text: res.error || 'Impossible de publier votre avis.' });
    }
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-10 items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400 transition-colors hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Retour au catalogue</span>
        </button>

        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          {product.categoryLabel} / <span className="text-zinc-300">{product.name}</span>
        </p>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left: Courir-style Editorial Gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <div className="relative aspect-[4/3] w-full overflow-hidden border border-zinc-800 bg-zinc-900">
            <ProductVisual
              imageUrl={galleryImages[safePhotoIndex]}
              blueprint={product.blueprint}
              alt={`${product.name} — photo ${safePhotoIndex + 1}`}
              colorName={selectedColor}
            />

            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={showPreviousPhoto}
                  aria-label="Photo précédente"
                  className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center border border-zinc-700 bg-zinc-950/85 text-white backdrop-blur-sm transition-colors hover:border-amber-400 hover:text-amber-400 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={showNextPhoto}
                  aria-label="Photo suivante"
                  className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center border border-zinc-700 bg-zinc-950/85 text-white backdrop-blur-sm transition-colors hover:border-amber-400 hover:text-amber-400 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-6">
              {galleryImages.map((imgUrl, index) => {
                const isActive = index === safePhotoIndex;
                return (
                  <button
                    key={`${imgUrl.slice(0, 48)}-${index}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(index)}
                    aria-label={`Afficher la photo ${index + 1}`}
                    aria-current={isActive ? 'true' : undefined}
                    className={`aspect-[4/3] overflow-hidden border-2 bg-zinc-900 transition-colors cursor-pointer ${
                      isActive
                        ? 'border-amber-400'
                        : 'border-zinc-800 opacity-75 hover:border-zinc-600 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} — miniature ${index + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 border border-zinc-800 bg-zinc-900/40 p-5 text-xs text-zinc-300 sm:grid-cols-2">
            <div>
              <p className="font-bold uppercase tracking-wider text-zinc-400">Composition &amp; matière</p>
              <p className="mt-1.5 leading-relaxed">{product.materialNote}</p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-wider text-zinc-400">Coupe &amp; conseil taille</p>
              <p className="mt-1.5 leading-relaxed">{product.fitNote}</p>
            </div>
          </div>
        </div>

        {/* Right: Courir-style Purchase Column */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="border border-zinc-800 bg-zinc-950 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                {product.brand && (
                  <>
                    <span className="text-zinc-200">{product.brand}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>{product.categoryLabel}</span>
                {product.tag && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-400">{product.tag}</span>
                  </>
                )}
              </div>

              {avgRating && (
                <a
                  href="#avis-clients"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:underline"
                >
                  <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span className="font-mono">{avgRating.toFixed(1).replace('.', ',')}</span>
                  <span className="text-zinc-400">({reviews.length} avis)</span>
                </a>
              )}
            </div>

            <h1 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-tight text-white sm:text-3xl">
              {product.name}
            </h1>

            <div className="mt-4 flex items-baseline gap-3 font-mono tabular-nums">
              <span className="text-2xl font-bold text-white">
                {formatEuro(product.priceCents)}
              </span>
              {hasDiscount && (
                <>
                  <span className="text-base text-zinc-500 line-through">
                    {formatEuro(product.compareAtPriceCents!)}
                  </span>
                  <span className="bg-amber-400 px-2 py-0.5 text-xs font-extrabold text-zinc-950">
                    -{discountPct} %
                  </span>
                </>
              )}
            </div>

            {product.priceCents >= 8000 && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-zinc-300">
                <CreditCard className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>
                  Payez en 3× <strong className="text-white">{formatEuro(Math.round(product.priceCents / 3))}</strong> ou 4×{' '}
                  <strong className="text-white">{formatEuro(Math.round(product.priceCents / 4))}</strong> sans frais
                </span>
              </p>
            )}

            <p className="mt-5 text-sm leading-relaxed text-zinc-300">{product.description}</p>

            {/* Color selector */}
            <div className="mt-6 border-t border-zinc-800 pt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-zinc-400">
                  Coloris
                </span>
                <span className="font-semibold text-white">{selectedColor}</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.colors.map((color) => {
                  const active = selectedColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`min-h-10 border px-4 py-2 text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-amber-400 bg-amber-400 text-zinc-950'
                          : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500 hover:text-white'
                      }`}
                    >
                      {color}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Courir-style Size Matrix */}
            <div className="mt-6">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold uppercase tracking-wider text-zinc-400">
                  Sélectionner votre taille : <span className="font-mono text-white">{selectedSize}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 text-zinc-300 underline decoration-zinc-600 underline-offset-4 transition-colors hover:text-amber-400 hover:decoration-amber-400 cursor-pointer"
                >
                  <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Guide des tailles</span>
                </button>
              </div>
              <div className="mt-2.5 grid grid-cols-4 gap-2">
                {product.sizes.map((size) => {
                  const active = selectedSize === size;
                  const sStock = product.sizeStocks ? (product.sizeStocks[size] ?? 0) : product.stock;
                  const sizeEmpty = sStock <= 0;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        setSelectedSize(size);
                        setAlertStatus('idle');
                        setAlertMessage(null);
                      }}
                      className={`h-11 border px-2 text-sm font-bold font-mono tabular-nums transition-colors cursor-pointer ${
                        active
                          ? sizeEmpty
                            ? 'border-amber-400 bg-zinc-900 text-amber-400'
                            : 'border-white bg-white text-zinc-950'
                          : sizeEmpty
                            ? 'border-zinc-800 bg-zinc-950 text-zinc-600 line-through hover:border-zinc-600'
                            : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-400 hover:text-white'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity + Primary CTA + Wishlist */}
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              <div className="flex h-12 items-center border border-zinc-700 bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1 || isOutOfStock}
                  aria-label="Réduire la quantité"
                  className="flex h-full w-10 items-center justify-center text-zinc-300 hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center font-mono text-sm font-bold tabular-nums text-white">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                  disabled={quantity >= maxQuantity || isOutOfStock}
                  aria-label="Augmenter la quantité"
                  className="flex h-full w-10 items-center justify-center text-zinc-300 hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                disabled={isOutOfStock}
                className={`inline-flex h-12 flex-1 min-w-44 items-center justify-center gap-2 px-6 text-xs font-extrabold uppercase tracking-wider transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  isOutOfStock
                    ? 'cursor-not-allowed bg-zinc-800 text-zinc-500'
                    : addedFeedback
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                }`}
              >
                {isOutOfStock ? (
                  <span>Rupture en {selectedSize}</span>
                ) : addedFeedback ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Ajouté au panier</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>Ajouter au panier</span>
                  </>
                )}
              </button>

              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(product)}
                  aria-label={
                    isFavorite
                      ? `Retirer ${product.name} des favoris`
                      : `Ajouter ${product.name} aux favoris`
                  }
                  aria-pressed={isFavorite}
                  className={`flex h-12 w-12 shrink-0 items-center justify-center border transition-colors cursor-pointer ${
                    isFavorite
                      ? 'border-amber-400 bg-amber-400/15 text-amber-400'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500 hover:text-white'
                  }`}
                >
                  <Heart className={`h-5 w-5 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Back in stock email alert when selected size or product is out of stock */}
            {isOutOfStock && onSubscribeStockAlert && (
              <form
                onSubmit={handleStockAlertSubmit}
                className="mt-4 border border-amber-400/40 bg-amber-400/5 p-4"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Alerte retour en stock — Taille {selectedSize}</span>
                </div>
                <p className="mt-1 text-xs text-zinc-300">
                  Recevez une notification par email dès le réassort de cette taille.
                </p>
                <div className="mt-3 flex gap-2">
                  <input
                    type="email"
                    required
                    value={alertEmail}
                    onChange={(e) => setAlertEmail(e.target.value)}
                    placeholder="votre@email.fr"
                    className="h-10 flex-1 border border-zinc-700 bg-zinc-900 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={alertStatus === 'loading'}
                    className="h-10 bg-amber-400 px-4 text-xs font-extrabold uppercase tracking-wider text-zinc-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap"
                  >
                    {alertStatus === 'loading' ? '...' : 'Me prévenir'}
                  </button>
                </div>
                {alertMessage && (
                  <p
                    className={`mt-2 text-xs ${
                      alertStatus === 'success' ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {alertMessage}
                  </p>
                )}
              </form>
            )}

            {addedFeedback && (
              <button
                type="button"
                onClick={onOpenCart}
                className="mt-3 w-full border border-zinc-700 py-3 text-xs font-bold uppercase tracking-wider text-zinc-200 transition-colors hover:border-white hover:text-white cursor-pointer"
              >
                Voir le panier et commander
              </button>
            )}

            <p className="mt-3 text-xs text-zinc-400 tabular-nums">
              {isOutOfStock
                ? 'Réapprovisionnement prévu prochainement.'
                : sizeStock <= 5
                  ? `Stock limité en taille ${selectedSize} · Plus que ${sizeStock} exemplaire(s).`
                  : 'En stock · Expédition sous 48 h ouvrées.'}
            </p>

            <div className="mt-6 space-y-2.5 border-t border-zinc-800 pt-5 text-xs text-zinc-300">
              <div className="flex items-center gap-2.5">
                <Truck className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>Livraison suivie offerte dès 80,00 € d’achat</span>
              </div>
              <div className="flex items-center gap-2.5">
                <RotateCcw className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>Échanges et retours gratuits sous 30 jours</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>Paiement sécurisé par carte ou à la livraison · Points fidélité YY inclus</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Verified Customer Reviews & Fit Feedback */}
      <section id="avis-clients" className="mt-16 border-t border-zinc-800 pt-12">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
              Retours clients &amp; ressenti taille
            </p>
            <h2 className="mt-1 font-display text-xl font-extrabold uppercase text-white sm:text-2xl">
              Avis sur cet article ({reviews.length})
            </h2>

            {avgRating ? (
              <div className="mt-4 flex flex-wrap items-center gap-4 border border-zinc-800 bg-zinc-900/40 p-4">
                <div>
                  <p className="font-mono text-3xl font-extrabold text-white">
                    {avgRating.toFixed(1).replace('.', ',')}
                    <span className="text-sm text-zinc-500"> / 5</span>
                  </p>
                  <div className="mt-1 flex items-center gap-0.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-3.5 w-3.5 ${
                          star <= Math.round(avgRating) ? 'fill-current' : 'text-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {fitConsensus && (
                  <div className="border-l border-zinc-800 pl-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Ressenti coupe
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-white">{fitConsensus}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-zinc-400">
                Aucun avis pour le moment. Partagez votre ressenti sur la coupe et la matière.
              </p>
            )}

            {onSubmitReview && (
              <form
                onSubmit={handleReviewSubmit}
                className="mt-6 space-y-3.5 border border-zinc-800 bg-zinc-900/30 p-5"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-white">
                  Laisser un avis client
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    placeholder="Votre prénom"
                    className="h-10 border border-zinc-700 bg-zinc-950 px-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                  />
                  <select
                    value={reviewFit}
                    onChange={(e) => setReviewFit(e.target.value as 'petit' | 'normal' | 'grand')}
                    aria-label="Ressenti de la taille"
                    className="h-10 border border-zinc-700 bg-zinc-950 px-3 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="petit">Taille petit</option>
                    <option value="normal">Taille normalement</option>
                    <option value="grand">Taille grand</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-400">Note :</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`${star} étoile${star > 1 ? 's' : ''}`}
                      className="p-0.5 cursor-pointer"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          star <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-zinc-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                <textarea
                  required
                  rows={2}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Qualité des finitions, confort, pointure..."
                  className="w-full border border-zinc-700 bg-zinc-950 p-3 text-xs text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                />

                {reviewFeedback && (
                  <p
                    className={`text-xs ${
                      reviewFeedback.ok ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {reviewFeedback.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submittingReview}
                  className="h-10 w-full bg-white text-xs font-extrabold uppercase tracking-wider text-zinc-950 transition-colors hover:bg-amber-400 cursor-pointer"
                >
                  {submittingReview ? 'Publication...' : 'Publier mon avis'}
                </button>
              </form>
            )}
          </div>

          <div className="space-y-3 lg:col-span-7">
            {reviews.length === 0 ? (
              <div className="flex h-full min-h-40 items-center justify-center border border-zinc-800 bg-zinc-900/20 p-6 text-sm text-zinc-400">
                Soyez le premier client à évaluer cet article.
              </div>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="border border-zinc-800 bg-zinc-900/30 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-display text-sm font-bold text-white">
                        {rev.authorName}
                      </span>
                      {rev.verifiedPurchase && (
                        <span className="border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                          Achat vérifié
                        </span>
                      )}
                      <span className="border border-zinc-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
                        {rev.fitFeedback === 'petit'
                          ? 'Taille petit'
                          : rev.fitFeedback === 'grand'
                            ? 'Taille grand'
                            : 'Taille normale'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-amber-400">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-3.5 w-3.5 ${
                            star <= rev.rating ? 'fill-current' : 'text-zinc-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">{rev.comment}</p>
                  <p className="mt-2 font-mono text-[11px] text-zinc-500">
                    {new Date(rev.createdAt).toLocaleDateString('fr-FR')}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related products */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-zinc-800 pt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
                Sélection associée
              </p>
              <h2 className="mt-1 font-display text-xl font-extrabold uppercase text-white sm:text-2xl">
                Compléter le look
              </h2>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.slice(0, 4).map((item) => {
              const itemReviews = allReviews.filter((r) => r.productId === item.id);
              const itemAvg =
                itemReviews.length > 0
                  ? itemReviews.reduce((s, r) => s + r.rating, 0) / itemReviews.length
                  : undefined;
              return (
                <ProductCard
                  key={item.id}
                  product={item}
                  isFavorite={favoriteIds.includes(item.id)}
                  onToggleFavorite={onToggleFavorite}
                  onSelect={onSelectProduct}
                  onQuickAdd={(p, size) =>
                    onAddToCart(p, p.colors[0], size || p.sizes[0], 1)
                  }
                  averageRating={itemAvg}
                  reviewCount={itemReviews.length}
                />
              );
            })}
          </div>
        </section>
      )}

      <SizeGuideDialog
        open={sizeGuideOpen}
        initialCategory={product.category}
        onClose={() => setSizeGuideOpen(false)}
      />
    </div>
  );
}
