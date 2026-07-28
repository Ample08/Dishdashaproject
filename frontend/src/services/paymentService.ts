import {api, unwrap} from './api';
import type {BrandKey} from '../data/menu';
import type {ActiveOrder, OrderStatus} from '../state/OrderContext';

/**
 * Checkout — two server calls, in this order:
 *
 *  1. POST /api/app/orders with `{from_cart: true}` — the backend builds the
 *     order from the stored cart, applies the promo, recomputes the totals and
 *     empties the cart in the same transaction. The order comes back
 *     `payment_status: 'unpaid'`.
 *  2. POST /api/app/orders/{ref}/pay — charges it.
 *
 * The pay endpoint returns HTTP 200 for BOTH outcomes, so success must be read
 * from `paid`, never from the status code.
 *
 * Mock gateway (PAYMENT_PROVIDER=mock, the dev default):
 *  - any Luhn-valid card number succeeds
 *  - 4000000000000002 always declines
 *  - method 'cash' needs no card at all
 */

export type PaymentMethod = 'card' | 'cash' | 'apple_pay' | 'google_pay';

type ApiOrderItem = {
  slug: string | null;
  name: string;
  qty: number;
  price: number | string;
};

type ApiOrder = {
  order_ref: string;
  brand_key: BrandKey;
  branch: string | null;
  item_count: number;
  subtotal: number | string;
  discount?: number | string | null;
  service_fee: number | string;
  vat: number | string;
  total: number | string;
  payment_method?: string | null;
  payment_status?: string | null;
  status: OrderStatus;
  items: ApiOrderItem[];
};

/** The placed order: the shared ActiveOrder shape plus the checkout extras. */
export type PlacedOrder = ActiveOrder & {
  subtotal: number;
  discount: number;
  serviceFee: number;
  vat: number;
  paymentStatus: string;
};

function mapOrder(a: ApiOrder): PlacedOrder {
  return {
    id: a.order_ref,
    brand: a.brand_key,
    branch: a.branch ?? '',
    itemCount: a.item_count,
    total: Number(a.total ?? 0),
    subtotal: Number(a.subtotal ?? 0),
    discount: Number(a.discount ?? 0),
    serviceFee: Number(a.service_fee ?? 0),
    vat: Number(a.vat ?? 0),
    paymentStatus: a.payment_status ?? 'unpaid',
    items: (a.items ?? []).map(i => ({
      name: i.name,
      qty: i.qty,
      price: Number(i.price),
    })),
    status: a.status,
  };
}

/** Step 1 — build the order from the server-side cart. */
export async function createOrderFromCart(input: {
  branch?: string;
  paymentMethod?: string;
}): Promise<PlacedOrder> {
  const res = await api.post('/api/app/orders', {
    from_cart: true,
    branch: input.branch,
    paymentMethod: input.paymentMethod,
  });
  return mapOrder(unwrap<ApiOrder>(res));
}

export type CardDetails = {
  number: string;
  expiry: string;
  cvv: string;
  name: string;
};

type ApiPaymentResult = {
  order_ref: string;
  payment_status: 'paid' | 'failed';
  paid: boolean;
  failure_reason?: string | null;
};

export type PaymentResult = {
  orderRef: string;
  paid: boolean;
  paymentStatus: 'paid' | 'failed';
  failureReason: string | null;
};

/**
 * Step 2 — charge the order. Resolves for a DECLINE too; always check `paid`
 * before treating the checkout as successful.
 */
export async function payOrder(
  ref: string,
  input: {method: PaymentMethod; card?: CardDetails},
): Promise<PaymentResult> {
  const res = await api.post(`/api/app/orders/${ref}/pay`, {
    method: input.method,
    ...(input.card ? {card: input.card} : {}),
  });
  const data = unwrap<ApiPaymentResult>(res);
  return {
    orderRef: data.order_ref ?? ref,
    paid: !!data.paid,
    paymentStatus: data.payment_status ?? (data.paid ? 'paid' : 'failed'),
    failureReason: data.failure_reason ?? null,
  };
}
