import {api, unwrap} from './api';
import {
  EXPERIENCES,
  POINT_HISTORY,
  type Experience,
  type LoyaltyBooking,
  type PointEntry,
  type Voucher,
} from '../data/loyalty';
import type {LoyaltyTier} from './contentService';
import type {BrandKey} from '../data/menu';

/** Local photo per experience key (the API doesn't ship images). */
const EXP_PHOTOS: Record<string, ReturnType<typeof require>> = {
  'x-chefs-table': require('../assets/reservations/branch-dubai-mall.jpg'),
  'x-private-dining': require('../assets/reservations/branch-yas-island.jpg'),
  'x-weekend-special': require('../assets/reservations/branch-creek.jpg'),
};
const DEFAULT_EXP_PHOTO = require('../assets/reservations/branch-dubai-mall.jpg');

/** Backend list fields can arrive as a JSON string; normalize to string[]. */
function toList(raw: string[] | string | null | undefined): string[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  return [];
}

type ApiVoucher = {
  id: string; // == voucher_key
  kind: Voucher['kind'];
  label: string;
  title: string;
  discount: string;
  scope: string;
  sub: string;
  action: string;
  status: Voucher['status'];
  code: string;
  guests: number | null;
};

type ApiExperience = {
  exp_key: string;
  brand: string | null;
  title: string | null;
  location: string | null;
  description: string | null;
  pts: number | string | null;
  value: string | null;
  tags: string[] | string | null;
  eligible: boolean | null;
  need_more: number | null;
};

type ApiPointEntry = {
  id: string;
  title: string;
  sub: string;
  delta: number;
  icon: string;
};

function mapVoucher(a: ApiVoucher): Voucher {
  return {
    id: a.id,
    kind: a.kind,
    label: a.label,
    title: a.title,
    discount: a.discount,
    scope: a.scope,
    sub: a.sub,
    action: a.action,
    status: a.status,
    code: a.code,
    guests: a.guests ?? undefined,
  };
}

/**
 * GET /api/app/loyalty/summary — balance **and** the resolved tier.
 * Tiers come from the admin-managed `loyalty_tiers` table, so the app no
 * longer derives them from a hardcoded threshold table.
 */
export type LoyaltySummary = {
  points: number;
  tier: LoyaltyTier | null;
  next_tier: LoyaltyTier | null;
  points_to_next: number;
  /** 0–100 within the current tier band. */
  progress_pct: number;
};

export async function fetchSummary(): Promise<LoyaltySummary> {
  const res = await api.get('/api/app/loyalty/summary');
  const raw = unwrap<Partial<LoyaltySummary>>(res) ?? {};
  return {
    points: Number(raw.points ?? 0),
    tier: raw.tier ?? null,
    next_tier: raw.next_tier ?? null,
    points_to_next: Number(raw.points_to_next ?? 0),
    progress_pct: Number(raw.progress_pct ?? 0),
  };
}

export async function fetchVouchers(): Promise<Voucher[]> {
  const res = await api.get('/api/app/loyalty/vouchers');
  return unwrap<ApiVoucher[]>(res).map(mapVoucher);
}

export async function claimVoucher(key: string): Promise<Voucher> {
  const res = await api.post(`/api/app/loyalty/vouchers/${key}/claim`);
  return mapVoucher(unwrap<ApiVoucher>(res));
}

export async function redeemVoucher(key: string): Promise<Voucher> {
  const res = await api.post(`/api/app/loyalty/vouchers/${key}/redeem`);
  return mapVoucher(unwrap<ApiVoucher>(res));
}

export async function generateCelebration(guests: number): Promise<Voucher> {
  const res = await api.post('/api/app/loyalty/celebration', {guests});
  return mapVoucher(unwrap<ApiVoucher>(res));
}

/** Refresh the bundled point-history list in place (keeps local icons). */
export async function hydratePointHistory(): Promise<boolean> {
  try {
    const res = await api.get('/api/app/loyalty/point-history');
    const rows = unwrap<ApiPointEntry[]>(res);
    if (rows.length) {
      POINT_HISTORY.splice(
        0,
        POINT_HISTORY.length,
        ...rows.map(r => ({
          id: r.id,
          title: r.title,
          sub: r.sub,
          delta: r.delta,
          icon: r.icon,
        })),
      );
    }
    return true;
  } catch {
    return false;
  }
}

export async function fetchLoyaltyBookings(): Promise<LoyaltyBooking[]> {
  const res = await api.get('/api/app/loyalty/bookings');
  return unwrap<LoyaltyBooking[]>(res);
}

/** Full experiences catalogue straight from the API (all brands). */
export async function fetchExperiences(): Promise<Experience[]> {
  const res = await api.get('/api/app/loyalty/experiences');
  return unwrap<ApiExperience[]>(res).map(r => ({
    id: r.exp_key,
    brand: (r.brand ?? 'Karaz') as BrandKey,
    title: r.title ?? 'Experience',
    location: r.location ?? '',
    desc: r.description ?? '',
    pts: Number(r.pts ?? 0),
    value: r.value ?? '',
    tags: toList(r.tags),
    eligible: r.eligible ?? false,
    needMore: r.need_more ?? undefined,
    photo: EXP_PHOTOS[r.exp_key] ?? DEFAULT_EXP_PHOTO,
  }));
}

/** Full point-history transaction list from the API. */
export async function fetchPointHistory(): Promise<PointEntry[]> {
  const res = await api.get('/api/app/loyalty/point-history');
  return unwrap<ApiPointEntry[]>(res).map(r => ({
    id: r.id,
    title: r.title,
    sub: r.sub,
    delta: r.delta,
    icon: r.icon,
  }));
}

/** One bookable slot for an experience on a given date. */
export type ExperienceSlot = {
  time: string; // '18:00' — what the book endpoint expects
  label: string; // display copy, e.g. '6:00 PM'
  available: boolean;
  capacity: number;
  remaining: number;
  reason: string | null; // 'Fully booked' etc. when unavailable
};

export type ExperienceAvailability = {
  exp_key: string;
  title: string;
  active: boolean;
  date: string; // 'YYYY-MM-DD'
  guests: number;
  /** False when the experience simply isn't offered on that date. */
  open_on_date: boolean;
  /** Weekday short names the experience runs on, e.g. ['Fri','Sat']. */
  days: string[];
  min_party: number | null;
  max_party: number | null;
  party_size_required: boolean;
  slots: ExperienceSlot[];
};

/**
 * GET /api/app/loyalty/experiences/{key}/availability?date=&guests=
 * Drives the Experience Detail date/time pickers — booking a slot that came
 * back unavailable is rejected with a 400 by the book endpoint.
 */
export async function fetchExperienceAvailability(
  key: string,
  date: string,
  guests = 1,
): Promise<ExperienceAvailability> {
  const res = await api.get(
    `/api/app/loyalty/experiences/${key}/availability`,
    {params: {date, guests}},
  );
  const raw = unwrap<Partial<ExperienceAvailability>>(res) ?? {};
  return {
    exp_key: raw.exp_key ?? key,
    title: raw.title ?? '',
    active: raw.active ?? true,
    date: raw.date ?? date,
    guests: Number(raw.guests ?? guests),
    open_on_date: raw.open_on_date ?? false,
    days: Array.isArray(raw.days) ? raw.days : [],
    min_party: raw.min_party ?? null,
    max_party: raw.max_party ?? null,
    party_size_required: raw.party_size_required ?? false,
    slots: Array.isArray(raw.slots) ? raw.slots : [],
  };
}

export type BookExperienceInput = {
  /** 'YYYY-MM-DD' — required for the server-side slot capacity check. */
  date?: string;
  /** 'HH:mm' as returned by /availability. */
  time?: string;
  guests?: number;
  dateLabel?: string;
  inDays?: number;
  /**
   * Display-only copies of the picked slot, kept so the confirmation and
   * detail screens can show the exact date/time the member chose even when the
   * booking response omits them. The backend ignores these extra fields.
   */
  dateDisplay?: string; // 'Sat 6 Jun 2026'
  timeLabel?: string; // '7:30 PM'
};

/**
 * POST /api/app/loyalty/experiences/{key}/book.
 * Rejects with 400 when the balance is short, the slot is full or not
 * offered, or the experience is inactive — the axios error is left to
 * propagate so callers can surface the server's message.
 */
export async function bookExperience(
  key: string,
  payload?: BookExperienceInput,
): Promise<LoyaltyBooking> {
  const res = await api.post(`/api/app/loyalty/experiences/${key}/book`, payload ?? {});
  return unwrap<LoyaltyBooking>(res);
}

/** Refresh the bundled experiences catalog text in place (keeps local photos). */
export async function hydrateExperiences(): Promise<boolean> {
  try {
    const res = await api.get('/api/app/loyalty/experiences');
    const rows = unwrap<ApiExperience[]>(res);
    rows.forEach(r => {
      const target = EXPERIENCES.find(e => e.id === r.exp_key);
      if (!target) return;
      target.title = r.title ?? target.title;
      target.location = r.location ?? target.location ?? '';
      target.desc = r.description ?? target.desc ?? '';
      target.pts = Number(r.pts ?? target.pts);
      target.value = r.value ?? target.value ?? '';
      target.tags = toList(r.tags).length ? toList(r.tags) : target.tags;
      target.eligible = r.eligible ?? target.eligible;
      target.needMore = r.need_more ?? undefined;
    });
    return true;
  } catch {
    return false;
  }
}
