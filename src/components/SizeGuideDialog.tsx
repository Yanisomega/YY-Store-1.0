import { useEffect, useState } from 'react';
import { RotateCcw, Ruler, X } from 'lucide-react';
import { CategorySlug } from '../types/store';

interface SizeGuideDialogProps {
  open: boolean;
  initialCategory?: Exclude<CategorySlug, 'all'>;
  onClose: () => void;
}

type GuideTab = 'tops' | 'sneakers' | 'accessories';

function categoryToTab(cat?: Exclude<CategorySlug, 'all'>): GuideTab {
  if (cat === 'sneakers') return 'sneakers';
  if (cat === 'accessoires') return 'accessories';
  return 'tops';
}

export function SizeGuideDialog({ open, initialCategory, onClose }: SizeGuideDialogProps) {
  const [activeTab, setActiveTab] = useState<GuideTab>(() => categoryToTab(initialCategory));

  useEffect(() => {
    if (open) {
      setActiveTab(categoryToTab(initialCategory));
    }
  }, [open, initialCategory]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Guide des tailles"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Ruler className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-white">Guide des tailles</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le guide des tailles"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-zinc-800 px-6 py-3">
          <div className="inline-flex flex-wrap gap-1 rounded-lg border border-zinc-800 bg-zinc-900/70 p-1">
            {(
              [
                { id: 'tops', label: 'Vêtements & Streetwear' },
                { id: 'sneakers', label: 'Sneakers' },
                { id: 'accessories', label: 'Accessoires' },
              ] as { id: GuideTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-9 rounded-md px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'tops' && (
            <>
              <p className="text-sm text-zinc-300">
                Mesures exprimées en centimètres (cm) sur le vêtement posé à plat. Nos coupes
                streetwear et oversize sont pensées pour offrir du volume aux épaules tout en
                gardant une longueur équilibrée.
              </p>

              <div className="overflow-x-auto rounded-lg border border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 bg-zinc-900/80 uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">Taille</th>
                      <th className="px-4 py-3 font-medium">Tour de poitrine</th>
                      <th className="px-4 py-3 font-medium">Largeur épaules</th>
                      <th className="px-4 py-3 font-medium">Longueur dos</th>
                      <th className="px-4 py-3 font-medium">Stature conseillée</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80 font-mono tabular-nums text-zinc-200">
                    {[
                      { size: 'XS', chest: '92–96 cm', shoulder: '48 cm', length: '66 cm', height: '160–170 cm' },
                      { size: 'S', chest: '96–102 cm', shoulder: '51 cm', length: '69 cm', height: '168–176 cm' },
                      { size: 'M', chest: '102–108 cm', shoulder: '54 cm', length: '72 cm', height: '174–182 cm' },
                      { size: 'L', chest: '108–114 cm', shoulder: '57 cm', length: '74 cm', height: '180–188 cm' },
                      { size: 'XL', chest: '114–122 cm', shoulder: '60 cm', length: '77 cm', height: '186–196 cm' },
                    ].map((row) => (
                      <tr key={row.size} className="hover:bg-zinc-900/40">
                        <td className="px-4 py-3 font-bold text-amber-400">{row.size}</td>
                        <td className="px-4 py-3">{row.chest}</td>
                        <td className="px-4 py-3">{row.shoulder}</td>
                        <td className="px-4 py-3">{row.length}</td>
                        <td className="px-4 py-3 font-sans text-zinc-400">{row.height}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 text-xs text-zinc-300 space-y-1.5">
                <p className="font-semibold text-white">Conseil pantalon cargo</p>
                <p>
                  S = 38/40 FR (taille 76–80 cm) · M = 40/42 FR (81–85 cm) · L = 42/44 FR (86–91 cm)
                  · XL = 44/46 FR (92–97 cm).
                </p>
              </div>
            </>
          )}

          {activeTab === 'sneakers' && (
            <>
              <p className="text-sm text-zinc-300">
                Mesurez votre pied du talon jusqu’à l’orteil le plus long en fin de journée, puis
                ajoutez 0,5 cm d’aisance pour choisir votre pointure idéale.
              </p>

              <div className="overflow-x-auto rounded-lg border border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 bg-zinc-900/80 uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">EU</th>
                      <th className="px-4 py-3 font-medium">US</th>
                      <th className="px-4 py-3 font-medium">UK</th>
                      <th className="px-4 py-3 font-medium">Longueur pied</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80 font-mono tabular-nums text-zinc-200">
                    {[
                      { eu: '39', us: '6.5', uk: '5.5', cm: '24,5 cm' },
                      { eu: '40', us: '7', uk: '6', cm: '25,2 cm' },
                      { eu: '41', us: '8', uk: '7', cm: '26,0 cm' },
                      { eu: '42', us: '8.5', uk: '7.5', cm: '26,7 cm' },
                      { eu: '43', us: '9.5', uk: '8.5', cm: '27,5 cm' },
                      { eu: '44', us: '10', uk: '9', cm: '28,2 cm' },
                      { eu: '45', us: '11', uk: '10', cm: '29,0 cm' },
                    ].map((row) => (
                      <tr key={row.eu} className="hover:bg-zinc-900/40">
                        <td className="px-4 py-3 font-bold text-amber-400">{row.eu}</td>
                        <td className="px-4 py-3">{row.us}</td>
                        <td className="px-4 py-3">{row.uk}</td>
                        <td className="px-4 py-3">{row.cm}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {activeTab === 'accessories' && (
            <div className="space-y-4 text-sm text-zinc-300">
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
                <p className="font-semibold text-white">Sacoches &amp; maroquinerie technique</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Sangles réglables de 75 cm à 140 cm pour un port épaule ou bandoulière sur manteau
                  épais. Formats pensés pour téléphone, portefeuille et essentiels quotidiens.
                </p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
                <p className="font-semibold text-white">Casquettes &amp; bonnets</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Casquettes 6 panneaux réglables du 55 au 61 cm par boucle arrière. Bonnets en
                  maille extensible taille unique.
                </p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-4 text-xs text-zinc-300">
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <p>
              Un doute entre deux tailles ? L’échange est gratuit pendant 30 jours avec étiquette
              retour prépayée.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
