import { useState } from 'react';
import { Check, Heart, Plus, Star } from 'lucide-react';
import { formatEuro, getProductImages } from '../data/catalog';
import { Product } from '../types/store';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onQuickAdd: (product: Product, size?: string) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (product: Product) => void;
  averageRating?: number;
  reviewCount?: number;
}

export function ProductCard({
  product,
  onSelect,
  onQuickAdd,
  isFavorite = false,
  onToggleFavorite,
  averageRating,
  reviewCount = 0,
}: ProductCardProps) {
  const getInitialSize = () => {
    if (product.sizeStocks) {
      const inStockSize = product.sizes.find((s) => (product.sizeStocks?.[s] ?? product.stock) > 0);
      if (inStockSize) return inStockSize;
    }
    return product.sizes[0] || 'Unique';
  };

  const [selectedSize, setSelectedSize] = useState<string>(getInitialSize);
  const [justAdded, setJustAdded] = useState(false);
  const images = getProductImages(product);
  const primaryImage = images[0];
  const hoverImage = images[1];

  const effectiveSize = product.sizes.includes(selectedSize) ? selectedSize : getInitialSize();
  const effectiveStock = product.sizeStocks
    ? (product.sizeStocks[effectiveSize] ?? 0)
    : product.stock;

  const hasDiscount =
    typeof product.compareAtPriceCents === 'number' &&
    product.compareAtPriceCents > product.priceCents;
  const discountPct = hasDiscount
    ? Math.round((1 - product.priceCents / product.compareAtPriceCents!) * 100)
    : 0;

  const badgeLabel = hasDiscount
    ? `-${discountPct} %`
    : product.tag || (product.isNew ? 'Nouveauté' : undefined);

  const showQuickSizes = product.sizes.length > 1;
  const installmentCents = product.priceCents >= 8000 ? Math.round(product.priceCents / 3) : null;

  function handleQuickAdd(e: React.MouseEvent) {
    e.stopPropagation();
    if (product.stock <= 0 || effectiveStock <= 0) return;
    onQuickAdd(product, effectiveSize);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  }

  return (
    <article className="group flex flex-col border border-zinc-800/80 bg-zinc-950 transition-colors duration-200 hover:border-zinc-600">
      {/* Courir-style Sharp Editorial Image Frame (4:3 uniform geometry) */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-900">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="block h-full w-full text-left cursor-pointer"
          aria-label={`Voir la fiche produit ${product.name}`}
        >
          <ProductVisual
            imageUrl={primaryImage}
            blueprint={product.blueprint}
            alt={product.name}
            colorName={product.colors[0]}
            className="transition-transform duration-500 group-hover:scale-[1.04]"
          />
          {hoverImage && (
            <img
              src={hoverImage}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-300 group-hover:scale-[1.04] group-hover:opacity-100"
            />
          )}
        </button>

        {/* Top-left sharp editorial tag (like Courir EXCLU / NOUVEAU / PROMO) */}
        {badgeLabel && (
          <span
            className={`pointer-events-none absolute left-0 top-3 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
              hasDiscount
                ? 'bg-amber-400 text-zinc-950'
                : 'bg-zinc-950/90 text-white border-y border-r border-zinc-800'
            }`}
          >
            {badgeLabel}
          </span>
        )}

        {/* Top-right wishlist heart */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(product);
            }}
            aria-label={
              isFavorite
                ? `Retirer ${product.name} des favoris`
                : `Ajouter ${product.name} aux favoris`
            }
            aria-pressed={isFavorite}
            className={`absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center border backdrop-blur-sm transition-colors cursor-pointer ${
              isFavorite
                ? 'border-amber-400 bg-amber-400 text-zinc-950'
                : 'border-zinc-800/90 bg-zinc-950/75 text-zinc-300 hover:border-zinc-500 hover:text-white'
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Courir-style Crisp Retail Metadata */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <span className="truncate">
              {product.brand ? `${product.brand} · ` : ''}
              {product.categoryLabel}
            </span>
            {reviewCount > 0 && averageRating ? (
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-amber-400">
                <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>{averageRating.toFixed(1).replace('.', ',')}</span>
                <span className="text-zinc-500">({reviewCount})</span>
              </span>
            ) : (
              <span className="text-zinc-500 shrink-0">
                {product.colors.length > 1
                  ? `${product.colors.length} coloris`
                  : product.colors[0]}
                {images.length > 1 ? ` · ${images.length} vues` : ''}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="mt-1.5 block text-left font-display text-[15px] font-bold leading-snug text-white transition-colors hover:text-amber-400 cursor-pointer"
          >
            {product.name}
          </button>

          {showQuickSizes && (
            <div className="mt-2.5 flex flex-wrap gap-1" aria-label="Choix rapide de la taille">
              {product.sizes.slice(0, 6).map((size) => {
                const sizeOut = product.sizeStocks ? (product.sizeStocks[size] ?? 0) <= 0 : false;
                const active = effectiveSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={sizeOut}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedSize(size);
                    }}
                    className={`h-6 min-w-7 border px-1.5 font-mono text-[10px] font-bold transition-colors ${
                      sizeOut
                        ? 'cursor-not-allowed border-zinc-800/60 bg-zinc-950 text-zinc-600 line-through'
                        : active
                          ? 'cursor-pointer border-white bg-white text-zinc-950'
                          : 'cursor-pointer border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-500 hover:text-white'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-zinc-800/80 pt-3">
          <div className="min-w-0 font-mono tabular-nums">
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-bold text-white">
                {formatEuro(product.priceCents)}
              </span>
              {hasDiscount && (
                <span className="text-xs text-zinc-500 line-through">
                  {formatEuro(product.compareAtPriceCents!)}
                </span>
              )}
            </div>
            {installmentCents && (
              <p className="mt-0.5 text-[10px] font-sans text-zinc-400">
                ou 3× {formatEuro(installmentCents)} sans frais
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={product.stock <= 0 || effectiveStock <= 0}
            className={`inline-flex h-9 items-center gap-1.5 px-3 text-[11px] font-bold uppercase tracking-wider transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              product.stock <= 0 || effectiveStock <= 0
                ? 'cursor-not-allowed bg-zinc-900 text-zinc-500 border border-zinc-800'
                : justAdded
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'border border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-amber-400 hover:bg-amber-400 hover:text-zinc-950'
            }`}
          >
            {product.stock <= 0 || effectiveStock <= 0 ? (
              <span>Épuisé</span>
            ) : justAdded ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ajouté</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ajouter</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
