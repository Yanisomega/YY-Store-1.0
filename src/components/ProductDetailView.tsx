import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { formatEuro, getProductImages } from '../data/catalog';
import { Product } from '../types/store';
import { ProductCard } from './ProductCard';
import { ProductVisual } from './ProductVisual';

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, color: string, size: string, quantity: number) => void;
  onOpenCart: () => void;
}

export function ProductDetailView({
  product,
  relatedProducts,
  onBack,
  onSelectProduct,
  onAddToCart,
  onOpenCart,
}: ProductDetailViewProps) {
  const [selectedColor, setSelectedColor] = useState(product.colors[0] || 'Standard');
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || 'Unique');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const galleryImages = getProductImages(product);
  const safePhotoIndex =
    galleryImages.length > 0 ? Math.min(activePhotoIndex, galleryImages.length - 1) : 0;

  useEffect(() => {
    setSelectedColor(product.colors[0] || 'Standard');
    setSelectedSize(product.sizes[0] || 'Unique');
    setQuantity(1);
    setAddedFeedback(false);
    setActivePhotoIndex(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product]);

  const hasDiscount =
    typeof product.compareAtPriceCents === 'number' &&
    product.compareAtPriceCents > product.priceCents;
  const discountPct = hasDiscount
    ? Math.round((1 - product.priceCents / product.compareAtPriceCents!) * 100)
    : 0;
  const isOutOfStock = product.stock <= 0;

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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-zinc-400 transition-colors hover:text-white cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Retour à la boutique</span>
      </button>

      <div className="mt-6 grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left: Sticky Product Gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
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
                  className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950/80 text-white backdrop-blur-sm transition-colors hover:border-amber-400 hover:text-amber-400 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={showNextPhoto}
                  aria-label="Photo suivante"
                  className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950/80 text-white backdrop-blur-sm transition-colors hover:border-amber-400 hover:text-amber-400 cursor-pointer"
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
                    className={`aspect-[4/3] overflow-hidden rounded-lg border-2 bg-zinc-900 transition-colors cursor-pointer ${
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

          <div className="mt-4 grid grid-cols-2 gap-4 rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 text-xs text-zinc-300">
            <div>
              <p className="font-semibold uppercase tracking-wider text-zinc-500">Matière</p>
              <p className="mt-1 leading-relaxed">{product.materialNote}</p>
            </div>
            <div>
              <p className="font-semibold uppercase tracking-wider text-zinc-500">Coupe &amp; taille</p>
              <p className="mt-1 leading-relaxed">{product.fitNote}</p>
            </div>
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
              <span>{product.categoryLabel}</span>
              {product.tag && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-400">{product.tag}</span>
                </>
              )}
            </div>

            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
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
                  <span className="text-xs font-semibold text-amber-400">
                    -{discountPct} %
                  </span>
                </>
              )}
            </div>

            <p className="mt-5 text-sm leading-relaxed text-zinc-300">{product.description}</p>

            {/* Color selector */}
            <div className="mt-6 border-t border-zinc-800 pt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-zinc-400">
                  Coloris
                </span>
                <span className="font-medium text-zinc-200">{selectedColor}</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.colors.map((color) => {
                  const active = selectedColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`min-h-10 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-amber-400 bg-amber-400 text-zinc-950'
                          : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500 hover:text-white'
                      }`}
                    >
                      {color}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size selector */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-zinc-400">
                  Taille
                </span>
                <span className="font-mono font-medium text-zinc-200">{selectedSize}</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.sizes.map((size) => {
                  const active = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-h-11 min-w-12 rounded-lg border px-3 text-sm font-semibold font-mono tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'border-white bg-white text-zinc-950'
                          : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500 hover:text-white'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity + Primary CTA */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <div className="flex h-12 items-center rounded-lg border border-zinc-700 bg-zinc-950">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="Réduire la quantité"
                  className="flex h-full w-11 items-center justify-center text-zinc-300 hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center font-mono text-sm font-bold tabular-nums text-white">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  disabled={quantity >= product.stock}
                  aria-label="Augmenter la quantité"
                  className="flex h-full w-11 items-center justify-center text-zinc-300 hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                disabled={isOutOfStock}
                className={`inline-flex h-12 flex-1 min-w-44 items-center justify-center gap-2 rounded-lg px-6 text-sm font-bold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  isOutOfStock
                    ? 'cursor-not-allowed bg-zinc-800 text-zinc-500'
                    : addedFeedback
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                }`}
              >
                {isOutOfStock ? (
                  <span>Rupture de stock</span>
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
            </div>

            {addedFeedback && (
              <button
                type="button"
                onClick={onOpenCart}
                className="mt-3 w-full rounded-lg border border-zinc-700 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white cursor-pointer"
              >
                Voir le panier et finaliser la commande
              </button>
            )}

            <p className="mt-3 text-xs text-zinc-400 tabular-nums">
              {isOutOfStock
                ? 'Réapprovisionnement prévu prochainement.'
                : product.stock <= 10
                  ? `Stock limité · Plus que ${product.stock} exemplaires disponibles.`
                  : 'En stock · Expédition sous 48 h ouvrées.'}
            </p>

            <div className="mt-6 space-y-2.5 border-t border-zinc-800 pt-5 text-xs text-zinc-300">
              <div className="flex items-center gap-2.5">
                <Truck className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>Livraison suivie offerte dès 80,00 € d’achat</span>
              </div>
              <div className="flex items-center gap-2.5">
                <RotateCcw className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>Retours gratuits et échanges sous 30 jours</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>Paiement chiffré ou paiement à la livraison</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related products */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 border-t border-zinc-800 pt-12">
          <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
            Compléter la tenue
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedProducts.slice(0, 3).map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onSelect={onSelectProduct}
                onQuickAdd={(p) => onAddToCart(p, p.colors[0], p.sizes[0], 1)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
