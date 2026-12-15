import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  DEFAULT_REVIEWS,
  DEFAULT_SITE_CONTENT,
  FREE_SHIPPING_THRESHOLD_CENTS,
  PRODUCTS as DEFAULT_PRODUCTS,
  PROMO_CODES as DEFAULT_PROMO_CODES,
  STANDARD_SHIPPING_CENTS,
} from './src/data/catalog.ts';
import type {
  CartItem,
  OrderRecord,
  Product,
  ProductReview,
  PromoCode,
  ShippingDetails,
  SiteContent,
  StockAlert,
} from './src/types/store.ts';

interface LoyaltyRecord {
  points: number;
  totalSpentCents: number;
  generatedCodes: string[];
}

interface PendingStripeCheckout {
  sessionId: string;
  items: CartItem[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  promoCode?: string;
  shipping: ShippingDetails;
  createdAt: string;
}

interface StoreDatabase {
  products: Product[];
  promos: PromoCode[];
  siteContent: SiteContent;
  orders: OrderRecord[];
  reviews: ProductReview[];
  stockAlerts: StockAlert[];
  loyaltyByEmail: Record<string, LoyaltyRecord>;
  pendingStripeSessions: Record<string, PendingStripeCheckout>;
  adminPasscodeHash: string | null;
  legacyMigrated?: boolean;
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.resolve(DATA_DIR, 'yy-store.json');
const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

function getEnvAdminPasscode(): string | null {
  const val = process.env.ADMIN_PASSCODE?.trim();
  return val && val.length > 0 ? val : null;
}

function getStripeSecretKey(): string | null {
  const val = process.env.STRIPE_SECRET_KEY?.trim();
  return val && val.length > 0 ? val : null;
}

function createInitialDatabase(): StoreDatabase {
  return {
    products: structuredClone(DEFAULT_PRODUCTS),
    promos: structuredClone(DEFAULT_PROMO_CODES),
    siteContent: { ...DEFAULT_SITE_CONTENT },
    orders: [],
    reviews: structuredClone(DEFAULT_REVIEWS),
    stockAlerts: [],
    loyaltyByEmail: {},
    pendingStripeSessions: {},
    adminPasscodeHash: null,
    legacyMigrated: false,
  };
}

function loadDatabase(): StoreDatabase {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      const initial = createInitialDatabase();
      saveDatabase(initial);
      return initial;
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
    const defaults = createInitialDatabase();
    return {
      products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
      promos: Array.isArray(parsed.promos) ? parsed.promos : defaults.promos,
      siteContent: { ...defaults.siteContent, ...(parsed.siteContent || {}) },
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : defaults.reviews,
      stockAlerts: Array.isArray(parsed.stockAlerts) ? parsed.stockAlerts : [],
      loyaltyByEmail: parsed.loyaltyByEmail || {},
      pendingStripeSessions: parsed.pendingStripeSessions || {},
      adminPasscodeHash:
        typeof parsed.adminPasscodeHash === 'string' ? parsed.adminPasscodeHash : null,
      legacyMigrated: Boolean(parsed.legacyMigrated),
    };
  } catch {
    return createInitialDatabase();
  }
}

function saveDatabase(db: StoreDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DATA_FILE);
}

let db: StoreDatabase = loadDatabase();

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptPasscode(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  const expected = Buffer.from(hex, 'hex');
  const actual = crypto.scryptSync(passcode, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function verifyEnvPasscode(input: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

function signAdminToken(): string {
  const payload = JSON.stringify({
    role: 'admin',
    exp: Date.now() + 24 * 60 * 60 * 1000,
  });
  const encoded = Buffer.from(payload, 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return payload.role === 'admin' && typeof payload.exp === 'number' && payload.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentification administrateur requise.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Session administrateur expirée ou invalide.' });
    return;
  }
  next();
}

function isSafeMediaUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(jpeg|jpg|png|webp|gif|avif);base64,[a-z0-9+/=]+$/i.test(trimmed)) return true;
  return false;
}

function sanitizeProduct(raw: Partial<Product>): Product | null {
  if (!raw.name || typeof raw.name !== 'string') return null;
  const name = raw.name.trim().slice(0, 140);
  if (!name) return null;

  const validCats = new Set(['streetwear', 'sneakers', 'vetements', 'accessoires']);
  const category =
    typeof raw.category === 'string' && validCats.has(raw.category)
      ? (raw.category as Product['category'])
      : 'streetwear';

  const priceCents = Math.round(Number(raw.priceCents));
  if (!Number.isFinite(priceCents) || priceCents <= 0) return null;

  const compareRaw =
    raw.compareAtPriceCents !== undefined ? Math.round(Number(raw.compareAtPriceCents)) : undefined;
  const compareAtPriceCents =
    compareRaw !== undefined && Number.isFinite(compareRaw) && compareRaw > priceCents
      ? compareRaw
      : undefined;

  const safeImages = Array.isArray(raw.images)
    ? raw.images.filter(isSafeMediaUrl).slice(0, 6)
    : [];
  const safeImageUrl = isSafeMediaUrl(raw.imageUrl)
    ? raw.imageUrl
    : safeImages[0] || undefined;

  const sizes = Array.isArray(raw.sizes)
    ? raw.sizes.map((s) => String(s).trim()).filter(Boolean).slice(0, 16)
    : ['Unique'];
  const colors = Array.isArray(raw.colors)
    ? raw.colors.map((c) => String(c).trim()).filter(Boolean).slice(0, 12)
    : ['Noir'];

  let sizeStocks: Record<string, number> | undefined;
  let stock = Math.max(0, Math.round(Number(raw.stock) || 0));
  if (raw.sizeStocks && typeof raw.sizeStocks === 'object') {
    const cleaned: Record<string, number> = {};
    let total = 0;
    for (const s of sizes) {
      const val = Math.max(0, Math.round(Number(raw.sizeStocks[s]) || 0));
      cleaned[s] = val;
      total += val;
    }
    sizeStocks = cleaned;
    stock = total;
  }

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().slice(0, 80)
        : `yy-${Date.now().toString(36)}`,
    slug:
      typeof raw.slug === 'string' && raw.slug.trim()
        ? raw.slug.trim().slice(0, 100)
        : `item-${Date.now().toString(36)}`,
    name,
    category,
    categoryLabel:
      typeof raw.categoryLabel === 'string' && raw.categoryLabel.trim()
        ? raw.categoryLabel.trim()
        : category,
    priceCents,
    compareAtPriceCents,
    description: typeof raw.description === 'string' ? raw.description.trim().slice(0, 2000) : '',
    materialNote: typeof raw.materialNote === 'string' ? raw.materialNote.trim().slice(0, 300) : '',
    fitNote: typeof raw.fitNote === 'string' ? raw.fitNote.trim().slice(0, 300) : '',
    imageUrl: safeImageUrl,
    images: safeImages.length > 0 ? safeImages : safeImageUrl ? [safeImageUrl] : undefined,
    blueprint:
      raw.blueprint === 'tee-boxy' || raw.blueprint === 'runner-onyx' || raw.blueprint === 'cap-nylon'
        ? raw.blueprint
        : undefined,
    brand: typeof raw.brand === 'string' && raw.brand.trim() ? raw.brand.trim().slice(0, 60) : undefined,
    colors: colors.length > 0 ? colors : ['Noir'],
    sizes: sizes.length > 0 ? sizes : ['Unique'],
    stock,
    sizeStocks,
    viewCount: Math.max(0, Math.round(Number(raw.viewCount) || 0)),
    salesCount: Math.max(0, Math.round(Number(raw.salesCount) || 0)),
    isNew: Boolean(raw.isNew),
    isBestSeller: Boolean(raw.isBestSeller),
    tag: typeof raw.tag === 'string' && raw.tag.trim() ? raw.tag.trim().slice(0, 40) : undefined,
  };
}

function validateAndPriceOrder(
  rawItems: unknown,
  rawPromoCode: unknown,
  rawShipping: unknown
):
  | {
      ok: true;
      items: CartItem[];
      subtotalCents: number;
      discountCents: number;
      shippingCents: number;
      totalCents: number;
      appliedPromoCode?: string;
      shipping: ShippingDetails;
    }
  | { ok: false; error: string } {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: 'Le panier est vide.' };
  }

  const s = (rawShipping || {}) as Partial<ShippingDetails>;
  const shipping: ShippingDetails = {
    fullName: String(s.fullName || '').trim().slice(0, 120),
    email: String(s.email || '').trim().toLowerCase().slice(0, 160),
    phone: String(s.phone || '').trim().slice(0, 40),
    address: String(s.address || '').trim().slice(0, 220),
    postalCode: String(s.postalCode || '').trim().slice(0, 20),
    city: String(s.city || '').trim().slice(0, 100),
    country: String(s.country || 'France').trim().slice(0, 80),
    paymentMethod: s.paymentMethod === 'cod' ? 'cod' : 'card',
  };

  if (
    !shipping.fullName ||
    !shipping.email ||
    !shipping.email.includes('@') ||
    !shipping.phone ||
    !shipping.address ||
    !shipping.postalCode ||
    !shipping.city
  ) {
    return { ok: false, error: 'Coordonnées de livraison incomplètes ou invalides.' };
  }

  const verifiedItems: CartItem[] = [];
  let subtotalCents = 0;

  for (const rawItem of rawItems) {
    const candidate = rawItem as Partial<CartItem>;
    const product = db.products.find((p) => p.id === candidate.productId);
    if (!product) {
      return { ok: false, error: 'Un article du panier n’est plus disponible.' };
    }
    const qty = Math.round(Number(candidate.quantity));
    if (!Number.isFinite(qty) || qty <= 0 || qty > 50) {
      return { ok: false, error: `Quantité invalide pour ${product.name}.` };
    }
    const size = String(candidate.size || product.sizes[0] || 'Unique').trim();
    const color = String(candidate.color || product.colors[0] || 'Standard').trim();
    const availableForSize =
      product.sizeStocks && typeof product.sizeStocks[size] === 'number'
        ? product.sizeStocks[size]
        : product.stock;

    if (availableForSize < qty || product.stock < qty) {
      return {
        ok: false,
        error: `Stock insuffisant pour ${product.name} (taille ${size}).`,
      };
    }

    subtotalCents += product.priceCents * qty;
    verifiedItems.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      categoryLabel: product.categoryLabel,
      priceCents: product.priceCents,
      imageUrl: product.images?.[0] || product.imageUrl,
      blueprint: product.blueprint,
      color,
      size,
      quantity: qty,
    });
  }

  let discountCents = 0;
  let appliedPromoCode: string | undefined;
  if (typeof rawPromoCode === 'string' && rawPromoCode.trim()) {
    const cleanedCode = rawPromoCode.trim().toUpperCase();
    const found = db.promos.find((p) => p.isActive && p.code === cleanedCode);
    if (found && (!found.minSubtotalCents || subtotalCents >= found.minSubtotalCents)) {
      appliedPromoCode = found.code;
      discountCents =
        found.kind === 'percent'
          ? Math.round((subtotalCents * found.value) / 100)
          : Math.min(subtotalCents, found.value);
    }
  }

  const afterDiscountCents = Math.max(0, subtotalCents - discountCents);
  const shippingCents =
    afterDiscountCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
  const totalCents = afterDiscountCents + shippingCents;

  return {
    ok: true,
    items: verifiedItems,
    subtotalCents,
    discountCents,
    shippingCents,
    totalCents,
    appliedPromoCode,
    shipping,
  };
}

function finalizeOrderRecord(params: {
  items: CartItem[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  promoCode?: string;
  paidWithStripe?: boolean;
  stripeSessionId?: string;
  shipping: ShippingDetails;
}): { order: OrderRecord; loyaltyPoints: number } {
  if (params.stripeSessionId) {
    const existing = db.orders.find((o) => o.stripeSessionId === params.stripeSessionId);
    if (existing) {
      const loyalty = db.loyaltyByEmail[existing.shipping.email]?.points || 0;
      return { order: existing, loyaltyPoints: loyalty };
    }
  }

  const order: OrderRecord = {
    id: `YY-${Math.floor(1000 + Math.random() * 9000)}`,
    createdAt: new Date().toISOString(),
    status: 'Confirmée',
    items: params.items,
    subtotalCents: params.subtotalCents,
    discountCents: params.discountCents,
    shippingCents: params.shippingCents,
    totalCents: params.totalCents,
    promoCode: params.promoCode,
    paidWithStripe: params.paidWithStripe,
    stripeSessionId: params.stripeSessionId,
    shipping: params.shipping,
  };

  db.orders = [order, ...db.orders];

  db.products = db.products.map((product) => {
    const orderedForProduct = params.items.filter((i) => i.productId === product.id);
    if (orderedForProduct.length === 0) return product;
    const totalOrdered = orderedForProduct.reduce((sum, i) => sum + i.quantity, 0);

    let nextSizeStocks = product.sizeStocks ? { ...product.sizeStocks } : undefined;
    if (nextSizeStocks) {
      for (const item of orderedForProduct) {
        if (typeof nextSizeStocks[item.size] === 'number') {
          nextSizeStocks[item.size] = Math.max(0, nextSizeStocks[item.size] - item.quantity);
        }
      }
    }

    const nextStock = nextSizeStocks
      ? Object.values(nextSizeStocks).reduce((a, b) => a + b, 0)
      : Math.max(0, product.stock - totalOrdered);

    return {
      ...product,
      stock: nextStock,
      sizeStocks: nextSizeStocks,
      salesCount: (product.salesCount || 0) + totalOrdered,
    };
  });

  const emailKey = params.shipping.email.trim().toLowerCase();
  const earnedPoints = Math.max(10, Math.floor(params.totalCents / 100) * 10);
  const currentLoyalty = db.loyaltyByEmail[emailKey] || {
    points: 0,
    totalSpentCents: 0,
    generatedCodes: [],
  };
  db.loyaltyByEmail[emailKey] = {
    points: currentLoyalty.points + earnedPoints,
    totalSpentCents: currentLoyalty.totalSpentCents + params.totalCents,
    generatedCodes: currentLoyalty.generatedCodes,
  };

  saveDatabase(db);
  return { order, loyaltyPoints: db.loyaltyByEmail[emailKey].points };
}

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '25mb' }));

  // Public Storefront Hydration
  app.get('/api/store', (_req, res) => {
    const alertCounts: Record<string, number> = {};
    for (const alert of db.stockAlerts) {
      alertCounts[alert.productId] = (alertCounts[alert.productId] || 0) + 1;
    }
    res.json({
      products: db.products,
      promos: db.promos.filter((p) => p.isActive),
      siteContent: db.siteContent,
      reviews: db.reviews,
      stockAlertCounts: alertCounts,
      stripeConfigured: Boolean(getStripeSecretKey()),
      legacyMigrated: Boolean(db.legacyMigrated),
    });
  });

  // Track Product Views
  app.post('/api/products/:id/view', (req, res) => {
    const id = req.params.id;
    let updated = false;
    db.products = db.products.map((p) => {
      if (p.id !== id) return p;
      updated = true;
      return { ...p, viewCount: (p.viewCount || 0) + 1 };
    });
    if (updated) saveDatabase(db);
    res.json({ ok: true });
  });

  // Customer Reviews
  app.post('/api/reviews', (req, res) => {
    const { productId, authorName, rating, fitFeedback, comment } = req.body as Partial<ProductReview>;
    if (!productId || !db.products.some((p) => p.id === productId)) {
      res.status(404).json({ error: 'Article introuvable.' });
      return;
    }
    const cleanName = String(authorName || '').trim().slice(0, 60);
    const cleanComment = String(comment || '').trim().slice(0, 600);
    const numRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
    const validFit =
      fitFeedback === 'petit' || fitFeedback === 'grand' ? fitFeedback : 'normal';

    if (!cleanName || !cleanComment) {
      res.status(400).json({ error: 'Veuillez indiquer votre prénom et votre avis.' });
      return;
    }

    const review: ProductReview = {
      id: `rev-${Date.now().toString(36)}`,
      productId,
      authorName: cleanName,
      rating: numRating,
      fitFeedback: validFit,
      comment: cleanComment,
      createdAt: new Date().toISOString(),
      verifiedPurchase: false,
    };

    db.reviews = [review, ...db.reviews];
    saveDatabase(db);
    res.status(201).json({ review });
  });

  // Back-in-Stock Alerts
  app.post('/api/stock-alerts', (req, res) => {
    const { productId, size, email } = req.body as Partial<StockAlert>;
    const product = db.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: 'Article introuvable.' });
      return;
    }
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 160);
    const cleanSize = String(size || product.sizes[0] || 'Unique').trim().slice(0, 30);
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Adresse email invalide.' });
      return;
    }

    const duplicate = db.stockAlerts.some(
      (a) => a.productId === product.id && a.size === cleanSize && a.email === cleanEmail
    );
    if (!duplicate) {
      const alert: StockAlert = {
        id: `alt-${Date.now().toString(36)}`,
        productId: product.id,
        productName: product.name,
        size: cleanSize,
        email: cleanEmail,
        createdAt: new Date().toISOString(),
      };
      db.stockAlerts = [alert, ...db.stockAlerts];
      saveDatabase(db);
    }

    res.status(201).json({ ok: true });
  });

  // Customer Loyalty & Order Lookup
  app.get('/api/loyalty', (req, res) => {
    const rawEmail = String(req.query.email || '').trim().toLowerCase();
    if (!rawEmail || !rawEmail.includes('@')) {
      res.status(400).json({ error: 'Veuillez saisir une adresse email valide.' });
      return;
    }
    const loyalty = db.loyaltyByEmail[rawEmail] || {
      points: 0,
      totalSpentCents: 0,
      generatedCodes: [],
    };
    const matchingOrders = db.orders.filter(
      (o) => o.shipping.email.trim().toLowerCase() === rawEmail
    );
    res.json({
      email: rawEmail,
      points: loyalty.points,
      totalSpentCents: loyalty.totalSpentCents,
      generatedCodes: loyalty.generatedCodes,
      orders: matchingOrders,
    });
  });

  app.post('/api/loyalty/redeem', (req, res) => {
    const rawEmail = String((req.body as { email?: string })?.email || '')
      .trim()
      .toLowerCase();
    if (!rawEmail || !rawEmail.includes('@')) {
      res.status(400).json({ error: 'Email requis.' });
      return;
    }
    const loyalty = db.loyaltyByEmail[rawEmail];
    if (!loyalty || loyalty.points < 500) {
      res.status(400).json({ error: 'Il faut au moins 500 points pour obtenir un bon de 5,00 €.' });
      return;
    }

    const rewardCode = `FID-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const promo: PromoCode = {
      id: `promo-fid-${Date.now().toString(36)}`,
      code: rewardCode,
      kind: 'fixed',
      value: 500,
      minSubtotalCents: 2000,
      label: '-5,00 € Fidélité YY (dès 20 €)',
      isActive: true,
    };

    db.loyaltyByEmail[rawEmail] = {
      ...loyalty,
      points: loyalty.points - 500,
      generatedCodes: [rewardCode, ...loyalty.generatedCodes],
    };
    db.promos = [promo, ...db.promos];
    saveDatabase(db);

    res.json({
      promo,
      points: db.loyaltyByEmail[rawEmail].points,
      generatedCodes: db.loyaltyByEmail[rawEmail].generatedCodes,
    });
  });

  // Direct Order Placement (COD or fallback Card when Stripe key is not configured)
  app.post('/api/orders', (req, res) => {
    const { items, promoCode, shipping } = req.body as {
      items?: CartItem[];
      promoCode?: string;
      shipping?: ShippingDetails;
    };
    const validated = validateAndPriceOrder(items, promoCode, shipping);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const result = finalizeOrderRecord({
      items: validated.items,
      subtotalCents: validated.subtotalCents,
      discountCents: validated.discountCents,
      shippingCents: validated.shippingCents,
      totalCents: validated.totalCents,
      promoCode: validated.appliedPromoCode,
      paidWithStripe: false,
      shipping: validated.shipping,
    });

    res.status(201).json(result);
  });

  // Real Stripe Checkout Session Creation (when STRIPE_SECRET_KEY is configured)
  app.post('/api/checkout/stripe', async (req, res) => {
    const stripeKey = getStripeSecretKey();
    if (!stripeKey) {
      res.json({ stripeConfigured: false });
      return;
    }

    const { items, promoCode, shipping } = req.body as {
      items?: CartItem[];
      promoCode?: string;
      shipping?: ShippingDetails;
    };
    const validated = validateAndPriceOrder(items, promoCode, shipping);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const originHeader = req.headers.origin;
    const baseUrl =
      (typeof originHeader === 'string' && /^https?:\/\//i.test(originHeader)
        ? originHeader
        : process.env.APP_URL) || `http://localhost:${PORT}`;

    const formParams = new URLSearchParams();
    formParams.append('mode', 'payment');
    formParams.append('customer_email', validated.shipping.email);
    formParams.append('success_url', `${baseUrl.replace(/\/$/, '')}/?stripe_session_id={CHECKOUT_SESSION_ID}`);
    formParams.append('cancel_url', `${baseUrl.replace(/\/$/, '')}/?stripe_cancelled=1`);
    formParams.append('line_items[0][price_data][currency]', 'eur');
    formParams.append(
      'line_items[0][price_data][product_data][name]',
      `Commande ${db.siteContent.brandName} (${validated.items.reduce((s, i) => s + i.quantity, 0)} article(s))`
    );
    formParams.append('line_items[0][price_data][unit_amount]', String(validated.totalCents));
    formParams.append('line_items[0][quantity]', '1');

    try {
      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formParams.toString(),
      });
      const stripeData = (await stripeRes.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };

      if (!stripeRes.ok || !stripeData.id || !stripeData.url) {
        res.status(502).json({
          error: stripeData.error?.message || 'Erreur lors de la création de la session Stripe.',
        });
        return;
      }

      db.pendingStripeSessions[stripeData.id] = {
        sessionId: stripeData.id,
        items: validated.items,
        subtotalCents: validated.subtotalCents,
        discountCents: validated.discountCents,
        shippingCents: validated.shippingCents,
        totalCents: validated.totalCents,
        promoCode: validated.appliedPromoCode,
        shipping: validated.shipping,
        createdAt: new Date().toISOString(),
      };
      saveDatabase(db);

      res.json({ stripeConfigured: true, checkoutUrl: stripeData.url });
    } catch {
      res.status(502).json({ error: 'Impossible de contacter Stripe pour le moment.' });
    }
  });

  // Verify Stripe Session on Return
  app.get('/api/checkout/verify', async (req, res) => {
    const stripeKey = getStripeSecretKey();
    const sessionId = String(req.query.session_id || '').trim();
    if (!stripeKey || !sessionId) {
      res.status(400).json({ error: 'Session de paiement invalide.' });
      return;
    }

    const existingOrder = db.orders.find((o) => o.stripeSessionId === sessionId);
    if (existingOrder) {
      res.json({ order: existingOrder, alreadyProcessed: true });
      return;
    }

    const pending = db.pendingStripeSessions[sessionId];
    if (!pending) {
      res.status(404).json({ error: 'Session de commande introuvable.' });
      return;
    }

    try {
      const stripeRes = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
        {
          headers: { Authorization: `Bearer ${stripeKey}` },
        }
      );
      const stripeSession = (await stripeRes.json()) as { payment_status?: string };
      if (!stripeRes.ok || stripeSession.payment_status !== 'paid') {
        res.status(402).json({ error: 'Le paiement Stripe n’est pas encore validé.' });
        return;
      }

      const result = finalizeOrderRecord({
        items: pending.items,
        subtotalCents: pending.subtotalCents,
        discountCents: pending.discountCents,
        shippingCents: pending.shippingCents,
        totalCents: pending.totalCents,
        promoCode: pending.promoCode,
        paidWithStripe: true,
        stripeSessionId: sessionId,
        shipping: pending.shipping,
      });

      delete db.pendingStripeSessions[sessionId];
      saveDatabase(db);

      res.json(result);
    } catch {
      res.status(502).json({ error: 'Erreur de vérification du paiement Stripe.' });
    }
  });

  // Admin Auth Routes
  app.get('/api/admin/status', (_req, res) => {
    const envSet = Boolean(getEnvAdminPasscode());
    const needsSetup = !envSet && !db.adminPasscodeHash;
    res.json({
      configured: envSet || Boolean(db.adminPasscodeHash),
      needsSetup,
      stripeConfigured: Boolean(getStripeSecretKey()),
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (getEnvAdminPasscode() || db.adminPasscodeHash) {
      res.status(403).json({ error: 'Le mot de passe administrateur est déjà configuré.' });
      return;
    }
    const passcode = String((req.body as { passcode?: string })?.passcode || '').trim();
    if (passcode.length < 4) {
      res.status(400).json({ error: 'Choisissez un mot de passe d’au moins 4 caractères.' });
      return;
    }
    db.adminPasscodeHash = hashPasscode(passcode);
    saveDatabase(db);
    res.json({ token: signAdminToken() });
  });

  app.post('/api/admin/login', (req, res) => {
    const passcode = String((req.body as { passcode?: string })?.passcode || '').trim();
    const envPasscode = getEnvAdminPasscode();

    if (envPasscode) {
      if (!verifyEnvPasscode(passcode, envPasscode)) {
        res.status(401).json({ error: 'Mot de passe administrateur incorrect.' });
        return;
      }
      res.json({ token: signAdminToken() });
      return;
    }

    if (!db.adminPasscodeHash) {
      res.status(400).json({ error: 'Configurez d’abord votre mot de passe administrateur.' });
      return;
    }

    if (!verifyScryptPasscode(passcode, db.adminPasscodeHash)) {
      res.status(401).json({ error: 'Mot de passe administrateur incorrect.' });
      return;
    }

    res.json({ token: signAdminToken() });
  });

  // Protected Admin Endpoints
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    res.json({
      orders: db.orders,
      promos: db.promos,
      stockAlerts: db.stockAlerts,
      stripeConfigured: Boolean(getStripeSecretKey()),
    });
  });

  app.post('/api/admin/migrate-legacy', requireAdmin, (req, res) => {
    const body = (req.body || {}) as {
      products?: Partial<Product>[];
      promos?: Partial<PromoCode>[];
      siteContent?: Partial<SiteContent>;
      orders?: Partial<OrderRecord>[];
    };

    if (Array.isArray(body.products)) {
      const seenIds = new Set<string>();
      const sanitizedProducts: Product[] = [];
      for (const rawProduct of body.products) {
        const clean = sanitizeProduct(rawProduct);
        if (clean && !seenIds.has(clean.id)) {
          seenIds.add(clean.id);
          sanitizedProducts.push(clean);
        }
      }
      if (body.products.length === 0 || sanitizedProducts.length > 0) {
        db.products = sanitizedProducts;
      }
    }

    if (Array.isArray(body.promos)) {
      const seenCodes = new Set<string>();
      const sanitizedPromos: PromoCode[] = [];
      for (const raw of body.promos) {
        const code = String(raw.code || '').trim().toUpperCase().slice(0, 30);
        const kind = raw.kind === 'fixed' ? 'fixed' : 'percent';
        const value = Math.round(Number(raw.value));
        if (!code || code.length < 3 || !Number.isFinite(value) || value <= 0) continue;
        if (seenCodes.has(code)) continue;
        seenCodes.add(code);
        sanitizedPromos.push({
          id:
            typeof raw.id === 'string' && raw.id.trim()
              ? raw.id.trim().slice(0, 80)
              : `promo-${Date.now().toString(36)}`,
          code,
          kind,
          value,
          minSubtotalCents:
            typeof raw.minSubtotalCents === 'number' && raw.minSubtotalCents > 0
              ? Math.round(raw.minSubtotalCents)
              : undefined,
          label: String(raw.label || code).trim().slice(0, 120),
          isActive: raw.isActive !== false,
        });
      }
      const existingServerLoyaltyPromos = db.promos.filter(
        (p) => p.code.startsWith('FID-') && !seenCodes.has(p.code)
      );
      if (sanitizedPromos.length > 0 || body.promos.length === 0) {
        db.promos = [...existingServerLoyaltyPromos, ...sanitizedPromos];
      }
    }

    if (body.siteContent && typeof body.siteContent === 'object') {
      const nextContent: SiteContent = { ...db.siteContent };
      for (const key of Object.keys(DEFAULT_SITE_CONTENT) as (keyof SiteContent)[]) {
        const val = body.siteContent[key];
        if (typeof val !== 'string') continue;
        if (key === 'heroImageUrl' || key === 'storyImageUrl') {
          if (isSafeMediaUrl(val)) {
            nextContent[key] = val;
          }
        } else {
          nextContent[key] = val;
        }
      }
      db.siteContent = nextContent;
    }

    if (Array.isArray(body.orders)) {
      const existingOrderIds = new Set(db.orders.map((o) => o.id));
      const migratedOrders: OrderRecord[] = [];
      for (const rawOrder of body.orders) {
        if (!rawOrder || typeof rawOrder.id !== 'string' || !rawOrder.id.trim()) continue;
        const cleanId = rawOrder.id.trim().slice(0, 60);
        if (existingOrderIds.has(cleanId)) continue;
        if (!Array.isArray(rawOrder.items) || !rawOrder.shipping) continue;
        const s = rawOrder.shipping as Partial<ShippingDetails>;
        const cleanShipping: ShippingDetails = {
          fullName: String(s.fullName || '').trim().slice(0, 120),
          email: String(s.email || '').trim().toLowerCase().slice(0, 160),
          phone: String(s.phone || '').trim().slice(0, 40),
          address: String(s.address || '').trim().slice(0, 220),
          postalCode: String(s.postalCode || '').trim().slice(0, 20),
          city: String(s.city || '').trim().slice(0, 100),
          country: String(s.country || 'France').trim().slice(0, 80),
          paymentMethod: s.paymentMethod === 'cod' ? 'cod' : 'card',
        };
        const cleanItems: CartItem[] = [];
        for (const rawIt of rawOrder.items) {
          if (!rawIt || typeof rawIt !== 'object') continue;
          const it = rawIt as Partial<CartItem>;
          const qty = Math.max(1, Math.min(99, Math.round(Number(it.quantity) || 1)));
          cleanItems.push({
            productId: String(it.productId || '').trim().slice(0, 80),
            slug: String(it.slug || '').trim().slice(0, 100),
            name: String(it.name || 'Article').trim().slice(0, 140),
            categoryLabel: String(it.categoryLabel || 'Boutique').trim().slice(0, 60),
            priceCents: Math.max(0, Math.round(Number(it.priceCents) || 0)),
            imageUrl: isSafeMediaUrl(it.imageUrl) ? it.imageUrl : undefined,
            blueprint:
              it.blueprint === 'tee-boxy' ||
              it.blueprint === 'runner-onyx' ||
              it.blueprint === 'cap-nylon'
                ? it.blueprint
                : undefined,
            color: String(it.color || 'Noir').trim().slice(0, 60),
            size: String(it.size || 'Unique').trim().slice(0, 30),
            quantity: qty,
          });
        }
        if (cleanItems.length === 0) continue;
        const status =
          rawOrder.status === 'En préparation' || rawOrder.status === 'Expédiée'
            ? rawOrder.status
            : 'Confirmée';
        existingOrderIds.add(cleanId);
        migratedOrders.push({
          id: cleanId,
          createdAt:
            typeof rawOrder.createdAt === 'string' && rawOrder.createdAt
              ? rawOrder.createdAt.slice(0, 60)
              : new Date().toISOString(),
          status,
          items: cleanItems,
          subtotalCents: Math.max(0, Math.round(Number(rawOrder.subtotalCents) || 0)),
          discountCents: Math.max(0, Math.round(Number(rawOrder.discountCents) || 0)),
          shippingCents: Math.max(0, Math.round(Number(rawOrder.shippingCents) || 0)),
          totalCents: Math.max(0, Math.round(Number(rawOrder.totalCents) || 0)),
          promoCode: typeof rawOrder.promoCode === 'string' ? rawOrder.promoCode.slice(0, 40) : undefined,
          shipping: cleanShipping,
        });
      }
      if (migratedOrders.length > 0) {
        db.orders = [...db.orders, ...migratedOrders];
      }
    }

    db.legacyMigrated = true;
    saveDatabase(db);
    res.json({
      products: db.products,
      promos: db.promos,
      siteContent: db.siteContent,
      orders: db.orders,
      legacyMigrated: true,
    });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const product = sanitizeProduct(req.body as Partial<Product>);
    if (!product) {
      res.status(400).json({ error: 'Données article invalides.' });
      return;
    }
    db.products = [product, ...db.products];
    db.legacyMigrated = true;
    saveDatabase(db);
    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    const existing = db.products.find((p) => p.id === id);
    if (!existing) {
      res.status(404).json({ error: 'Article introuvable.' });
      return;
    }
    const product = sanitizeProduct({
      ...(req.body as Partial<Product>),
      id,
      viewCount: existing.viewCount,
      salesCount: existing.salesCount,
    });
    if (!product) {
      res.status(400).json({ error: 'Données article invalides.' });
      return;
    }
    db.products = db.products.map((p) => (p.id === id ? product : p));
    db.legacyMigrated = true;
    saveDatabase(db);
    res.json({ product });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    db.products = db.products.filter((p) => p.id !== id);
    db.legacyMigrated = true;
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/products/reset', requireAdmin, (_req, res) => {
    db.products = structuredClone(DEFAULT_PRODUCTS);
    db.legacyMigrated = true;
    saveDatabase(db);
    res.json({ products: db.products });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
    const id = req.params.id;
    const status = (req.body as { status?: OrderRecord['status'] })?.status;
    if (status !== 'Confirmée' && status !== 'En préparation' && status !== 'Expédiée') {
      res.status(400).json({ error: 'Statut invalide.' });
      return;
    }
    db.orders = db.orders.map((o) => (o.id === id ? { ...o, status } : o));
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/promos', requireAdmin, (req, res) => {
    const raw = req.body as Partial<PromoCode>;
    const code = String(raw.code || '').trim().toUpperCase().slice(0, 30);
    const kind = raw.kind === 'fixed' ? 'fixed' : 'percent';
    const value = Math.round(Number(raw.value));
    if (!code || code.length < 3 || !Number.isFinite(value) || value <= 0) {
      res.status(400).json({ error: 'Code promo invalide.' });
      return;
    }
    const promo: PromoCode = {
      id: raw.id || `promo-${Date.now().toString(36)}`,
      code,
      kind,
      value,
      minSubtotalCents:
        typeof raw.minSubtotalCents === 'number' && raw.minSubtotalCents > 0
          ? Math.round(raw.minSubtotalCents)
          : undefined,
      label: String(raw.label || code).trim().slice(0, 120),
      isActive: raw.isActive !== false,
    };
    db.promos = [promo, ...db.promos.filter((p) => p.code !== code)];
    db.legacyMigrated = true;
    saveDatabase(db);
    res.status(201).json({ promo });
  });

  app.patch('/api/admin/promos/:id/toggle', requireAdmin, (req, res) => {
    const id = req.params.id;
    db.promos = db.promos.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p));
    db.legacyMigrated = true;
    saveDatabase(db);
    res.json({ promos: db.promos });
  });

  app.delete('/api/admin/promos/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    db.promos = db.promos.filter((p) => p.id !== id);
    db.legacyMigrated = true;
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/content', requireAdmin, (req, res) => {
    const incoming = (req.body || {}) as Partial<SiteContent>;
    const next: SiteContent = { ...db.siteContent };
    for (const key of Object.keys(DEFAULT_SITE_CONTENT) as (keyof SiteContent)[]) {
      const val = incoming[key];
      if (typeof val !== 'string') continue;
      if (key === 'heroImageUrl' || key === 'storyImageUrl') {
        if (isSafeMediaUrl(val)) {
          next[key] = val;
        }
      } else {
        next[key] = val;
      }
    }
    db.siteContent = next;
    db.legacyMigrated = true;
    saveDatabase(db);
    res.json({ siteContent: db.siteContent });
  });

  app.post('/api/admin/content/reset', requireAdmin, (_req, res) => {
    db.siteContent = { ...DEFAULT_SITE_CONTENT };
    db.legacyMigrated = true;
    saveDatabase(db);
    res.json({ siteContent: db.siteContent });
  });

  app.delete('/api/admin/stock-alerts/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    db.stockAlerts = db.stockAlerts.filter((a) => a.id !== id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.get('/api/admin/export/orders.csv', requireAdmin, (_req, res) => {
    const header = [
      'Reference',
      'Date',
      'Statut',
      'Client',
      'Email',
      'Telephone',
      'Adresse',
      'CodePostal',
      'Ville',
      'ModePaiement',
      'Articles',
      'TotalEUR',
    ].join(';');

    const rows = db.orders.map((o) => {
      const itemsText = o.items
        .map((i) => `${i.quantity}x ${i.name} (${i.color}/${i.size})`)
        .join(' | ');
      return [
        escapeCsvCell(o.id),
        escapeCsvCell(o.createdAt),
        escapeCsvCell(o.status),
        escapeCsvCell(o.shipping.fullName),
        escapeCsvCell(o.shipping.email),
        escapeCsvCell(o.shipping.phone),
        escapeCsvCell(o.shipping.address),
        escapeCsvCell(o.shipping.postalCode),
        escapeCsvCell(o.shipping.city),
        escapeCsvCell(o.paidWithStripe ? 'Stripe' : o.shipping.paymentMethod === 'cod' ? 'COD' : 'Carte'),
        escapeCsvCell(itemsText),
        escapeCsvCell((o.totalCents / 100).toFixed(2)),
      ].join(';');
    });

    const csvContent = `\uFEFF${[header, ...rows].join('\r\n')}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="commandes-yy-store.csv"');
    res.send(csvContent);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`YY STORE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
