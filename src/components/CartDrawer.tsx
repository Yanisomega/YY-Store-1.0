import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD_CENTS,
  STANDARD_SHIPPING_CENTS,
  formatEuro,
} from '../data/catalog';
import { CartItem, OrderRecord, PromoCode, ShippingDetails } from '../types/store';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  promoCodes: PromoCode[];
  stripeConfigured?: boolean;
  externalConfirmedOrder?: OrderRecord | null;
  onClearExternalConfirmation?: () => void;
  onClose: () => void;
  onUpdateQuantity: (productId: string, color: string, size: string, qty: number) => void;
  onRemoveItem: (productId: string, color: string, size: string) => void;
  onClearCart?: () => void;
  onSubmitOrder: (payload: {
    items: CartItem[];
    promoCode?: string;
    shipping: ShippingDetails;
  }) => Promise<{
    ok: boolean;
    error?: string;
    order?: OrderRecord;
    checkoutUrl?: string;
    loyaltyPoints?: number;
  }>;
  onOpenOrdersHistory: () => void;
}

type DrawerStep = 'cart' | 'checkout' | 'confirmation';
const SAVED_SHIPPING_KEY = 'yy-store-shipping-v1';

const EMPTY_SHIPPING: ShippingDetails = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  postalCode: '',
  city: '',
  country: 'France',
  paymentMethod: 'card',
};

function loadSavedShipping(): ShippingDetails {
  try {
    const raw = localStorage.getItem(SAVED_SHIPPING_KEY);
    if (!raw) return EMPTY_SHIPPING;
    return { ...EMPTY_SHIPPING, ...(JSON.parse(raw) as Partial<ShippingDetails>) };
  } catch {
    return EMPTY_SHIPPING;
  }
}

export function CartDrawer({
  open,
  items,
  promoCodes,
  stripeConfigured = false,
  externalConfirmedOrder = null,
  onClearExternalConfirmation,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onSubmitOrder,
  onOpenOrdersHistory,
}: CartDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('cart');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [earnedTotalPoints, setEarnedTotalPoints] = useState<number | null>(null);
  const [confirmClearCart, setConfirmClearCart] = useState(false);

  const [shipping, setShipping] = useState<ShippingDetails>(loadSavedShipping);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (externalConfirmedOrder) {
      setConfirmedOrder(externalConfirmedOrder);
      setStep('confirmation');
    }
  }, [externalConfirmedOrder]);

  useEffect(() => {
    if (open && items.length > 0 && step === 'confirmation' && !externalConfirmedOrder) {
      setStep('cart');
      setConfirmedOrder(null);
      setEarnedTotalPoints(null);
    }
  }, [open, items.length, step, externalConfirmedOrder]);

  if (!open) return null;

  const subtotalCents = items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);

  let discountCents = 0;
  if (appliedPromo) {
    if (appliedPromo.minSubtotalCents && subtotalCents < appliedPromo.minSubtotalCents) {
      discountCents = 0;
    } else if (appliedPromo.kind === 'percent') {
      discountCents = Math.round((subtotalCents * appliedPromo.value) / 100);
    } else {
      discountCents = Math.min(subtotalCents, appliedPromo.value);
    }
  }

  const afterDiscountCents = Math.max(0, subtotalCents - discountCents);
  const shippingCents =
    items.length === 0 || afterDiscountCents >= FREE_SHIPPING_THRESHOLD_CENTS
      ? 0
      : STANDARD_SHIPPING_CENTS;
  const totalCents = afterDiscountCents + shippingCents;
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - afterDiscountCents);
  const freeShippingProgress = Math.min(
    100,
    Math.round((afterDiscountCents / FREE_SHIPPING_THRESHOLD_CENTS) * 100)
  );
  const estimatedPoints = Math.max(10, Math.floor(totalCents / 100) * 10);
  const publicPromoPills = promoCodes.filter((p) => p.isActive && !p.code.startsWith('FID-'));

  function applyPromoCodeString(rawCode: string) {
    const cleaned = rawCode.trim().toUpperCase();
    setPromoInput(cleaned);
    if (!cleaned) {
      setAppliedPromo(null);
      setPromoFeedback(null);
      return;
    }
    const found = promoCodes.find((p) => p.isActive && p.code === cleaned);
    if (!found) {
      setAppliedPromo(null);
      setPromoFeedback('Code promo invalide ou inactif.');
      return;
    }
    if (found.minSubtotalCents && subtotalCents < found.minSubtotalCents) {
      setAppliedPromo(null);
      setPromoFeedback(
        `Ce code requiert un minimum de ${formatEuro(found.minSubtotalCents)} d’achat.`
      );
      return;
    }
    setAppliedPromo(found);
    setPromoFeedback(`Code ${found.code} appliqué (${found.label}).`);
  }

  function handleApplyPromo(e: React.FormEvent) {
    e.preventDefault();
    applyPromoCodeString(promoInput);
  }

  async function handleSubmitCheckout(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (
      !shipping.fullName.trim() ||
      !shipping.email.trim() ||
      !shipping.phone.trim() ||
      !shipping.address.trim() ||
      !shipping.postalCode.trim() ||
      !shipping.city.trim()
    ) {
      setFormError('Veuillez renseigner tous les champs de livraison requis.');
      return;
    }

    try {
      localStorage.setItem(SAVED_SHIPPING_KEY, JSON.stringify(shipping));
    } catch {
      // Ignore storage quota errors
    }

    setSubmitting(true);
    const result = await onSubmitOrder({
      items: [...items],
      promoCode: appliedPromo?.code,
      shipping: { ...shipping },
    });
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error || 'Impossible de finaliser la commande.');
      return;
    }

    if (result.checkoutUrl) {
      window.location.assign(result.checkoutUrl);
      return;
    }

    if (result.order) {
      setConfirmedOrder(result.order);
      setEarnedTotalPoints(typeof result.loyaltyPoints === 'number' ? result.loyaltyPoints : null);
      setAppliedPromo(null);
      setPromoInput('');
      setPromoFeedback(null);
      setStep('confirmation');
    }
  }

  const inputClass =
    'w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Panier et commande"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClearExternalConfirmation?.();
          onClose();
        }
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-zinc-950 text-zinc-100 shadow-2xl">
        {/* Drawer Header */}
        <div className="flex h-16 items-center justify-between border-b border-zinc-800 px-6">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('cart')}
                aria-label="Revenir au panier"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="font-display text-base font-bold text-white">
              {step === 'cart'
                ? 'Votre panier'
                : step === 'checkout'
                  ? 'Livraison & règlement'
                  : 'Commande confirmée'}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              onClearExternalConfirmation?.();
              onClose();
            }}
            aria-label="Fermer le panier"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step 3: Confirmation Receipt */}
        {step === 'confirmation' && confirmedOrder ? (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto p-6">
            <div>
              <div className="flex items-center gap-3 text-emerald-400">
                <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                    Reçu de commande
                  </p>
                  <p className="font-display text-lg font-bold text-white">
                    Commande #{confirmedOrder.id} confirmée
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-zinc-300">
                Préparation de l’expédition en cours sous 48 h ouvrées. Un récapitulatif détaillé a
                été enregistré pour{' '}
                <span className="font-medium text-white">{confirmedOrder.shipping.email}</span>.
              </p>

              <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-xs text-amber-200">
                <Award className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>
                  Points crédités sur votre compte fidélité YY
                  {earnedTotalPoints !== null ? ` (solde : ${earnedTotalPoints} pts)` : ''}.
                </span>
              </div>

              <div className="mt-5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-xs">
                <p className="font-semibold uppercase tracking-wider text-zinc-400">
                  Adresse de livraison
                </p>
                <p className="mt-2 font-medium text-white">{confirmedOrder.shipping.fullName}</p>
                <p className="text-zinc-300">{confirmedOrder.shipping.address}</p>
                <p className="text-zinc-300">
                  {confirmedOrder.shipping.postalCode} {confirmedOrder.shipping.city},{' '}
                  {confirmedOrder.shipping.country}
                </p>
                <p className="mt-2 text-zinc-400">
                  Mode de règlement :{' '}
                  <span className="text-zinc-200">
                    {confirmedOrder.paidWithStripe
                      ? 'Carte bancaire (Stripe vérifié)'
                      : confirmedOrder.shipping.paymentMethod === 'cod'
                        ? 'Paiement à la livraison (COD)'
                        : 'Carte bancaire sécurisée'}
                  </span>
                </p>
              </div>

              <div className="mt-6 space-y-3 border-t border-zinc-800 pt-4 text-sm">
                {confirmedOrder.items.map((item) => (
                  <div
                    key={`${item.productId}-${item.color}-${item.size}`}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-100">
                        {item.quantity} × {item.name}
                      </p>
                      <p className="text-xs text-zinc-400">
                        {item.color} · Taille {item.size}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums text-white">
                      {formatEuro(item.priceCents * item.quantity)}
                    </span>
                  </div>
                ))}

                <div className="border-t border-zinc-800 pt-3 font-mono text-sm tabular-nums">
                  <div className="flex justify-between font-bold text-white">
                    <span>Total réglé</span>
                    <span className="text-amber-400">{formatEuro(confirmedOrder.totalCents)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-2.5 pt-4">
              <button
                type="button"
                onClick={() => {
                  onClearExternalConfirmation?.();
                  onClose();
                  onOpenOrdersHistory();
                }}
                className="h-11 w-full rounded-lg bg-white text-sm font-bold text-zinc-950 transition-colors hover:bg-amber-400 cursor-pointer"
              >
                Voir mes commandes
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearExternalConfirmation?.();
                  onClose();
                }}
                className="h-11 w-full rounded-lg border border-zinc-700 text-sm font-semibold text-zinc-200 hover:border-zinc-500 hover:text-white cursor-pointer"
              >
                Continuer mes achats
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          /* Empty Cart State */
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400">
              <ShoppingBag className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-5 font-display text-lg font-bold text-white">
              Votre panier est vide
            </p>
            <p className="mt-2 max-w-xs text-sm text-zinc-400">
              Explorez nos pièces streetwear, sneakers et accessoires pour composer votre tenue.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 h-11 rounded-lg bg-amber-400 px-6 text-sm font-bold text-zinc-950 transition-colors hover:bg-amber-300 cursor-pointer"
            >
              Découvrir la boutique
            </button>
          </div>
        ) : step === 'cart' ? (
          /* Step 1: Cart Items */
          <>
            {/* Free shipping progress + quick clear */}
            <div className="border-b border-zinc-800 bg-zinc-900/40 px-6 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-zinc-300 tabular-nums">
                  {remainingForFreeShipping === 0
                    ? 'Livraison suivie offerte débloquée.'
                    : `Plus que ${formatEuro(remainingForFreeShipping)} pour la livraison offerte.`}
                </p>
                {onClearCart && items.length > 0 && (
                  confirmClearCart ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClearCart();
                        setConfirmClearCart(false);
                      }}
                      className="text-[11px] font-semibold text-red-400 hover:text-red-300 whitespace-nowrap cursor-pointer"
                    >
                      Confirmer ?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearCart(true)}
                      className="text-[11px] text-zinc-400 underline underline-offset-2 hover:text-white whitespace-nowrap cursor-pointer"
                    >
                      Vider
                    </button>
                  )
                )}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
            </div>

            <div className="flex-1 divide-y divide-zinc-800 overflow-y-auto px-6">
              {items.map((item) => {
                const key = `${item.productId}-${item.color}-${item.size}`;
                return (
                  <div key={key} className="flex gap-4 py-5">
                    <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
                      <ProductVisual
                        imageUrl={item.imageUrl}
                        blueprint={item.blueprint}
                        alt={item.name}
                        colorName={item.color}
                      />
                    </div>

                    <div className="flex flex-1 flex-col justify-between min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">{item.name}</p>
                          <p className="mt-0.5 text-xs text-zinc-400">
                            {item.color} · Taille {item.size}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-white shrink-0">
                          {formatEuro(item.priceCents * item.quantity)}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex h-9 items-center rounded-lg border border-zinc-800 bg-zinc-900">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(
                                item.productId,
                                item.color,
                                item.size,
                                item.quantity - 1
                              )
                            }
                            aria-label="Réduire la quantité"
                            className="flex h-full w-9 items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-bold tabular-nums text-white">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(
                                item.productId,
                                item.color,
                                item.size,
                                item.quantity + 1
                              )
                            }
                            aria-label="Augmenter la quantité"
                            className="flex h-full w-9 items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId, item.color, item.size)}
                          aria-label={`Retirer ${item.name}`}
                          className="inline-flex h-9 items-center gap-1 px-2 text-xs text-zinc-400 transition-colors hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Retirer</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Promo & Totals */}
            <div className="border-t border-zinc-800 bg-zinc-900/40 p-6">
              <form onSubmit={handleApplyPromo} className="flex gap-2">
                <div className="relative flex-1">
                  <Tag
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Code promo ou fidélité (ex. BIENVENUE10)"
                    className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 pl-9 pr-3 font-mono text-xs uppercase text-white placeholder:normal-case placeholder:font-sans placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 rounded-lg border border-zinc-700 bg-zinc-950 px-4 text-xs font-semibold text-zinc-100 transition-colors hover:border-zinc-500 hover:text-white cursor-pointer"
                >
                  Appliquer
                </button>
              </form>

              {publicPromoPills.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-zinc-500">Codes actifs :</span>
                  {publicPromoPills.map((promo) => {
                    const isApplied = appliedPromo?.code === promo.code;
                    return (
                      <button
                        key={promo.id}
                        type="button"
                        onClick={() => applyPromoCodeString(promo.code)}
                        title={promo.label}
                        className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                          isApplied
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                            : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-amber-400 hover:text-amber-400'
                        }`}
                      >
                        {promo.code}
                      </button>
                    );
                  })}
                </div>
              )}

              {promoFeedback && (
                <p
                  className={`mt-2 text-xs ${
                    appliedPromo ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {promoFeedback}
                </p>
              )}

              <dl className="mt-4 space-y-2 text-sm tabular-nums">
                <div className="flex justify-between text-zinc-300">
                  <dt>Sous-total</dt>
                  <dd className="font-mono">{formatEuro(subtotalCents)}</dd>
                </div>
                {discountCents > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <dt>Remise ({appliedPromo?.code})</dt>
                    <dd className="font-mono">-{formatEuro(discountCents)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-zinc-300">
                  <dt>Livraison</dt>
                  <dd className="font-mono">
                    {shippingCents === 0 ? 'Offerte' : formatEuro(shippingCents)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-zinc-800 pt-3 text-base font-bold text-white">
                  <dt>Total</dt>
                  <dd className="font-mono text-amber-400">{formatEuro(totalCents)}</dd>
                </div>
              </dl>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                {totalCents >= 8000 ? (
                  <span className="inline-flex items-center gap-1">
                    <CreditCard className="h-3 w-3 text-amber-400" aria-hidden="true" />
                    3× {formatEuro(Math.round(totalCents / 3))} sans frais
                  </span>
                ) : (
                  <span>Paiement sécurisé</span>
                )}
                <span className="font-mono text-amber-400">+{estimatedPoints} pts fidélité</span>
              </div>

              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="mt-4 h-12 w-full rounded-lg bg-amber-400 text-sm font-bold text-zinc-950 transition-colors hover:bg-amber-300 cursor-pointer"
              >
                Passer la commande
              </button>
            </div>
          </>
        ) : (
          /* Step 2: Checkout Form */
          <form onSubmit={handleSubmitCheckout} className="flex flex-1 flex-col justify-between overflow-y-auto p-6">
            <div className="space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                  {formError}
                </div>
              )}

              {(shipping.fullName || shipping.address) && (
                <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                  <span>Coordonnées pré-remplies automatiquement</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShipping(EMPTY_SHIPPING);
                      try {
                        localStorage.removeItem(SAVED_SHIPPING_KEY);
                      } catch {
                        // Ignore
                      }
                    }}
                    className="text-zinc-400 underline underline-offset-2 hover:text-white cursor-pointer"
                  >
                    Effacer
                  </button>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="chk-name">
                  Nom complet *
                </label>
                <input
                  id="chk-name"
                  type="text"
                  required
                  value={shipping.fullName}
                  onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                  placeholder="Camille Laurent"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="chk-email">
                    Email *
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    required
                    value={shipping.email}
                    onChange={(e) => setShipping({ ...shipping, email: e.target.value })}
                    placeholder="camille@exemple.fr"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="chk-phone">
                    Téléphone *
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    required
                    value={shipping.phone}
                    onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                    placeholder="06 12 34 56 78"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="chk-addr">
                  Adresse de livraison *
                </label>
                <input
                  id="chk-addr"
                  type="text"
                  required
                  value={shipping.address}
                  onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                  placeholder="24 rue de Turenne"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="chk-zip">
                    Code postal *
                  </label>
                  <input
                    id="chk-zip"
                    type="text"
                    required
                    value={shipping.postalCode}
                    onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                    placeholder="75003"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300" htmlFor="chk-city">
                    Ville *
                  </label>
                  <input
                    id="chk-city"
                    type="text"
                    required
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                    placeholder="Paris"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="border-t border-zinc-800 pt-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Mode de règlement
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <label
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-4 py-3 text-sm transition-colors ${
                      shipping.paymentMethod === 'card'
                        ? 'border-amber-400 bg-zinc-900 text-white'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-300'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={shipping.paymentMethod === 'card'}
                        onChange={() => setShipping({ ...shipping, paymentMethod: 'card' })}
                        className="accent-amber-400"
                      />
                      <span>
                        {stripeConfigured ? 'Carte bancaire (Stripe)' : 'Carte bancaire sécurisée'}
                      </span>
                    </span>
                    <span className="font-mono text-xs text-zinc-400">
                      {totalCents >= 8000
                        ? `3× ${formatEuro(Math.round(totalCents / 3))}`
                        : 'Instantané'}
                    </span>
                  </label>

                  <label
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-4 py-3 text-sm transition-colors ${
                      shipping.paymentMethod === 'cod'
                        ? 'border-amber-400 bg-zinc-900 text-white'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-300'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={shipping.paymentMethod === 'cod'}
                        onChange={() => setShipping({ ...shipping, paymentMethod: 'cod' })}
                        className="accent-amber-400"
                      />
                      <span>Paiement à la livraison (COD)</span>
                    </span>
                    <span className="font-mono text-xs text-amber-400">
                      {formatEuro(totalCents)}
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-zinc-800 pt-4">
              <div className="flex justify-between text-sm font-bold text-white tabular-nums">
                <span>Total à régler</span>
                <span className="font-mono text-amber-400">{formatEuro(totalCents)}</span>
              </div>
              <p className="mt-1 text-xs text-zinc-400">
                {shippingCents === 0
                  ? 'Livraison suivie incluse gratuitement.'
                  : `Inclut ${formatEuro(shippingCents)} de livraison suivie.`}
                {` · +${estimatedPoints} pts fidélité YY`}
              </p>

              <button
                type="submit"
                disabled={submitting}
                className="mt-4 h-12 w-full rounded-lg bg-amber-400 text-sm font-bold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? 'Traitement en cours...'
                  : shipping.paymentMethod === 'card' && stripeConfigured
                    ? 'Payer par carte via Stripe'
                    : 'Confirmer la commande'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
