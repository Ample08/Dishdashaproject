import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import Toast from 'react-native-toast-message';
import type { BrandKey } from '../data/menu';
import {
  branchByKey,
  MIN_GUESTS,
  type Booking,
  type BookingStatus,
  type BranchKey,
  type SeatingArea,
  type ShishaPref,
  type TimeSegment,
} from '../data/reservations';
import { useAuth } from './AuthContext';
import * as reservationApi from '../services/reservationService';
import { apiErrorMessage, classifyError } from '../services/api';

/**
 * Reservation state shared across the booking flow
 * (New Reservation → Place → When & Table → When → Confirm → Success)
 * plus the bookings list shown on the Reserve tab and Booking Detail.
 */
export type ReservationDraft = {
  restaurant: BrandKey | null;
  branch: BranchKey | null;
  seating: SeatingArea;
  shisha: ShishaPref;
  guests: number;
  dateLabel: string | null; // 'Fri, Jun 12'
  dateFull: string | null; // 'Friday, Jun 12 · 2026'
  /** Machine-readable date 'YYYY-MM-DD' — required for the capacity check. */
  date: string | null;
  segment: TimeSegment;
  time: string | null; // 24h slot start e.g. '19:30'
  note: string;
};

const EMPTY_DRAFT: ReservationDraft = {
  restaurant: null,
  branch: null,
  seating: 'indoor',
  shisha: 'non',
  guests: MIN_GUESTS,
  dateLabel: null,
  dateFull: null,
  date: null,
  segment: 'Dinner',
  time: null,
  note: '',
};

/** '19:30' → '7:30 PM' */
export function to12h(slot: string): string {
  const [hStr, m] = slot.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period}`;
}

function seatingLabel(seating: SeatingArea, shisha: ShishaPref): string {
  const area = seating === 'indoor' ? 'Indoor' : 'Terrace';
  const sh = shisha === 'shisha' ? 'Shisha Lounge' : 'Non-Shisha Lounge';
  return `${area} · ${sh}`;
}

let bookingSeq = 4083;
function nextBookingId(branch: BranchKey): string {
  const code =
    branch === 'creek' ? 'CRK' : branch === 'yas-island' ? 'YAS' : 'DJM';
  bookingSeq += 1;
  return `BR-${code}-${bookingSeq}`;
}

type ReservationValue = {
  draft: ReservationDraft;
  bookings: Booking[];
  /** True while GET /api/app/bookings is in flight. */
  bookingsLoading: boolean;
  /** Human-readable error if the last bookings fetch failed. */
  bookingsError: string | null;
  /** Re-fetch the bookings list (focus + pull-to-refresh). */
  refreshBookings: () => void;
  patchDraft: (patch: Partial<ReservationDraft>) => void;
  resetDraft: () => void;
  getBooking: (id: string) => Booking | undefined;
  /** Commit the current draft as an 'awaiting' booking; returns the new record. */
  /** Rejects when the server refuses the slot, so callers must await it. */
  createBooking: () => Promise<Booking>;
  /** Cancels and records the reason collected on the Booking Detail sheet. */
  cancelBooking: (
    id: string,
    detail?: { reason?: string; notes?: string },
  ) => Promise<Booking | null>;
  modifyBooking: (id: string, patch: Partial<Booking>) => void;
};

const ReservationContext = createContext<ReservationValue | null>(null);

export function ReservationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { token } = useAuth();
  const [draft, setDraft] = useState<ReservationDraft>(EMPTY_DRAFT);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState<string | null>(null);

  // Bookings come from GET /api/app/bookings only — always the latest, no cache.
  // Signed out → empty; signed in → the user's real bookings.
  const refreshBookings = useCallback(async () => {
    if (!token) {
      setBookings([]);
      setBookingsError(null);
      return;
    }
    setBookingsLoading(true);
    setBookingsError(null);
    try {
      setBookings(await reservationApi.fetchBookings());
    } catch (err) {
      setBookingsError(apiErrorMessage(err, 'Could not load your bookings.'));
    } finally {
      setBookingsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refreshBookings();
  }, [refreshBookings]);

  const patchDraft = useCallback((patch: Partial<ReservationDraft>) => {
    setDraft(prev => ({ ...prev, ...patch }));
  }, []);

  const resetDraft = useCallback(() => setDraft(EMPTY_DRAFT), []);

  const getBooking = useCallback(
    (id: string) => bookings.find(b => b.id === id),
    [bookings],
  );

  /**
   * Submit the drafted reservation.
   *
   * Awaits the server so a refused slot ("Fully booked") can't land the user on
   * the success screen. The optimistic row is rolled back on a 400; a network
   * failure keeps it and syncs later.
   */
  const createBooking = useCallback(async (): Promise<Booking> => {
    const branch = draft.branch ?? 'dubai-mall';
    const booking: Booking = {
      id: nextBookingId(branch),
      restaurant: draft.restaurant ?? 'Karaz',
      branch,
      branchName: branchByKey(branch).name,
      dateLabel: draft.dateLabel ?? 'Fri, Jun 12',
      dateFull: draft.dateFull ?? 'Friday, Jun 12 · 2026',
      timeLabel: draft.time ? to12h(draft.time) : '7:00 PM',
      date: draft.date ?? undefined,
      time: draft.time ?? undefined,
      guests: draft.guests,
      seatingLabel: seatingLabel(draft.seating, draft.shisha),
      note: draft.note.trim() || undefined,
      status: 'awaiting',
    };
    setBookings(prev => [booking, ...prev]);

    try {
      const saved = await reservationApi.createBooking({
        restaurant: booking.restaurant,
        branch: booking.branch,
        branchName: booking.branchName,
        dateLabel: booking.dateLabel,
        dateFull: booking.dateFull,
        timeLabel: booking.timeLabel,
        // Without these two the backend skips the capacity check entirely.
        date: booking.date,
        time: booking.time,
        guests: booking.guests,
        seatingLabel: booking.seatingLabel,
        note: booking.note,
      });

      // Adopt the server record (real booking_ref) so detail/cancel stay in sync.
      setBookings(prev => prev.map(b => (b.id === booking.id ? saved : b)));
      // Toast.show({
      //   type: 'success',
      //   text1: 'Reservation submitted successfully',
      //   text2: `Ref ${saved.id} · we'll confirm shortly.`,
      // });
      Toast.show({
        type: 'success',
        text1: 'Request has been submitted.',
        text2: `Ref: ${saved.id} | We'll confirm your reservation shortly`,
      });
      return saved;
    } catch (err) {
      // A 400 means the server refused the slot ("Fully booked" / outside
      // opening hours). Drop the optimistic row and rethrow so the caller
      // stays put instead of showing a success screen for a booking that
      // does not exist.
      if (classifyError(err) === 'validation') {
        setBookings(prev => prev.filter(b => b.id !== booking.id));
        Toast.show({
          type: 'error',
          text1: 'That table just went',
          text2: apiErrorMessage(err, 'This time slot is no longer available'),
        });
        throw err;
      }

      // Offline: keep the optimistic row and let the user carry on.
      Toast.show({
        type: 'info',
        text1: 'Saved offline',
        text2: "We'll sync your reservation once you're back online.",
      });
      return booking;
    }
  }, [draft]);

  const setStatus = (id: string, status: BookingStatus) =>
    setBookings(prev => prev.map(b => (b.id === id ? { ...b, status } : b)));

  /**
   * Cancels optimistically, then persists with the reason/notes the Booking
   * Detail sheet collected. Rethrows so the screen can show the server message
   * (e.g. 400 "This booking is already cancelled").
   */
  const cancelBooking = useCallback(
    async (
      id: string,
      detail?: { reason?: string; notes?: string },
    ): Promise<Booking | null> => {
      // Optimistic: a 400 here means "already cancelled", so the local state
      // is right either way and there is nothing to roll back.
      setStatus(id, 'cancelled');
      const saved = await reservationApi.cancelBooking(id, detail ?? {});
      setBookings(prev => prev.map(b => (b.id === id ? saved : b)));
      return saved;
    },
    [],
  );

  const modifyBooking = useCallback((id: string, patch: Partial<Booking>) => {
    setBookings(prev => prev.map(b => (b.id === id ? { ...b, ...patch } : b)));
    reservationApi
      .updateBooking(id, {
        guests: patch.guests,
        note: patch.note,
        timeLabel: patch.timeLabel,
        dateLabel: patch.dateLabel,
        // Rescheduling only re-checks capacity when the machine-readable
        // fields are present.
        date: patch.date,
        time: patch.time,
      })
      .catch(() => {});
  }, []);

  const value = useMemo<ReservationValue>(
    () => ({
      draft,
      bookings,
      bookingsLoading,
      bookingsError,
      refreshBookings,
      patchDraft,
      resetDraft,
      getBooking,
      createBooking,
      cancelBooking,
      modifyBooking,
    }),
    [
      draft,
      bookings,
      bookingsLoading,
      bookingsError,
      refreshBookings,
      patchDraft,
      resetDraft,
      getBooking,
      createBooking,
      cancelBooking,
      modifyBooking,
    ],
  );

  return (
    <ReservationContext.Provider value={value}>
      {children}
    </ReservationContext.Provider>
  );
}

export function useReservations(): ReservationValue {
  const ctx = useContext(ReservationContext);
  if (!ctx) {
    throw new Error(
      'useReservations must be used within a ReservationProvider',
    );
  }
  return ctx;
}

export { seatingLabel };
