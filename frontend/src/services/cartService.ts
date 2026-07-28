import {api, unwrap} from './api';
import type {BrandKey} from '../data/menu';

/**
 * Server-side cart (one per signed-in user).
 *
 * Every endpoint here — add, update, remove, clear, promo — returns the WHOLE
 * cart, so callers can simply replace their state with the response. Prices,
 * the promo discount, the service fee and VAT are all computed server-side;
 * the client never sends a price.
 */

type ApiCartItemOption = {
  group_key: string;
  group_label: string;
  option_key: string;
  label: string;
  extra_price: number | string;
  calories?: number | null;
};

type ApiCartItemAddon = {
  addon_key: string;
  name: string;
  price: number | string;
  qty: number;
};

type ApiCartItem = {
  id: number;
  menu_item_id: number;
  slug: string;
  name: string;
  qty: number;
  unit_price: number | string;
  options?: ApiCartItemOption[] | null;
  addons?: ApiCartItemAddon[] | null;
  special_instructions?: string | null;
  line_total: number | string;
};

type ApiPromo = {
  valid: boolean;
  reason?: string | null;
  code: string;
  description?: string | null;
  discount_type: 'percent' | 'fixed';
  discount_value: number | string;
  discount_amount: number | string;
  min_order_amount?: number | string | null;
  max_discount?: number | string | null;
};

type ApiCart = {
  id: number;
  brand_key: BrandKey | null;
  branch_key: string | null;
  promo_code: string | null;
  promo?: ApiPromo | null;
  items?: ApiCartItem[] | null;
  item_count: number;
  subtotal: number | string;
  discount: number | string;
  service_fee: number | string;
  vat: number | string;
  total: number | string;
};

type CartResponse = ApiCart | {cart?: ApiCart | null};

function isWrappedCart(data: CartResponse): data is {cart?: ApiCart | null} {
  return 'cart' in data;
}

// --- App-side shapes (numbers everywhere, never `null` arrays) -------------

export type CartLineOption = {
  groupKey: string;
  groupLabel: string;
  optionKey: string;
  label: string;
  extraPrice: number;
};

export type CartLineAddon = {
  addonKey: string;
  name: string;
  price: number;
  qty: number;
};

/** One line on the server cart. `id` is the CART ITEM id, not the dish slug. */
export type CartLine = {
  id: number;
  menuItemId: number;
  slug: string;
  name: string;
  qty: number;
  unitPrice: number;
  options: CartLineOption[];
  addons: CartLineAddon[];
  specialInstructions: string | null;
  lineTotal: number;
};

export type CartPromo = {
  valid: boolean;
  reason: string | null;
  code: string;
  description: string | null;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  discountAmount: number;
};

export type Cart = {
  id: number | null;
  brandKey: BrandKey | null;
  branchKey: string | null;
  promoCode: string | null;
  promo: CartPromo | null;
  items: CartLine[];
  itemCount: number;
  subtotal: number;
  discount: number;
  serviceFee: number;
  vat: number;
  total: number;
};

/** Shown while signed out / before the first fetch resolves. */
export const EMPTY_CART: Cart = {
  id: null,
  brandKey: null,
  branchKey: null,
  promoCode: null,
  promo: null,
  items: [],
  itemCount: 0,
  subtotal: 0,
  discount: 0,
  serviceFee: 0,
  vat: 0,
  total: 0,
};

const num = (v: number | string | null | undefined): number => Number(v ?? 0) || 0;

function mapLine(a: ApiCartItem): CartLine {
  return {
    id: a.id,
    menuItemId: a.menu_item_id,
    slug: a.slug,
    name: a.name ?? '',
    qty: a.qty,
    unitPrice: num(a.unit_price),
    options: (a.options ?? []).map(o => ({
      groupKey: o.group_key,
      groupLabel: o.group_label,
      optionKey: o.option_key,
      label: o.label,
      extraPrice: num(o.extra_price),
    })),
    addons: (a.addons ?? []).map(x => ({
      addonKey: x.addon_key,
      name: x.name,
      price: num(x.price),
      qty: x.qty ?? 1,
    })),
    specialInstructions: a.special_instructions ?? null,
    lineTotal: num(a.line_total),
  };
}

function unwrapCart(response: {data: {data: CartResponse}}): ApiCart {
  const data = unwrap<CartResponse>(response);
  const cart = data && isWrappedCart(data) ? data.cart : data;
  if (!cart) {
    throw new Error('Cart response was empty');
  }
  return cart;
}

function mapCart(a: ApiCart): Cart {
  return {
    id: a.id ?? null,
    brandKey: a.brand_key ?? null,
    branchKey: a.branch_key ?? null,
    promoCode: a.promo_code ?? null,
    promo: a.promo
      ? {
          valid: !!a.promo.valid,
          reason: a.promo.reason ?? null,
          code: a.promo.code,
          description: a.promo.description ?? null,
          discountType: a.promo.discount_type,
          discountValue: num(a.promo.discount_value),
          discountAmount: num(a.promo.discount_amount),
        }
      : null,
    items: (a.items ?? []).map(mapLine),
    itemCount: a.item_count ?? 0,
    subtotal: num(a.subtotal),
    discount: num(a.discount),
    serviceFee: num(a.service_fee),
    vat: num(a.vat),
    total: num(a.total),
  };
}

/**
 * What the app sends when adding a dish. `options` uses the object form the
 * backend documents — `{spice: 'hot'}` for a single-select group, or
 * `{sides: ['rice', 'pita']}` for a multi-select one.
 */
export type AddToCartInput = {
  slug?: string;
  menu_item_id?: number;
  qty?: number;
  options?: Record<string, string | string[]>;
  addons?: string[];
  special_instructions?: string;
  branch_key?: string;
};

export type UpdateCartItemInput = {
  qty?: number;
  options?: Record<string, string | string[]>;
  addons?: string[];
  special_instructions?: string | null;
};

/** GET /api/app/cart — creates an empty cart on first call. */
export async function fetchCart(): Promise<Cart> {
  const res = await api.get('/api/app/cart');
  return mapCart(unwrapCart(res));
}

/**
 * POST /api/app/cart/items. Adding a dish from a different brand clears the
 * cart server-side first — callers should confirm with the user beforehand.
 */
export async function addCartItem(input: AddToCartInput): Promise<Cart> {
  const res = await api.post('/api/app/cart/items', {qty: 1, ...input});
  return mapCart(unwrapCart(res));
}

/** PUT /api/app/cart/items/:itemId — `qty: 0` removes the line. */
export async function updateCartItem(
  itemId: number,
  patch: UpdateCartItemInput,
): Promise<Cart> {
  const res = await api.put(`/api/app/cart/items/${itemId}`, patch);
  return mapCart(unwrapCart(res));
}

export async function removeCartItem(itemId: number): Promise<Cart> {
  const res = await api.delete(`/api/app/cart/items/${itemId}`);
  return mapCart(unwrapCart(res));
}

export async function clearCart(): Promise<Cart> {
  const res = await api.delete('/api/app/cart');
  return mapCart(unwrapCart(res));
}

/** POST /api/app/cart/promo — 400 when the code is invalid for this cart. */
export async function applyCartPromo(code: string): Promise<Cart> {
  const res = await api.post('/api/app/cart/promo', {code});
  return mapCart(unwrapCart(res));
}

export async function removeCartPromo(): Promise<Cart> {
  const res = await api.delete('/api/app/cart/promo');
  return mapCart(unwrapCart(res));
}

/* ------------------------------ add-ons ------------------------------ */

type ApiAddon = {
  id: number;
  addon_key: string;
  name: string;
  description: string | null;
  price: number | string;
  category: string | null;
  brand_key: string | null;
  image_url: string | null;
};

export type Addon = {
  id: string;
  name: string;
  desc: string;
  price: number;
  category?: string;
  imageUrl?: string;
};

function mapAddon(a: ApiAddon): Addon {
  return {
    id: a.addon_key,
    name: a.name,
    desc: a.description ?? '',
    price: Number(a.price),
    category: a.category ?? undefined,
    imageUrl: a.image_url ?? undefined,
  };
}

/**
 * GET /api/app/addons — brand add-ons plus the global ones (brand_key = null).
 * Powers the Cart "Pair with your order" rail. Empty array on failure so the
 * rail simply hides instead of showing stale suggestions.
 */
export async function fetchAddons(brand?: string): Promise<Addon[]> {
  try {
    const res = await api.get('/api/app/addons', {
      params: brand ? {brand} : undefined,
    });
    return unwrap<ApiAddon[]>(res).map(mapAddon);
  } catch {
    return [];
  }
}

/* ------------------------------ promos ------------------------------- */

type ApiPromoCode = {
  code: string;
  description: string | null;
  discount_type: string;
  discount_value: number | string;
  min_order_amount: number | string | null;
  max_discount: number | string | null;
  expires_at: string | null;
};

export type PromoCode = {
  code: string;
  desc: string;
  discountType: string;
  discountValue: number;
  minOrderAmount?: number;
  maxDiscount?: number;
  expiresAt?: string;
};

/** GET /api/app/promos — the offers sheet (codes the user can apply). */
export async function fetchPromos(brand?: string): Promise<PromoCode[]> {
  try {
    const res = await api.get('/api/app/promos', {
      params: brand ? {brand} : undefined,
    });
    return unwrap<ApiPromoCode[]>(res).map(p => ({
      code: p.code,
      desc: p.description ?? '',
      discountType: p.discount_type,
      discountValue: Number(p.discount_value),
      minOrderAmount:
        p.min_order_amount != null ? Number(p.min_order_amount) : undefined,
      maxDiscount: p.max_discount != null ? Number(p.max_discount) : undefined,
      expiresAt: p.expires_at ?? undefined,
    }));
  } catch {
    return [];
  }
}

export type PromoValidation = {
  valid: boolean;
  reason?: string;
  discountAmount?: number;
  payableAmount?: number;
};

/**
 * POST /api/app/promo/validate — check a code against the cart amount BEFORE
 * applying it. The backend always answers 200; read `valid` and show `reason`
 * inline when false.
 */
export async function validatePromo(
  code: string,
  amount: number,
  brand?: string,
): Promise<PromoValidation> {
  try {
    const res = await api.post('/api/app/promo/validate', {
      code,
      amount,
      ...(brand ? {brand} : {}),
    });
    const d = unwrap<{
      valid: boolean;
      reason?: string | null;
      discount_amount?: number | string | null;
      payable_amount?: number | string | null;
    }>(res);
    return {
      valid: !!d.valid,
      reason: d.reason ?? undefined,
      discountAmount:
        d.discount_amount != null ? Number(d.discount_amount) : undefined,
      payableAmount:
        d.payable_amount != null ? Number(d.payable_amount) : undefined,
    };
  } catch {
    return {valid: false, reason: 'Could not check this code. Try again.'};
  }
}
