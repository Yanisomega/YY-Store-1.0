import { useEffect, useState } from 'react';
import { Award, Check, Copy, Gift, Package, RotateCcw, Search, X } from 'lucide-react';
import { formatEuro } from '../data/catalog';
import type { LoyaltyProfile, OrderRecord, PromoCode } from '../types/store';

interface AccountLoyaltyDialogProps {
  open: boolean;
  onClose: () => void;
  onApplyPromoToCart?: (promo: PromoCode) => void;
  onReorder?: (order: OrderRecord) => void;
}

const SAVED_SHIPPING_KEY = 'yy-store-shipping-v1';

function getSavedEmail(): string {
  try {
    const raw = localStorage.getItem(SAVED_SHIPPING_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { email?: string };
    return parsed.email?.trim() || '';
  } catch {
    return '';
  }
}

export function AccountLoyaltyDialog({
  open,
  onClose,
  onApplyPromoToCart,
  onReorder,
}: AccountLoyaltyDialogProps) {
  const [emailInput, setEmailInput] = useState(getSavedEmail);
  const [profile, setProfile] = useState<LoyaltyProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestPromo, setLatestPromo] = useState<PromoCode | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const saved = getSavedEmail();
    if (saved && !emailInput) {
      setEmailInput(saved);
    }
    if (saved) {
      void fetchProfile(saved);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function fetchProfile(targetEmail: string) {
    const cleaned = targetEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Veuillez saisir une adresse email valide.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/loyalty?email=${encodeURIComponent(cleaned)}`);
      const data = (await res.json()) as LoyaltyProfile & { error?: string };
      if (!res.ok) {
        setError(data.error || 'Impossible de charger ce compte.');
      } else {
        setProfile(data);
      }
    } catch {
      setError('Erreur de connexion au serveur.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRedeemPoints() {
    if (!profile || profile.points < 500 || redeeming) return;
    setRedeeming(true);
    setError(null);
    try {
      const res = await fetch('/api/loyalty/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: profile.email }),
      });
      const data = (await res.json()) as {
        promo?: PromoCode;
        points?: number;
        generatedCodes?: string[];
        error?: string;
      };
      if (!res.ok || !data.promo) {
        setError(data.error || 'Conversion impossible.');
      } else {
        setLatestPromo(data.promo);
        setProfile({
          ...profile,
          points: data.points ?? profile.points - 500,
          generatedCodes: data.generatedCodes ?? [data.promo.code, ...profile.generatedCodes],
        });
        onApplyPromoToCart?.(data.promo);
      }
    } catch {
      setError('Erreur réseau lors de la conversion.');
    } finally {
      setRedeeming(false);
    }
  }

  function handleCopyCode(code: string) {
    navigator.clipboard?.writeText(code).then(() => {
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    });
  }

  if (!open) return null;

  const progressPct = profile ? Math.min(100, Math.round(((profile.points % 500) / 500) * 100)) : 0;
  const canRedeem = Boolean(profile && profile.points >= 500);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Mon compte & Programme Fidélité YY"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col border border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-white">
              Compte &amp; Fidélité YY
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-10 w-10 items-center justify-center text-zinc-400 hover:bg-zinc-900 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchProfile(emailInput);
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Entrez votre email client (ex. camille@exemple.fr)"
                aria-label="Votre adresse email client"
                className="h-11 w-full border border-zinc-700 bg-zinc-900 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="h-11 bg-amber-400 px-5 text-xs font-extrabold uppercase tracking-wider text-zinc-950 hover:bg-amber-300 disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {loading ? 'Chargement...' : 'Accéder à mon espace'}
            </button>
          </form>

          {error && (
            <p className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
              {error}
            </p>
          )}

          {!profile ? (
            <div className="border border-zinc-800 bg-zinc-900/40 p-6 text-sm text-zinc-300 space-y-2">
              <p className="font-bold uppercase tracking-wider text-white">
                Comment fonctionne le Club YY ?
              </p>
              <p className="text-xs leading-relaxed text-zinc-400">
                Chaque euro dépensé vous rapporte <span className="font-semibold text-amber-400">10 points fidélité</span>. Dès{' '}
                <span className="font-semibold text-white">500 points</span>, transformez votre solde en bon d’achat immédiat de{' '}
                <span className="font-semibold text-white">5,00 €</span> et retrouvez toutes vos commandes synchronisées.
              </p>
            </div>
          ) : (
            <>
              {/* Points Summary Card */}
              <div className="border border-zinc-800 bg-zinc-900/50 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Solde fidélité · {profile.email}
                    </p>
                    <p className="mt-1 font-mono text-3xl font-extrabold tabular-nums text-amber-400">
                      {profile.points} pts
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!canRedeem || redeeming}
                    onClick={handleRedeemPoints}
                    className={`inline-flex h-11 items-center gap-2 px-4 text-xs font-extrabold uppercase tracking-wider transition-colors whitespace-nowrap ${
                      canRedeem
                        ? 'bg-white text-zinc-950 hover:bg-amber-400 cursor-pointer'
                        : 'border border-zinc-700 bg-zinc-950 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    <Gift className="h-4 w-4" aria-hidden="true" />
                    <span>{redeeming ? 'Création...' : 'Convertir 500 pts (-5 €)'}</span>
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-zinc-400 tabular-nums">
                    <span>Palier suivant : 500 pts</span>
                    <span>
                      {canRedeem
                        ? 'Récompense disponible'
                        : `Plus que ${500 - (profile.points % 500)} pts`}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden bg-zinc-800">
                    <div
                      className="h-full bg-amber-400 transition-all duration-300"
                      style={{ width: `${canRedeem ? 100 : progressPct}%` }}
                    />
                  </div>
                </div>

                {latestPromo && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                    <span>
                      Bon généré et activé :{' '}
                      <strong className="font-mono text-white">{latestPromo.code}</strong> (-5,00 € dès 20 €)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(latestPromo.code)}
                      className="inline-flex items-center gap-1 font-semibold text-white underline cursor-pointer"
                    >
                      {copiedCode === latestPromo.code ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copié</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copier</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {profile.generatedCodes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-3 text-xs">
                    <span className="text-zinc-400">Vos codes fidélité :</span>
                    {profile.generatedCodes.map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleCopyCode(code)}
                        className="border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-400 hover:border-amber-400 cursor-pointer"
                      >
                        {copiedCode === code ? 'Copié !' : code}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Synchronized Orders for this Email */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Commandes associées ({profile.orders.length})
                </h3>
                {profile.orders.length === 0 ? (
                  <div className="border border-zinc-800 bg-zinc-900/30 p-6 text-center text-xs text-zinc-400">
                    <Package className="mx-auto mb-2 h-6 w-6 text-zinc-500" aria-hidden="true" />
                    Aucune commande trouvée pour cet email pour le moment.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {profile.orders.map((order) => (
                      <div
                        key={order.id}
                        className="border border-zinc-800 bg-zinc-900/40 p-4 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-white">
                            #{order.id} · {order.status}
                          </span>
                          <span className="font-mono font-bold text-amber-400 tabular-nums">
                            {formatEuro(order.totalCents)}
                          </span>
                        </div>
                        <p className="mt-1 text-zinc-400">
                          {order.items.map((i) => `${i.quantity}× ${i.name} (${i.size})`).join(', ')}
                        </p>
                        {onReorder && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onReorder(order);
                            }}
                            className="mt-3 inline-flex h-8 items-center gap-1.5 border border-zinc-700 bg-zinc-950 px-3 text-[11px] font-bold uppercase tracking-wider text-zinc-200 hover:border-amber-400 hover:text-amber-400 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>Recommander</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
