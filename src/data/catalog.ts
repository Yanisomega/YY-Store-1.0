import type { CategorySlug, Product, ProductReview, PromoCode, SiteContent } from '../types/store';

export const HERO_IMAGE_URL = '/src/assets/images/regenerated_image_1797300462930.png';
export const STORY_IMAGE_URL = '/src/assets/images/regenerated_image_1797299657406.png';

export const FREE_SHIPPING_THRESHOLD_CENTS = 8000;
export const STANDARD_SHIPPING_CENTS = 590;

export const CATEGORIES: { slug: CategorySlug; label: string }[] = [
  { slug: 'all', label: 'Boutique' },
  { slug: 'streetwear', label: 'Streetwear' },
  { slug: 'sneakers', label: 'Sneakers' },
  { slug: 'vetements', label: 'Vêtements' },
  { slug: 'accessoires', label: 'Accessoires' },
];

export const PRESET_STUDIO_IMAGES: { label: string; url: string }[] = [
  { label: 'Hoodie Charbon Studio', url: '/src/assets/images/prod_hoodie_onyx_1797295778125.jpg' },
  { label: 'Sneakers Aero Studio', url: '/src/assets/images/prod_sneakers_aero_1797295777877.jpg' },
  { label: 'Pantalon Cargo Studio', url: '/src/assets/images/prod_cargo_slate_1797295779146.jpg' },
  { label: 'Blouson Bomber Studio', url: '/src/assets/images/prod_bomber_noir_1797295778833.jpg' },
  { label: 'Sacoche & Bonnet Studio', url: '/src/assets/images/prod_sling_tactical_1797295779493.jpg' },
];

export const PROMO_CODES: PromoCode[] = [
  {
    id: 'promo-bienvenue10',
    code: 'BIENVENUE10',
    kind: 'percent',
    value: 10,
    label: '-10 % sur toute la commande',
    isActive: true,
  },
  {
    id: 'promo-yy20',
    code: 'YY20',
    kind: 'percent',
    value: 20,
    minSubtotalCents: 12000,
    label: '-20 % dès 120 € d’achat',
    isActive: true,
  },
  {
    id: 'promo-street15',
    code: 'STREET15',
    kind: 'fixed',
    value: 1500,
    minSubtotalCents: 9000,
    label: '-15,00 € dès 90 € d’achat',
    isActive: true,
  },
];

export const DEFAULT_SITE_CONTENT: SiteContent = {
  brandName: 'YY STORE',
  promoBannerHighlight: '-10 %',
  promoBannerText: 'dès aujourd’hui avec le code BIENVENUE10 · Livraison suivie offerte dès 80 €',
  heroEyebrow: 'Collection Automne — Hiver',
  heroTitle: 'Le style urbain, sans compromis.',
  heroDescription:
    'Streetwear lourd, sneakers techniques et accessoires essentiels sélectionnés avec exigence. Expédition sous 48 h et retours gratuits sous 30 jours.',
  heroPrimaryCta: 'Explorer la boutique',
  heroSecondaryCta: 'Voir les promotions',
  heroImageUrl: HERO_IMAGE_URL,
  catalogEyebrow: 'Catalogue sélectionné',
  catalogTitleAll: 'Toutes les pièces',
  storyEyebrow: 'Approche directe',
  storyTitle: 'La sélection directe, sans stockage inutile.',
  storyBody:
    'YY STORE collabore directement avec des ateliers et partenaires logistiques vérifiés. Moins d’intermédiaires, des grammages textiles contrôlés et une expédition depuis l’entrepôt le plus proche.',
  storyImageUrl: STORY_IMAGE_URL,
  guarantee1Title: 'Expédition 48 h',
  guarantee1Subtitle: 'Offerte dès 80 € avec suivi',
  guarantee2Title: 'Retours 30 jours',
  guarantee2Subtitle: 'Étiquette prépayée incluse',
  guarantee3Title: 'Achat protégé',
  guarantee3Subtitle: 'Carte ou paiement à la livraison',
  stat1Value: '15 000+',
  stat1Label: 'Commandes livrées',
  stat2Value: '4,8 / 5',
  stat2Label: 'Note clients vérifiée',
  stat3Value: '30 jours',
  stat3Label: 'Garantie satisfaction',
  footerTagline:
    'Boutique de streetwear, sneakers et accessoires essentiels. Expédition rapide et retours gratuits sous 30 jours.',
  footerRightNote: 'Paiement sécurisé · Livraison suivie Europe',
  contactEmail: 'contact@yy-store.com',
};

export const PRODUCTS: Product[] = [
  {
    id: 'yy-hoodie-onyx',
    slug: 'hoodie-oversize-onyx-480g',
    name: 'Hoodie Oversize Onyx 480g',
    category: 'streetwear',
    categoryLabel: 'Streetwear',
    priceCents: 8900,
    compareAtPriceCents: 11000,
    description:
      'Molleton bouclé épais 480 g/m² en coton peigné biologique délavé à l’enzyme. Coupe ample architecturale à épaules tombantes, capuche doublée sans cordon apparent et finitions bord-côte haute densité.',
    materialNote: '100 % coton biologique 480 g/m² · Prélavé anti-rétrécissement',
    fitNote: 'Coupe oversize structurée. Prenez votre taille habituelle.',
    imageUrl: '/src/assets/images/prod_hoodie_onyx_1797295778125.jpg',
    colors: ['Charbon Délavé', 'Noir Profond', 'Gris Ciment'],
    sizes: ['S', 'M', 'L', 'XL'],
    stock: 14,
    isNew: true,
    isBestSeller: true,
    tag: 'Meilleure vente',
  },
  {
    id: 'yy-sneakers-aero',
    slug: 'sneakers-aero-low-chalk',
    name: 'Sneakers Aero Low Chalk',
    category: 'sneakers',
    categoryLabel: 'Sneakers',
    priceCents: 13900,
    description:
      'Silhouette basse technique mêlant mesh respirant craie, empiècements en suède brossé gris et renforts en cuir mat. Semelle sculptée double densité avec amorti talon haute résilience.',
    materialNote: 'Mesh technique, suède italien & cuir pleine fleur',
    fitNote: 'Taille normalement. En cas de demi-pointure, choisissez la taille au-dessus.',
    imageUrl: '/src/assets/images/prod_sneakers_aero_1797295777877.jpg',
    colors: ['Craie / Anthracite', 'Noir Triple'],
    sizes: ['40', '41', '42', '43', '44', '45'],
    stock: 7,
    isNew: true,
    isBestSeller: true,
    tag: 'Nouveauté',
  },
  {
    id: 'yy-cargo-slate',
    slug: 'pantalon-cargo-ripstop-slate',
    name: 'Pantalon Cargo Ripstop Slate',
    category: 'vetements',
    categoryLabel: 'Vêtements',
    priceCents: 9500,
    compareAtPriceCents: 11900,
    description:
      'Tissu ripstop déperlant haute ténacité avec genoux articulés et poches cargo à soufflet fermées par boucles métalliques noires. Cordon de serrage discret aux chevilles pour ajuster le tombé.',
    materialNote: 'Nylon & coton ripstop 260 g/m² · Traitement déperlant DWR',
    fitNote: 'Coupe droite ample à taille ajustable par sangles latérales.',
    imageUrl: '/src/assets/images/prod_cargo_slate_1797295779146.jpg',
    colors: ['Kaki Ardoise', 'Noir Mat'],
    sizes: ['S', 'M', 'L', 'XL'],
    stock: 9,
    isBestSeller: true,
    tag: 'Série limitée',
  },
  {
    id: 'yy-bomber-noir',
    slug: 'blouson-bomber-laine-cuir',
    name: 'Blouson Bomber Laine & Cuir',
    category: 'vetements',
    categoryLabel: 'Vêtements',
    priceCents: 17900,
    description:
      'Blouson varsity court en laine mélangée dense associé à des manches en cuir grainé souple. Fermeture à boutons-pression en métal brossé, doublure matelassée satinée et poches passepoilées.',
    materialNote: 'Corps 80 % laine vierge / 20 % polyamide · Manches cuir',
    fitNote: 'Coupe boxy légèrement courte à la taille.',
    imageUrl: '/src/assets/images/prod_bomber_noir_1797295778833.jpg',
    colors: ['Obsidienne'],
    sizes: ['S', 'M', 'L', 'XL'],
    stock: 4,
    isNew: true,
    tag: 'Édition Atelier',
  },
  {
    id: 'yy-sling-tactical',
    slug: 'pack-sacoche-ballistic-bonnet',
    name: 'Sacoche Crossbody Ballistic',
    category: 'accessoires',
    categoryLabel: 'Accessoires',
    priceCents: 5900,
    compareAtPriceCents: 7400,
    description:
      'Sacoche bandoulière en nylon balistique 1680D résistant à l’abrasion et à la pluie fine. Mousquetons en acier brossé, compartiment principal zippé étanche et sangle réglable haute tenue.',
    materialNote: 'Nylon balistique 1680D · Bouclerie acier brossé',
    fitNote: 'Dimensions 24 × 16 × 7 cm · Bandoulière ajustable.',
    imageUrl: '/src/assets/images/prod_sling_tactical_1797295779493.jpg',
    colors: ['Noir Balistique'],
    sizes: ['Unique'],
    stock: 19,
    isBestSeller: true,
    tag: 'Essentiel',
  },
  {
    id: 'yy-tee-boxy-studio',
    slug: 't-shirt-boxy-heavyweight-310g',
    name: 'T-Shirt Boxy Heavyweight 310g',
    category: 'streetwear',
    categoryLabel: 'Streetwear',
    priceCents: 4500,
    description:
      'Jersey lourd 310 g/m² à col rond montant épais et couture d’épaule décalée. Une base architecturale pensée pour être portée seule ou sous un blouson court.',
    materialNote: '100 % coton cardé épais 310 g/m² · Col bord-côte 3 cm',
    fitNote: 'Coupe boxy large et longueur équilibrée.',
    blueprint: 'tee-boxy',
    colors: ['Noir Encre', 'Craie', 'Anthracite'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    stock: 28,
    isNew: true,
    tag: 'Nouveauté',
  },
  {
    id: 'yy-runner-onyx',
    slug: 'sneakers-monolith-knit-v2',
    name: 'Sneakers Monolith Knit V2',
    category: 'sneakers',
    categoryLabel: 'Sneakers',
    priceCents: 11800,
    compareAtPriceCents: 14500,
    description:
      'Construction chaussette en maille technique thermorégulatrice renforcée par une cage latérale mate. Semelle extérieure crantée offrant une adhérence urbaine durable.',
    materialNote: 'Maille 3D technique & semelle EVA haute densité',
    fitNote: 'Maintien ajusté. Prenez votre pointure habituelle.',
    blueprint: 'runner-onyx',
    colors: ['Noir Onyx', 'Gris Souris'],
    sizes: ['40', '41', '42', '43', '44'],
    stock: 11,
    tag: 'Archive',
  },
  {
    id: 'yy-cap-nylon',
    slug: 'casquette-6-panneaux-nylon-matte',
    name: 'Casquette 6 Panneaux Nylon',
    category: 'accessoires',
    categoryLabel: 'Accessoires',
    priceCents: 3500,
    description:
      'Casquette structurée 6 panneaux en toile nylon mate déperlante avec visière pré-courbée et boucle arrière métallique micro-ajustable.',
    materialNote: 'Toile nylon froissée déperlante · Bandeau coton absorbant',
    fitNote: 'Taille unique réglable de 55 à 61 cm.',
    blueprint: 'cap-nylon',
    colors: ['Noir Mat', 'Sable Foncé'],
    sizes: ['Unique'],
    stock: 22,
    tag: 'Essentiel',
  },
];

export function getProductImages(product: Pick<Product, 'images' | 'imageUrl'>): string[] {
  const result: string[] = [];
  if (Array.isArray(product.images)) {
    for (const url of product.images) {
      if (url && !result.includes(url)) {
        result.push(url);
      }
    }
  }
  if (product.imageUrl && !result.includes(product.imageUrl)) {
    result.unshift(product.imageUrl);
  }
  return result;
}

export const DEFAULT_REVIEWS: ProductReview[] = [
  {
    id: 'rev-1',
    productId: 'yy-hoodie-onyx',
    authorName: 'Lucas M.',
    rating: 5,
    fitFeedback: 'normal',
    comment: 'Grammage très épais et coupe boxy nickel. Garde sa forme après lavage.',
    createdAt: '2026-11-22T14:20:00.000Z',
    verifiedPurchase: true,
  },
  {
    id: 'rev-2',
    productId: 'yy-hoodie-onyx',
    authorName: 'Inès B.',
    rating: 5,
    fitFeedback: 'normal',
    comment: 'Capuche bien structurée sans cordon, exactement le rendu streetwear que je cherchais.',
    createdAt: '2026-12-03T10:15:00.000Z',
    verifiedPurchase: true,
  },
  {
    id: 'rev-3',
    productId: 'yy-sneakers-aero',
    authorName: 'Mehdi K.',
    rating: 5,
    fitFeedback: 'normal',
    comment: 'Super confortables dès la première sortie, le suède gris est très propre.',
    createdAt: '2026-12-05T17:40:00.000Z',
    verifiedPurchase: true,
  },
  {
    id: 'rev-4',
    productId: 'yy-cargo-slate',
    authorName: 'Théo R.',
    rating: 4,
    fitFeedback: 'grand',
    comment: 'Tissu ripstop solide et poches pratiques. Coupe ample très agréable.',
    createdAt: '2026-12-08T11:30:00.000Z',
    verifiedPurchase: true,
  },
];

export function formatEuro(cents: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
  }).format(cents / 100);
}
