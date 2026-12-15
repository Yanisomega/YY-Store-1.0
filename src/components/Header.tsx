import { useState } from 'react';
import { Heart, Menu, Search, Shield, ShoppingBag, User, X } from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { CategorySlug, CollectionFilter } from '../types/store';

interface HeaderProps {
  brandName: string;
  activeCategory: CategorySlug;
  activeCollection?: CollectionFilter;
  onSelectCategory: (slug: CategorySlug) => void;
  onSelectCollection?: (filter: CollectionFilter) => void;
  cartCount: number;
  wishlistCount?: number;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onOpenFavorites?: () => void;
  onOpenAccount?: () => void;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
  onNavigateHome: () => void;
}

export function Header({
  brandName,
  activeCategory,
  activeCollection = 'all',
  onSelectCategory,
  onSelectCollection,
  cartCount,
  wishlistCount = 0,
  searchQuery = '',
  onSearchChange,
  onOpenFavorites,
  onOpenAccount,
  onOpenCart,
  onOpenAdmin,
  onNavigateHome,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  function scrollToCollection() {
    window.setTimeout(() => {
      document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  }

  function handleCategoryNav(slug: CategorySlug) {
    onSelectCategory(slug);
    setMobileMenuOpen(false);
    scrollToCollection();
  }

  function handleCollectionNav(filter: CollectionFilter) {
    onSelectCategory('all');
    onSelectCollection?.(filter);
    setMobileMenuOpen(false);
    scrollToCollection();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
          aria-label={brandName}
          className="inline-flex items-center shrink-0"
        >
          <img
            src="/assets/aistudio/Capture_d__cran_2026-12-15_012205_e25a8520.png"
            alt={brandName}
            className="h-8 w-auto object-contain mix-blend-screen select-none sm:h-9"
          />
        </a>

        {/* Center: Courir-style Uppercase Retail Navigation */}
        <nav className="hidden lg:flex items-center gap-5 xl:gap-7" aria-label="Navigation principale">
          <button
            type="button"
            onClick={() => handleCollectionNav('new')}
            className={`relative py-1 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCategory === 'all' && activeCollection === 'new'
                ? 'text-white'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            Nouveautés
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 -bottom-1 h-0.5 bg-amber-400 transition-opacity ${
                activeCategory === 'all' && activeCollection === 'new' ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </button>

          {CATEGORIES.filter((c) => c.slug !== 'all').map((cat) => {
            const isActive = activeCategory === cat.slug && activeCollection === 'all';
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => handleCategoryNav(cat.slug)}
                className={`relative py-1 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-white' : 'text-zinc-300 hover:text-white'
                }`}
              >
                {cat.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-1 h-0.5 bg-amber-400 transition-opacity ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => handleCollectionNav('promo')}
            className={`relative py-1 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCategory === 'all' && activeCollection === 'promo'
                ? 'text-amber-300'
                : 'text-amber-400 hover:text-amber-300'
            }`}
          >
            Bons plans
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 -bottom-1 h-0.5 bg-amber-400 transition-opacity ${
                activeCategory === 'all' && activeCollection === 'promo' ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </button>
        </nav>

        {/* Right: Quick Search, Wishlist, Admin, Cart */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onSearchChange && (
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Rechercher un article"
              aria-expanded={searchOpen}
              className={`inline-flex h-10 w-10 items-center justify-center border transition-colors cursor-pointer ${
                searchOpen
                  ? 'border-amber-400 bg-zinc-900 text-amber-400'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-200 hover:border-zinc-600 hover:text-white'
              }`}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          {onOpenFavorites && (
            <button
              type="button"
              onClick={onOpenFavorites}
              aria-label={`Favoris (${wishlistCount})`}
              className="relative inline-flex h-10 w-10 items-center justify-center border border-zinc-800 bg-zinc-950 text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white cursor-pointer"
            >
              <Heart
                className={`h-4 w-4 ${wishlistCount > 0 ? 'fill-amber-400 text-amber-400' : ''}`}
                aria-hidden="true"
              />
              {wishlistCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center bg-amber-400 px-1 font-mono text-[10px] font-bold tabular-nums text-zinc-950">
                  {wishlistCount}
                </span>
              )}
            </button>
          )}

          {onOpenAccount && (
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label="Mon compte et fidélité"
              title="Compte & Fidélité"
              className="inline-flex h-10 w-10 items-center justify-center border border-zinc-800 bg-zinc-950 text-zinc-200 transition-colors hover:border-amber-400 hover:text-amber-400 cursor-pointer"
            >
              <User className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAdmin}
            aria-label="Ouvrir l’espace administrateur"
            className="hidden sm:inline-flex h-10 items-center gap-1.5 border border-zinc-800 bg-zinc-950 px-3 text-xs font-bold uppercase tracking-wider text-zinc-300 transition-colors hover:border-amber-400 hover:text-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Admin</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex h-10 items-center gap-2 bg-white px-3.5 sm:px-4 text-xs font-bold uppercase tracking-wider text-zinc-950 transition-colors duration-150 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span className="hidden xs:inline sm:inline">Panier</span>
            <span className="font-mono tabular-nums">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center border border-zinc-800 text-zinc-300 hover:bg-zinc-900 hover:text-white lg:hidden cursor-pointer"
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Expandable Courir-style Full-Width Search Bar */}
      {searchOpen && onSearchChange && (
        <div className="border-t border-zinc-800 bg-zinc-900/95 px-4 py-3 sm:px-6 lg:px-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              scrollToCollection();
            }}
            className="mx-auto flex max-w-[1400px] items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Rechercher une paire, un hoodie, une sacoche..."
                aria-label="Rechercher dans la boutique"
                className="h-11 w-full border border-zinc-700 bg-zinc-950 pl-10 pr-10 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-11 bg-amber-400 px-5 text-xs font-bold uppercase tracking-wider text-zinc-950 hover:bg-amber-300 whitespace-nowrap cursor-pointer"
            >
              Rechercher
            </button>
          </form>
        </div>
      )}

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <nav
          className="border-t border-zinc-800 bg-zinc-950 px-4 py-3 lg:hidden"
          aria-label="Navigation mobile"
        >
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => handleCollectionNav('new')}
              className="flex min-h-11 items-center justify-between px-3 text-left text-xs font-bold uppercase tracking-wider text-zinc-200 hover:bg-zinc-900 cursor-pointer"
            >
              <span>Nouveautés</span>
            </button>
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.slug && activeCollection === 'all';
              return (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => handleCategoryNav(cat.slug)}
                  className={`flex min-h-11 items-center justify-between px-3 text-left text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-zinc-900 text-amber-400'
                      : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                  }`}
                >
                  <span>{cat.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleCollectionNav('promo')}
              className="flex min-h-11 items-center justify-between px-3 text-left text-xs font-bold uppercase tracking-wider text-amber-400 hover:bg-zinc-900 cursor-pointer"
            >
              <span>Bons plans</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              className="mt-1 flex min-h-11 items-center justify-between border-t border-zinc-800 px-3 pt-2 text-left text-xs font-bold uppercase tracking-wider text-zinc-300 hover:bg-zinc-900 cursor-pointer"
            >
              <span>Espace Admin</span>
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
