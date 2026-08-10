import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  type Experience,
  type LoyaltyBooking,
  type PointEntry,
  type Tier,
  type Voucher,
} from '../data/loyalty';
import Toast from 'react-native-toast-message';
import {useAuth} from './AuthContext';
import {apiErrorMessage} from '../services/api';
import * as loyaltyApi from '../services/loyaltyService';
import {fetchTiers, tierPerk, type LoyaltyTier} from '../services/contentService';

/** Adapt an API tier to the view-model the loyalty UI components expect. */
function toViewTier(tier: LoyaltyTier | null): Tier {
  if (!tier) {
    return {key: 'taste', name: 'Member', color: '#E5B870', min: 0, perk: null};
  }
  return {
    key: tier.tier_key,
    name: tier.name,
    color: tier.color ?? '#E5B870',
    min: tier.min_points,
    perk: tierPerk(tier),
  };
}

/**
 * Loyalty state — points/tier, vouchers and the celebration generator.
 * Points, tier, thresholds and progress all come from
 * `GET /api/app/loyalty/summary` + `/tiers`; nothing is derived locally.
 */
type LoyaltyValue = {
  points: number;
  /** Current tier as a view-model (adapted from the API tier). */
  tier: Tier;
  next: Tier | null;
  /** 0–1 within the current tier band (from the server's progress_pct). */
  progress: number;
  /** Raw API tier for the current member, null until the summary lands. */
  apiTier: LoyaltyTier | null;
  apiNextTier: LoyaltyTier | null;
  pointsToNext: number;
  /** 0–100, straight from the server. */
  progressPct: number;
  /** Full admin-managed tier ladder (GET /loyalty/tiers). */
  tiers: LoyaltyTier[];
  tiersLoading: boolean;
  tiersError: string | null;
  summaryError: string | null;
  /** Re-fetch the tier ladder + the member's summary (retry affordance). */
  refreshTiers: () => void;
  vouchers: Voucher[];
  /** Whether the first-time tier coach mark has been dismissed this session. */
  coachSeen: boolean;
  dismissCoach: () => void;
  getVoucher: (id: string) => Voucher | undefined;
  claimVoucher: (id: string) => void;
  /** Mark a voucher as used (redeemed) — moves it to the "Used" tab. */
  redeemVoucher: (id: string) => void;
  /** Generate the celebration code for a given party size via the API; null on failure. */
  generateCelebration: (guests: number) => Promise<Voucher | null>;
  /** Full experiences catalogue from the API (all brands). */
  experiences: Experience[];
  /** Point-history transactions from the API. */
  pointHistory: PointEntry[];
  /** Experience bookings made with points (Loyalty Bookings screen). */
  loyaltyBookings: LoyaltyBooking[];
  /** True once loyalty lists have been fetched at least once. */
  loaded: boolean;
  /** The booking created by the most recent {@link bookExperience} call. */
  lastBooking: LoyaltyBooking | null;
  getExperience: (id: string) => Experience | undefined;
  /**
   * Book an experience by id for a specific slot. Deducts points optimistically,
   * persists to the backend, and rolls back on failure. The backend rejects
   * with 400 for insufficient points / full slot / slot not offered / inactive
   * experience — that message is returned so the screen can surface it.
   */
  bookExperience: (
    experienceId: string,
    slot?: loyaltyApi.BookExperienceInput,
  ) => Promise<{ok: boolean; message?: string}>;
};

const LoyaltyContext = createContext<LoyaltyValue | null>(null);

export function LoyaltyProvider({children}: {children: React.ReactNode}) {
  const {token} = useAuth();
  // Real API data only — no static seed (0 / empty until the API responds).
  const [points, setPoints] = useState(0);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [pointHistory, setPointHistory] = useState<PointEntry[]>([]);
  const [loyaltyBookings, setLoyaltyBookings] = useState<LoyaltyBooking[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [coachSeen, setCoachSeen] = useState(false);
  const [lastBooking, setLastBooking] = useState<LoyaltyBooking | null>(null);

  // Tier state — all server-owned (no client-side threshold table).
  const [tiers, setTiers] = useState<LoyaltyTier[]>([]);
  const [tiersLoading, setTiersLoading] = useState(true);
  const [tiersError, setTiersError] = useState<string | null>(null);
  const [apiTier, setApiTier] = useState<LoyaltyTier | null>(null);
  const [apiNextTier, setApiNextTier] = useState<LoyaltyTier | null>(null);
  const [pointsToNext, setPointsToNext] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [tierNonce, setTierNonce] = useState(0);

  const refreshTiers = useCallback(() => setTierNonce(n => n + 1), []);

  // The tier ladder is public content (api-key only) — load it regardless of
  // sign-in state so the Membership Tiers screen works signed out too.
  useEffect(() => {
    let cancelled = false;
    setTiersLoading(true);
    setTiersError(null);
    fetchTiers()
      .then(list => {
        if (!cancelled) setTiers(list);
      })
      .catch(err => {
        if (!cancelled) {
          setTiersError(apiErrorMessage(err, 'Could not load membership tiers.'));
        }
      })
      .finally(() => {
        if (!cancelled) setTiersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tierNonce]);

  // Hydrate all loyalty data from the API once signed in. Signed out → empty.
  useEffect(() => {
    if (!token) {
      setPoints(0);
      setVouchers([]);
      setExperiences([]);
      setPointHistory([]);
      setLoyaltyBookings([]);
      setApiTier(null);
      setApiNextTier(null);
      setPointsToNext(0);
      setProgressPct(0);
      setSummaryError(null);
      setLastBooking(null);
      setLoaded(false);
      return;
    }
    let cancelled = false;
    setSummaryError(null);
    loyaltyApi
      .fetchSummary()
      .then(s => {
        if (cancelled) return;
        setPoints(s.points);
        setApiTier(s.tier);
        setApiNextTier(s.next_tier);
        setPointsToNext(s.points_to_next);
        setProgressPct(s.progress_pct);
      })
      .catch(err => {
        if (!cancelled) {
          setSummaryError(apiErrorMessage(err, 'Could not load your points.'));
        }
      });
    loyaltyApi
      .fetchVouchers()
      .then(list => {
        if (!cancelled) setVouchers(list);
      })
      .catch(() => {});
    loyaltyApi
      .fetchExperiences()
      .then(list => {
        if (!cancelled) setExperiences(list);
      })
      .catch(() => {});
    loyaltyApi
      .fetchPointHistory()
      .then(list => {
        if (!cancelled) setPointHistory(list);
      })
      .catch(() => {});
    loyaltyApi
      .fetchLoyaltyBookings()
      .then(list => {
        if (!cancelled) setLoyaltyBookings(list);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token, tierNonce]);

  const dismissCoach = useCallback(() => setCoachSeen(true), []);

  const getVoucher = useCallback(
    (id: string) => vouchers.find(v => v.id === id),
    [vouchers],
  );

  const claimVoucher = useCallback((id: string) => {
    setVouchers(prev =>
      prev.map(v => (v.id === id ? {...v, status: 'claimed'} : v)),
    );
    loyaltyApi.claimVoucher(id).catch(() => {});
  }, []);

  const redeemVoucher = useCallback((id: string) => {
    setVouchers(prev =>
      prev.map(v => (v.id === id ? {...v, status: 'used'} : v)),
    );
    loyaltyApi.redeemVoucher(id).catch(() => {});
  }, []);

  const generateCelebration = useCallback(
    async (guests: number): Promise<Voucher | null> => {
      try {
        const saved = await loyaltyApi.generateCelebration(guests);
        // Insert or replace the celebration voucher with the server record
        // (real code from the backend).
        setVouchers(prev => {
          const exists = prev.some(v => v.id === saved.id);
          return exists
            ? prev.map(v => (v.id === saved.id ? saved : v))
            : [saved, ...prev];
        });
        return saved;
      } catch {
        Toast.show({
          type: 'error',
          text1: 'Could not generate voucher',
          text2: 'Please try again.',
        });
        return null;
      }
    },
    [],
  );

  const getExperience = useCallback(
    (id: string) => experiences.find(e => e.id === id),
    [experiences],
  );

  const bookExperience = useCallback(
    async (
      experienceId: string,
      slot?: loyaltyApi.BookExperienceInput,
    ): Promise<{ok: boolean; message?: string}> => {
      const exp = experiences.find(e => e.id === experienceId);
      if (!exp) return {ok: false, message: 'Experience unavailable.'};

      // SRS §11.3 — local pre-check for instant feedback. The backend
      // re-validates points, slot capacity and availability and is the
      // authority; its 400 message is surfaced below.
      if (points < exp.pts) {
        const message = `You need ${(exp.pts - points).toLocaleString()} more points to book this.`;
        Toast.show({type: 'info', text1: 'Not enough points', text2: message});
        return {ok: false, message};
      }

      const guests = slot?.guests ?? 2;

      // Optimistic: add the booking + deduct points locally, then persist.
      // Display fields come from the slot the member actually picked + the
      // experience — never placeholders. Booking ID stays empty until the
      // server assigns a real code (the detail screen hides it when blank).
      const optimistic: LoyaltyBooking = {
        id: `lb-local-${experienceId}`,
        bookingId: '',
        brand: exp.brand,
        title: exp.title,
        dateLabel: slot?.dateLabel ?? '',
        date: slot?.dateDisplay ?? '',
        time: slot?.timeLabel ?? '',
        location: exp.location,
        address: exp.location,
        guests,
        points: exp.pts,
        inDays: slot?.inDays ?? 0,
        status: 'upcoming',
      };
      setLoyaltyBookings(prev => [optimistic, ...prev]);
      setPoints(prev => Math.max(0, prev - exp.pts));

      try {
        const saved = await loyaltyApi.bookExperience(experienceId, slot);
        // The booking response can omit display fields (separated date/time,
        // guests, points). Keep the values the member chose for those, and take
        // the server's identifiers (booking code, status, id) where present.
        const merged: LoyaltyBooking = {
          ...saved,
          id: saved.id || optimistic.id,
          bookingId: saved.bookingId || '',
          brand: saved.brand || exp.brand,
          title: saved.title || exp.title,
          location: saved.location || exp.location,
          address: saved.address || exp.location,
          dateLabel: optimistic.dateLabel || saved.dateLabel || '',
          date: optimistic.date || saved.date || '',
          time: optimistic.time || saved.time || '',
          guests: guests || saved.guests,
          points: exp.pts || saved.points,
          inDays: saved.inDays ?? optimistic.inDays,
          status: saved.status || 'upcoming',
        };
        setLoyaltyBookings(prev =>
          prev.map(b => (b.id === optimistic.id ? merged : b)),
        );
        setLastBooking(merged);
        // Points/tier moved server-side — pull the authoritative balance back.
        loyaltyApi
          .fetchSummary()
          .then(s => {
            setPoints(s.points);
            setApiTier(s.tier);
            setApiNextTier(s.next_tier);
            setPointsToNext(s.points_to_next);
            setProgressPct(s.progress_pct);
          })
          .catch(() => {});
        Toast.show({
          type: 'success',
          text1: 'Experience booked',
          text2: `${exp.pts.toLocaleString()} points redeemed.`,
        });
        return {ok: true};
      } catch (error) {
        // SRS §11.2 step 7 — full rollback, no points deducted.
        setLoyaltyBookings(prev => prev.filter(b => b.id !== optimistic.id));
        setPoints(prev => prev + exp.pts);
        // 400 = not enough points / slot full / slot not offered / inactive.
        const message = apiErrorMessage(
          error,
          'No points were deducted. Please try again.',
        );
        Toast.show({type: 'error', text1: 'Booking failed', text2: message});
        return {ok: false, message};
      }
    },
    [points, experiences],
  );

  const value = useMemo<LoyaltyValue>(
    () => ({
      points,
      tier: toViewTier(apiTier),
      next: apiNextTier ? toViewTier(apiNextTier) : null,
      progress: Math.min(1, Math.max(0, progressPct / 100)),
      apiTier,
      apiNextTier,
      pointsToNext,
      progressPct,
      tiers,
      tiersLoading,
      tiersError,
      summaryError,
      refreshTiers,
      vouchers,
      coachSeen,
      dismissCoach,
      getVoucher,
      claimVoucher,
      redeemVoucher,
      generateCelebration,
      experiences,
      pointHistory,
      loyaltyBookings,
      loaded,
      lastBooking,
      getExperience,
      bookExperience,
    }),
    [
      points,
      apiTier,
      apiNextTier,
      pointsToNext,
      progressPct,
      tiers,
      tiersLoading,
      tiersError,
      summaryError,
      refreshTiers,
      vouchers,
      coachSeen,
      dismissCoach,
      getVoucher,
      claimVoucher,
      redeemVoucher,
      generateCelebration,
      experiences,
      pointHistory,
      loyaltyBookings,
      loaded,
      lastBooking,
      getExperience,
      bookExperience,
    ],
  );

  return (
    <LoyaltyContext.Provider value={value}>{children}</LoyaltyContext.Provider>
  );
}

export function useLoyalty(): LoyaltyValue {
  const ctx = useContext(LoyaltyContext);
  if (!ctx) {
    throw new Error('useLoyalty must be used within a LoyaltyProvider');
  }
  return ctx;
}
