import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { CategorySlug } from '../types/store';

interface HeaderProps {
  brandName: string;
  activeCategory: CategorySlug;
  onSelectCategory: (slug: CategorySlug) => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
  onNavigateHome: () => void;
}

export function Header({
  brandName,
  activeCategory,
  onSelectCategory,
  cartCount,
  onOpenCart,
  onOpenAdmin,
  onNavigateHome,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navCategories = CATEGORIES.filter((c) => c.slug !== 'vetements');

  function handleNavClick(slug: CategorySlug) {
    onSelectCategory(slug);
    setMobileMenuOpen(false);
    const catalogEl = document.getElementById('collection');
    if (catalogEl) {
      catalogEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Logo */}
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

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Navigation principale">
          {navCategories.map((cat) => {
            const isActive = activeCategory === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => handleNavClick(cat.slug)}
                className={`relative py-1 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {cat.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-0.5 h-0.5 bg-amber-400 transition-opacity duration-150 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="relative py-1 text-sm font-medium text-amber-400 transition-colors duration-150 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Espace Admin
          </button>
        </nav>

        {/* Zone 3: 1 primary action (plus mobile menu button on <lg) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors duration-150 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Panier</span>
            <span className="font-mono tabular-nums text-zinc-700">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 text-zinc-300 hover:bg-zinc-900 hover:text-white lg:hidden cursor-pointer"
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          className="border-t border-zinc-800 bg-zinc-950 px-4 py-3 lg:hidden"
          aria-label="Navigation mobile"
        >
          <div className="flex flex-col gap-1">
            {CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => handleNavClick(cat.slug)}
                  className={`flex min-h-11 items-center justify-between rounded-lg px-3 text-left text-sm font-medium transition-colors cursor-pointer ${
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
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              className="flex min-h-11 items-center justify-between rounded-lg px-3 text-left text-sm font-semibold text-amber-400 hover:bg-zinc-900 cursor-pointer"
            >
              <span>Espace Admin</span>
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
