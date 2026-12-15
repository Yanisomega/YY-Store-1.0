import { useEffect, useState } from 'react';
import { Check, Copy, Package, RotateCcw, Search, X } from 'lucide-react';
import { formatEuro } from '../data/catalog';
import { InfoTopic, OrderRecord } from '../types/store';

interface InfoDialogProps {
  topic: InfoTopic | null;
  brandName: string;
  contactEmail: string;
  onClose: () => void;
}

function getInfoContent(
  brandName: string,
  contactEmail: string
): Record<InfoTopic, { title: string; sections: { heading: string; body: string }[] }> {
  return {
    'livraison-retours': {
      title: 'Livraison & retours',
      sections: [
        {
          heading: 'Délais et frais d’expédition',
          body: 'Chaque commande est expédiée sous 48 h ouvrées avec numéro de suivi. La livraison est offerte dès 80,00 € d’achat (5,90 € en dessous), pour un acheminement de 5 à 8 jours ouvrés.',
        },
        {
          heading: 'Retours gratuits sous 30 jours',
          body: 'Vous disposez de 30 jours après réception pour retourner un article non porté avec ses étiquettes d’origine. L’étiquette prépayée est envoyée par email sous 24 h ouvrées.',
        },
      ],
    },
    faq: {
      title: 'Questions fréquentes',
      sections: [
        {
          heading: `Comment fonctionne la sélection directe ${brandName} ?`,
          body: 'Nous travaillons en circuit court avec des ateliers et partenaires contrôlés afin d’éviter le surstockage et proposer des matières lourdes au juste prix.',
        },
        {
          heading: 'Comment utiliser un code promotionnel ?',
          body: 'Saisissez votre code (par exemple BIENVENUE10) directement dans le panier avant de passer à la validation de commande.',
        },
        {
          heading: 'Le paiement à la livraison est-il disponible ?',
          body: 'Oui, vous pouvez sélectionner le règlement par carte ou le paiement à la livraison (COD) lors de l’étape de validation.',
        },
      ],
    },
    contact: {
      title: `Service client ${brandName}`,
      sections: [
        {
          heading: 'Nous écrire',
          body: `Notre équipe répond à toutes vos demandes (tailles, suivi de colis, retours) du lundi au vendredi de 9 h à 18 h à l’adresse ${contactEmail}.`,
        },
        {
          heading: 'Délai de réponse',
          body: 'Le délai moyen de réponse est inférieur à 24 h ouvrées. Pensez à indiquer votre référence de commande au format YY-XXXX.',
        },
      ],
    },
    'mentions-legales': {
      title: 'Mentions légales',
      sections: [
        {
          heading: 'Éditeur de la boutique',
          body: `${brandName} — Boutique en ligne de streetwear, sneakers, vêtements et accessoires. Contact : ${contactEmail}.`,
        },
        {
          heading: 'Propriété intellectuelle',
          body: `L’ensemble des visuels, fiches techniques, textes et éléments graphiques présents sur ${brandName} sont protégés.`,
        },
      ],
    },
    cgv: {
      title: 'Conditions générales de vente',
      sections: [
        {
          heading: 'Prix et commandes',
          body: 'Les prix affichés sont indiqués en euros toutes taxes comprises (TTC). Les frais de livraison sont détaillés avant toute confirmation définitive.',
        },
        {
          heading: 'Droit de rétractation',
          body: 'Conformément à la réglementation, vous bénéficiez d’un délai étendu de 30 jours pour demander un échange ou un remboursement intégral.',
        },
      ],
    },
    confidentialite: {
      title: 'Politique de confidentialité',
      sections: [
        {
          heading: 'Protection des données',
          body: 'Vos informations de livraison et votre historique de commandes restent strictement dédiés au traitement de vos achats et ne sont jamais cédés à des tiers.',
        },
      ],
    },
  };
}

export function InfoDialog({ topic, brandName, contactEmail, onClose }: InfoDialogProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    setCopiedEmail(false);
    if (!topic) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [topic, onClose]);

  if (!topic) return null;
  const content = getInfoContent(brandName, contactEmail)[topic];

  function handleCopyEmail() {
    navigator.clipboard?.writeText(contactEmail).then(() => {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={content.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-950 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <h2 className="font-display text-xl font-bold text-white">{content.title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {content.sections.map((section) => (
            <div key={section.heading}>
              <h3 className="text-sm font-semibold text-white">{section.heading}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">{section.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          {topic === 'contact' ? (
            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 text-xs font-semibold text-zinc-200 transition-colors hover:border-amber-400 hover:text-amber-400 cursor-pointer"
            >
              {copiedEmail ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Adresse copiée</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copier {contactEmail}</span>
                </>
              )}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg bg-zinc-100 px-5 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

interface OrdersDialogProps {
  open: boolean;
  orders: OrderRecord[];
  onClose: () => void;
  onReorder?: (order: OrderRecord) => void;
}

const ORDER_STEPS: OrderRecord['status'][] = ['Confirmée', 'En préparation', 'Expédiée'];

export function OrdersDialog({ open, orders, onClose, onReorder }: OrdersDialogProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const trimmed = query.trim().toLowerCase();
  const visibleOrders = trimmed
    ? orders.filter(
        (o) =>
          o.id.toLowerCase().includes(trimmed) ||
          o.shipping.email.toLowerCase().includes(trimmed) ||
          o.items.some((item) => item.name.toLowerCase().includes(trimmed))
      )
    : orders;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Mes commandes"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <h2 className="font-display text-xl font-bold text-white">Suivi de mes commandes</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {orders.length > 1 && (
          <div className="border-b border-zinc-800 px-6 py-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher par n° de commande (YY-...) ou article..."
                aria-label="Rechercher une commande"
                className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-900 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {visibleOrders.length === 0 ? (
            <div className="py-10 text-center">
              <Package className="mx-auto h-8 w-8 text-zinc-500" aria-hidden="true" />
              <p className="mt-4 text-base font-semibold text-white">
                {orders.length === 0
                  ? 'Aucune commande enregistrée'
                  : 'Aucune commande correspondante'}
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                {orders.length === 0
                  ? 'Vos commandes passées sur cette boutique apparaîtront ici avec leur statut de suivi.'
                  : 'Essayez avec un autre numéro de référence ou nom d’article.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleOrders.map((order) => {
                const currentStepIdx = Math.max(0, ORDER_STEPS.indexOf(order.status));
                return (
                  <div
                    key={order.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                      <div>
                        <span className="font-mono text-sm font-bold text-white">
                          #{order.id}
                        </span>
                        <span className="mx-2 text-zinc-600">·</span>
                        <span className="text-xs text-zinc-400">
                          {new Date(order.createdAt).toLocaleDateString('fr-FR', {
                            day: '2-digit',
                            month: 'long',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          order.status === 'Expédiée'
                            ? 'text-emerald-400'
                            : order.status === 'En préparation'
                              ? 'text-amber-400'
                              : 'text-sky-400'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>

                    {/* 3-step visual order progress */}
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {ORDER_STEPS.map((stepLabel, idx) => {
                        const done = idx <= currentStepIdx;
                        return (
                          <div key={stepLabel} className="space-y-1">
                            <div
                              className={`h-1 w-full rounded-full ${
                                done ? 'bg-amber-400' : 'bg-zinc-800'
                              }`}
                            />
                            <p
                              className={`text-[11px] ${
                                done ? 'font-medium text-zinc-200' : 'text-zinc-500'
                              }`}
                            >
                              {stepLabel}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4 space-y-1.5 text-sm">
                      {order.items.map((item) => (
                        <div
                          key={`${order.id}-${item.productId}-${item.color}-${item.size}`}
                          className="flex justify-between text-zinc-300"
                        >
                          <span>
                            {item.quantity} × {item.name} ({item.color}, {item.size})
                          </span>
                          <span className="font-mono tabular-nums text-zinc-100">
                            {formatEuro(item.priceCents * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-3 text-xs text-zinc-400">
                      <span>
                        Livraison : {order.shipping.city} ({order.shipping.postalCode})
                      </span>

                      <div className="flex items-center gap-3">
                        {onReorder && (
                          <button
                            type="button"
                            onClick={() => onReorder(order)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-xs font-semibold text-zinc-200 transition-colors hover:border-amber-400 hover:text-amber-400 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            <span>Commander à nouveau</span>
                          </button>
                        )}
                        <span className="font-mono text-sm font-bold tabular-nums text-amber-400">
                          Total : {formatEuro(order.totalCents)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
