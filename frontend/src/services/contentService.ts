import {useCallback, useEffect, useState} from 'react';
import {api, apiErrorMessage, unwrap} from './api';
import {env} from '../config/env';

/**
 * Admin-managed marketing / catalogue content.
 *
 * Everything in here used to be hardcoded in `src/data/*` or inline in the
 * screens. The backend now owns it, so these are thin typed wrappers over the
 * public (api-key only) content endpoints:
 *
 *   GET /api/app/loyalty/tiers
 *   GET /api/app/loyalty/earn-ways
 *   GET /api/app/promotions?brand=
 *   GET /api/app/delivery-partners?brand=
 *   GET /api/app/catering/content
 */

// ─── Types ────────────────────────────────────────────────────────────────

export type LoyaltyTier = {
  id: number;
  tier_key: string;
  name: string;
  min_points: number;
  color: string | null;
  icon_key: string | null;
  description: string | null;
  benefits: string[];
  sort_order: number;
  is_active: boolean;
};

export type EarnWay = {
  id: number;
  earn_key: string;
  title: string;
  description: string | null;
  points: number;
  icon_key: string | null;
  cta_text: string | null;
  cta_destination: string | null;
  sort_order: number;
  is_active: boolean;
};

export type Promotion = {
  id: number;
  promo_key: string;
  title: string;
  description: string | null;
  /** Server-relative, e.g. '/uploads/images/abc.png'. Use {@link assetUrl}. */
  image_url: string | null;
  background_color: string | null;
  cta_text: string | null;
  cta_destination: string | null;
  brand_key: string | null;
  start_date: string | null;
  end_date: string | null;
  sort_order: number;
  is_active: boolean;
};

export type DeliveryPartner = {
  id: number;
  partner_key: string;
  name: string;
  /** Server-relative, e.g. '/uploads/images/talabat.png'. Use {@link assetUrl}. */
  logo_url: string | null;
  deep_link: string | null;
  web_url: string | null;
  brand_key: string | null;
  sort_order: number;
  is_active: boolean;
};

export type CateringTestimonial = {
  name: string;
  quote: string;
  rating: number;
};

export type CateringFaq = {q: string; a: string};

export type CateringContent = {
  description: string;
  rating: number | null;
  rating_count: string | null;
  /** Server-relative paths. Use {@link assetUrl}. */
  images: string[];
  features: string[];
  testimonials: CateringTestimonial[];
  faqs: CateringFaq[];
};

// ─── Helpers ──────────────────────────────────────────────────────────────

/**
 * Turn a server-relative upload path into an absolute URL for `<Image
 * source={{uri}} />`. Absolute URLs and data URIs pass through untouched;
 * empty/null returns undefined so callers can fall back to a bundled asset.
 */
export function assetUrl(path: string | null | undefined): string | undefined {
  if (!path) {
    return undefined;
  }
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:')) {
    return path;
  }
  const base = env.apiBaseUrl.replace(/\/+$/, '');
  return `${base}${path.startsWith('/') ? '' : '/'}${path}`;
}

/**
 * The dine-in discount for a tier, pulled out of its admin-written benefit
 * lines (e.g. "10% off every order" → "10% OFF"). Null when the tier has no
 * percentage perk.
 */
export function tierPerk(tier: LoyaltyTier | null | undefined): string | null {
  for (const line of tier?.benefits ?? []) {
    const match = line.match(/(\d+)\s*%/);
    if (match) {
      return `${match[1]}% OFF`;
    }
  }
  return null;
}

/** Backend list/JSON fields can arrive as a JSON-encoded string; normalize. */
function toArray<T>(raw: T[] | string | null | undefined): T[] {
  if (Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function bySortOrder<T extends {sort_order?: number}>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

// ─── Fetchers ─────────────────────────────────────────────────────────────

/** Membership tiers (thresholds + benefits), ascending by threshold. */
export async function fetchTiers(): Promise<LoyaltyTier[]> {
  const res = await api.get('/api/app/loyalty/tiers');
  const rows = unwrap<LoyaltyTier[]>(res) ?? [];
  return bySortOrder(
    rows.map(t => ({...t, benefits: toArray<string>(t.benefits)})),
  );
}

/** "Ways to earn points" cards / marquee copy. */
export async function fetchEarnWays(): Promise<EarnWay[]> {
  const res = await api.get('/api/app/loyalty/earn-ways');
  return bySortOrder(unwrap<EarnWay[]>(res) ?? []);
}

/** Home promo banners. Only banners inside their schedule are returned. */
export async function fetchPromotions(brand?: string): Promise<Promotion[]> {
  const res = await api.get('/api/app/promotions', {
    params: brand ? {brand} : undefined,
  });
  return bySortOrder(unwrap<Promotion[]>(res) ?? []);
}

/** Third-party delivery apps for the "Prefer delivery?" modal. */
export async function fetchDeliveryPartners(
  brand?: string,
): Promise<DeliveryPartner[]> {
  const res = await api.get('/api/app/delivery-partners', {
    params: brand ? {brand} : undefined,
  });
  return bySortOrder(unwrap<DeliveryPartner[]>(res) ?? []);
}

/** Catering marketing content (features, testimonials, rating, FAQs). */
export async function fetchCateringContent(): Promise<CateringContent> {
  const res = await api.get('/api/app/catering/content');
  const raw = unwrap<CateringContent>(res) ?? ({} as CateringContent);
  return {
    description: raw.description ?? '',
    rating: raw.rating ?? null,
    rating_count: raw.rating_count ?? null,
    images: toArray<string>(raw.images),
    features: toArray<string>(raw.features),
    testimonials: toArray<CateringTestimonial>(raw.testimonials),
    faqs: toArray<CateringFaq>(raw.faqs),
  };
}

// ─── Loading-state hook ───────────────────────────────────────────────────

export type RemoteState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
};

/**
 * Minimal fetch-with-loading/error/retry hook shared by every content
 * consumer, so each screen gets the same loading / error-with-retry / empty
 * behaviour without repeating the same twenty lines.
 *
 * `enabled` defers the request (e.g. until a modal is actually opened).
 */
export function useRemote<T>(
  fetcher: () => Promise<T>,
  deps: ReadonlyArray<unknown> = [],
  enabled = true,
): RemoteState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  // The fetcher is intentionally not a dep — callers pass inline closures.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fetcher, deps);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    run()
      .then(result => {
        if (!cancelled) {
          setData(result);
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(apiErrorMessage(err, 'Could not load this right now.'));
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
  }, [run, enabled, nonce]);

  const reload = useCallback(() => setNonce(n => n + 1), []);

  return {data, loading, error, reload};
}
