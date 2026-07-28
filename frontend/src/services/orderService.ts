import {api, unwrap} from './api';
import type {BrandKey} from '../data/menu';
import type {ActiveOrder, OrderStatus} from '../state/OrderContext';

type ApiOrderItem = {slug: string | null; name: string; qty: number; price: number | string};

type ApiOrder = {
  order_ref: string;
  brand_key: BrandKey;
  branch: string | null;
  item_count: number;
  total: number | string;
  status: OrderStatus;
  items: ApiOrderItem[];
};

export type CreateOrderInput = {
  brand: BrandKey;
  branch?: string;
  paymentMethod?: string;
  items: {slug?: string; name: string; qty: number; price: number}[];
};

function mapOrder(a: ApiOrder): ActiveOrder {
  return {
    id: a.order_ref,
    brand: a.brand_key,
    branch: a.branch ?? '',
    itemCount: a.item_count,
    total: Number(a.total),
    items: a.items.map(i => ({
      name: i.name,
      qty: i.qty,
      price: Number(i.price),
    })),
    status: a.status,
  };
}

type ApiPayment = {
  payment_ref: string;
  provider: string | null;
  method: string | null;
  amount: number | string;
  currency: string | null;
  status: string;
  card_brand: string | null;
  card_last4: string | null;
  failure_reason: string | null;
  paid_at: string | null;
};

export type OrderPayment = {
  ref: string;
  provider?: string;
  method?: string;
  amount: number;
  currency: string;
  status: string;
  cardBrand?: string;
  cardLast4?: string;
  failureReason?: string;
  paidAt?: string;
};

/**
 * GET /api/app/orders/{ref}/payments — payment attempts for an order (newest
 * first). Used to show the paid/failed state and card details on the receipt.
 * Empty array on failure so the caller can just hide the section.
 */
export async function fetchOrderPayments(ref: string): Promise<OrderPayment[]> {
  try {
    const res = await api.get(`/api/app/orders/${ref}/payments`);
    return unwrap<ApiPayment[]>(res).map(p => ({
      ref: p.payment_ref,
      provider: p.provider ?? undefined,
      method: p.method ?? undefined,
      amount: Number(p.amount),
      currency: p.currency ?? 'AED',
      status: p.status,
      cardBrand: p.card_brand ?? undefined,
      cardLast4: p.card_last4 ?? undefined,
      failureReason: p.failure_reason ?? undefined,
      paidAt: p.paid_at ?? undefined,
    }));
  } catch {
    return [];
  }
}

/** GET /api/app/orders — my order history (paginated; newest first). */
export async function fetchOrders(): Promise<ActiveOrder[]> {
  const res = await api.get('/api/app/orders', {params: {limit: 50}});
  return unwrap<ApiOrder[]>(res).map(mapOrder);
}

export async function createOrder(input: CreateOrderInput): Promise<ActiveOrder> {
  const res = await api.post('/api/app/orders', input);
  return mapOrder(unwrap<ApiOrder>(res));
}

/** Latest not-yet-picked-up order, or null. Used to poll live status. */
export async function fetchActiveOrder(): Promise<ActiveOrder | null> {
  const res = await api.get('/api/app/orders/active');
  const data = unwrap<ApiOrder | null>(res);
  return data ? mapOrder(data) : null;
}

export async function fetchOrder(ref: string): Promise<ActiveOrder> {
  const res = await api.get(`/api/app/orders/${ref}`);
  return mapOrder(unwrap<ApiOrder>(res));
}
