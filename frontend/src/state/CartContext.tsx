import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Toast from 'react-native-toast-message';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {findItem, type BrandKey, type MenuItem} from '../data/menu';
import {
  addCartItem,
  applyCartPromo,
  clearCart as apiClearCart,
  EMPTY_CART,
  fetchCart,
  removeCartItem,
  removeCartPromo,
  updateCartItem,
  type AddToCartInput,
  type Cart,
  type CartLine,
} from '../services/cartService';
import {
  fetchDishOptions,
  type ModifierGroup,
} from '../services/menuService';
import {apiErrorMessage} from '../services/api';
import {useAuth} from './AuthContext';

/**
 * Auto-pick sensible defaults for a dish's REQUIRED modifier groups, so a quick
 * "+" add (which sends no options) doesn't get rejected with e.g. "Please select
 * a spice level". Single-select → the default/first option; multi-select →
 * enough options to satisfy `minSelect`. Optional groups are left untouched.
 */
function defaultRequiredOptions(
  groups: ModifierGroup[],
): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const g of groups) {
    const required = g.isRequired || g.minSelect > 0;
    if (!required) {
      continue;
    }
    const avail = g.options.filter(o => o.isAvailable);
    if (!avail.length) {
      continue;
    }
    if (g.selectionType === 'multi') {
      const n = Math.max(1, g.minSelect);
      out[g.groupKey] = avail.slice(0, n).map(o => o.optionKey);
    } else {
      const pick = avail.find(o => o.isDefault) ?? avail[0];
      out[g.groupKey] = pick.optionKey;
    }
  }
  return out;
}

/** Whether a failed-add message is about a missing required modifier. */
function looksLikeModifierError(message?: string): boolean {
  return /select|required|spice|option|modifier|choose|level/i.test(
    message ?? '',
  );
}

/**
 * The cart lives on the BACKEND (one per signed-in user). This context is a
 * thin cache over it: every mutation posts to the server and replaces local
 * state with the whole cart the server returns, so subtotal / discount /
 * service fee / VAT / total are always the server's numbers — never recomputed
 * here.
 *
 * Cart endpoints require auth. Signed out, we expose an empty cart and make
 * every mutation a no-op instead of throwing, so browsing still works.
 */

export type {Cart, CartLine} from '../services/cartService';

/**
 * Mutations resolve with a result rather than throwing: several callers fire
 * them without `await` (tap-to-add rails), and a rejected promise there would
 * surface as an unhandled rejection.
 */
export type CartResult = {ok: boolean; message?: string};

const OK: CartResult = {ok: true};
const SIGNED_OUT: CartResult = {
  ok: false,
  message: 'Sign in to start an order.',
};

type CartValue = {
  /** The full server cart object. */
  cart: Cart;
  /** Convenience alias for `cart.items`. */
  lines: CartLine[];
  count: number;
  subtotal: number;
  discount: number;
  serviceFee: number;
  vat: number;
  total: number;
  loading: boolean;
  error: string | null;

  /**
   * Add a dish. Accepts the legacy `(MenuItem, qty)` call used by the browse
   * rails, or the full `AddToCartInput` used by Dish Detail (with modifier
   * selections and add-ons).
   */
  add: (item: MenuItem | AddToCartInput, qty?: number) => Promise<CartResult>;
  /** Set the quantity of a CART LINE (by cart item id). 0 removes it. */
  updateQty: (itemId: number, qty: number) => Promise<CartResult>;
  /** Remove a CART LINE by cart item id. */
  removeLine: (itemId: number) => Promise<CartResult>;
  clear: () => Promise<CartResult>;
  applyPromo: (code: string) => Promise<CartResult>;
  removePromo: () => Promise<CartResult>;
  refresh: () => Promise<void>;

  // --- Slug-based helpers kept for the browse screens (Brand, Search, Picks).
  /** Total quantity of a dish across all its lines. */
  qtyOf: (slug: string) => number;
  inc: (slug: string) => Promise<CartResult>;
  dec: (slug: string) => Promise<CartResult>;
  /** Remove every line for a dish slug. */
  remove: (slug: string) => Promise<CartResult>;
};

const CartContext = createContext<CartValue | null>(null);

/** Pending brand-switch confirmation, resolved by the in-app ConfirmDialog. */
type BrandSwitchPrompt = {
  current: string;
  next: string;
  resolve: (proceed: boolean) => void;
};

export function CartProvider({children}: {children: React.ReactNode}) {
  const {token} = useAuth();
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Latest cart, readable inside callbacks without re-creating them.
  const cartRef = useRef<Cart>(cart);
  cartRef.current = cart;

  // Brand-switch confirmation, rendered as the app's ConfirmDialog (not the OS
  // alert) so it matches the Figma "Clear Cart" dialog.
  const [brandSwitch, setBrandSwitch] = useState<BrandSwitchPrompt | null>(null);

  const confirmBrandSwitch = useCallback(
    (current: string, next: string): Promise<boolean> =>
      new Promise<boolean>(resolve => {
        setBrandSwitch({current, next, resolve});
      }),
    [],
  );

  const settleBrandSwitch = useCallback(
    (proceed: boolean) => {
      brandSwitch?.resolve(proceed);
      setBrandSwitch(null);
    },
    [brandSwitch],
  );

  const refresh = useCallback(async () => {
    if (!token) {
      setCart(EMPTY_CART);
      return;
    }
    setLoading(true);
    try {
      setCart(await fetchCart());
      setError(null);
    } catch (e) {
      setError(apiErrorMessage(e, 'Could not load your cart'));
    } finally {
      setLoading(false);
    }
  }, [token]);

  // Load on sign-in; drop the cached cart on sign-out.
  useEffect(() => {
    if (!token) {
      setCart(EMPTY_CART);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchCart()
      .then(fresh => {
        if (!cancelled) {
          setCart(fresh);
          setError(null);
        }
      })
      .catch(e => {
        if (!cancelled) {
          setError(apiErrorMessage(e, 'Could not load your cart'));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  /**
   * Run a cart mutation, store the returned cart, and normalise failures.
   * `notify` surfaces failures as a toast — the browse "+" buttons fire these
   * without awaiting, so without it a failed add (offline / backend down) looks
   * like the button "did nothing".
   */
  const run = useCallback(
    async (op: () => Promise<Cart>, notify = false): Promise<CartResult> => {
      if (!token) {
        if (notify) {
          Toast.show({type: 'info', text1: 'Sign in to start an order.'});
        }
        return SIGNED_OUT;
      }
      setLoading(true);
      try {
        const next = await op();
        setCart(next);
        setError(null);
        return OK;
      } catch (e) {
        const message = apiErrorMessage(e, 'Something went wrong');
        console.log('[Cart] mutation FAILED →', message, e);
        setError(message);
        if (notify) {
          Toast.show({
            type: 'error',
            text1: "Couldn't update your cart",
            text2: message,
          });
        }
        return {ok: false, message};
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  const add = useCallback(
    async (item: MenuItem | AddToCartInput, qty = 1): Promise<CartResult> => {
      console.log('[Cart] add() called with', item, 'qty', qty);
      if (!token) {
        console.log('[Cart] add BLOCKED — no auth token (not signed in)');
        return SIGNED_OUT;
      }

      // Normalise both call shapes onto the API body.
      const isApiInput =
        'slug' in item ||
        'menu_item_id' in item ||
        'options' in item ||
        'addons' in item ||
        'special_instructions' in item ||
        'branch_key' in item;
      const input: AddToCartInput = isApiInput
        ? {qty, ...(item as AddToCartInput)}
        : {slug: (item as MenuItem).id, qty};
      console.log('[Cart] add → POST body', input);
      if (!input.slug && input.menu_item_id == null) {
        console.log('[Cart] add ABORT — no slug / menu_item_id on the item');
        return {ok: false, message: 'This dish is missing its menu id.'};
      }

      // The server clears the cart when the brand changes — confirm first.
      const current = cartRef.current;
      const incomingBrand: BrandKey | undefined =
        'brand' in item
          ? (item as MenuItem).brand
          : input.slug
          ? findItem(input.slug)?.brand
          : undefined;

      if (
        current.items.length > 0 &&
        current.brandKey &&
        incomingBrand &&
        incomingBrand !== current.brandKey
      ) {
        console.log(
          `[Cart] brand switch prompt: cart=${current.brandKey} incoming=${incomingBrand}`,
        );
        const proceed = await confirmBrandSwitch(current.brandKey, incomingBrand);
        if (!proceed) {
          console.log('[Cart] add CANCELLED — kept existing brand cart');
          return {ok: false, message: 'Cancelled'};
        }
      }

      // Quiet first attempt, so a "select a spice level" style rejection can be
      // auto-filled with defaults before we ever bother the user with a toast.
      let result = await run(() => addCartItem(input), false);

      if (
        !result.ok &&
        input.slug &&
        !input.options &&
        looksLikeModifierError(result.message)
      ) {
        console.log(
          '[Cart] add needs required modifiers — fetching defaults for',
          input.slug,
        );
        const opts = await fetchDishOptions(input.slug);
        const defaults = opts ? defaultRequiredOptions(opts.groups) : {};
        if (Object.keys(defaults).length) {
          console.log('[Cart] retrying add with default modifiers', defaults);
          result = await run(
            () => addCartItem({...input, options: defaults}),
            false,
          );
        }
      }

      if (!result.ok) {
        Toast.show({
          type: 'error',
          text1: "Couldn't add to cart",
          text2: result.message ?? 'Please try again.',
        });
      }
      console.log('[Cart] add result', result);
      return result;
    },
    [run, token],
  );

  const updateQty = useCallback(
    (itemId: number, qty: number) =>
      run(
        () => (qty <= 0 ? removeCartItem(itemId) : updateCartItem(itemId, {qty})),
        true,
      ),
    [run],
  );

  const removeLine = useCallback(
    (itemId: number) => run(() => removeCartItem(itemId), true),
    [run],
  );

  const clear = useCallback(() => run(() => apiClearCart()), [run]);

  const applyPromo = useCallback(
    (code: string) => run(() => applyCartPromo(code.trim())),
    [run],
  );

  const removePromo = useCallback(() => run(() => removeCartPromo()), [run]);

  // --- Slug helpers for the browse rails (they only know a dish slug) -------

  const qtyOf = useCallback(
    (slug: string) =>
      cart.items.reduce((n, l) => (l.slug === slug ? n + l.qty : n), 0),
    [cart.items],
  );

  const inc = useCallback(
    (slug: string): Promise<CartResult> => {
      const line = cartRef.current.items.find(l => l.slug === slug);
      return line ? updateQty(line.id, line.qty + 1) : add({slug, qty: 1});
    },
    [add, updateQty],
  );

  const dec = useCallback(
    (slug: string): Promise<CartResult> => {
      // Step down the last-added matching line so repeated taps drain one line
      // at a time rather than thinning every variant of the dish.
      const lines = cartRef.current.items.filter(l => l.slug === slug);
      const line = lines[lines.length - 1];
      if (!line) {
        return Promise.resolve(OK);
      }
      return updateQty(line.id, line.qty - 1);
    },
    [updateQty],
  );

  const remove = useCallback(
    async (slug: string): Promise<CartResult> => {
      const ids = cartRef.current.items
        .filter(l => l.slug === slug)
        .map(l => l.id);
      let last: CartResult = OK;
      for (const id of ids) {
        last = await removeLine(id);
      }
      return last;
    },
    [removeLine],
  );

  const value = useMemo<CartValue>(
    () => ({
      cart,
      lines: cart.items,
      count: cart.itemCount,
      subtotal: cart.subtotal,
      discount: cart.discount,
      serviceFee: cart.serviceFee,
      vat: cart.vat,
      total: cart.total,
      loading,
      error,
      add,
      updateQty,
      removeLine,
      clear,
      applyPromo,
      removePromo,
      refresh,
      qtyOf,
      inc,
      dec,
      remove,
    }),
    [
      cart,
      loading,
      error,
      add,
      updateQty,
      removeLine,
      clear,
      applyPromo,
      removePromo,
      refresh,
      qtyOf,
      inc,
      dec,
      remove,
    ],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <ConfirmDialog
        visible={!!brandSwitch}
        title="Start a new cart?"
        message={
          brandSwitch
            ? `Your cart has items from ${brandSwitch.current}. Adding a dish from ${brandSwitch.next} will empty it.`
            : ''
        }
        cancelLabel="Keep my cart"
        confirmLabel="Start new cart"
        onCancel={() => settleBrandSwitch(false)}
        onConfirm={() => settleBrandSwitch(true)}
      />
    </CartContext.Provider>
  );
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
