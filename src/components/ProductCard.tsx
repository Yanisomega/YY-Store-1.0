import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { formatEuro, getProductImages } from '../data/catalog';
import { Product } from '../types/store';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({ product, onSelect, onQuickAdd }: ProductCardProps) {
  const [justAdded, setJustAdded] = useState(false);
  const images = getProductImages(product);
  const primaryImage = images[0];
  const hoverImage = images[1];

  const hasDiscount =
    typeof product.compareAtPriceCents === 'number' &&
    product.compareAtPriceCents > product.priceCents;
  const discountPct = hasDiscount
    ? Math.round((1 - product.priceCents / product.compareAtPriceCents!) * 100)
    : 0;

  const secondaryLabel = hasDiscount
    ? `-${discountPct} %`
    : product.tag || (product.isNew ? 'Nouveauté' : undefined);

  function handleQuickAdd(e: React.MouseEvent) {
    e.stopPropagation();
    if (product.stock <= 0) return;
    onQuickAdd(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  }

  return (
    <article className="group flex flex-col rounded-xl border border-zinc-800/80 bg-zinc-900/50 transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-700 hover:bg-zinc-900">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full overflow-hidden rounded-t-[11px] bg-zinc-900 text-left cursor-pointer"
        aria-label={`Voir la fiche produit ${product.name}`}
      >
        <ProductVisual
          imageUrl={primaryImage}
          blueprint={product.blueprint}
          alt={product.name}
          colorName={product.colors[0]}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {hoverImage && (
          <img
            src={hoverImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            loading="lazy"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-300 group-hover:scale-[1.03] group-hover:opacity-100"
          />
        )}
      </button>

      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
            <span>{product.categoryLabel}</span>
            {secondaryLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className={hasDiscount ? 'text-amber-400' : 'text-zinc-300'}>
                  {secondaryLabel}
                </span>
              </>
            )}
            {images.length > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-zinc-500">{images.length} photos</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="mt-1.5 block text-left text-base font-semibold leading-snug text-zinc-100 transition-colors hover:text-amber-400 cursor-pointer"
          >
            {product.name}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-zinc-800/80 pt-3.5">
          <div className="flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-[15px] font-semibold text-white">
              {formatEuro(product.priceCents)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-zinc-500 line-through">
                {formatEuro(product.compareAtPriceCents!)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={product.stock <= 0}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              product.stock <= 0
                ? 'cursor-not-allowed bg-zinc-800 text-zinc-500'
                : justAdded
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'border border-zinc-700 bg-zinc-950 text-zinc-100 hover:border-amber-400 hover:bg-amber-400 hover:text-zinc-950'
            }`}
          >
            {justAdded ? (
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
