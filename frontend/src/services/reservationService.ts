import {api, unwrap} from './api';
import {BRANCHES, type Booking, type BranchKey} from '../data/reservations';
import type {BrandKey} from '../data/menu';

type ApiBranch = {
  branch_key: BranchKey;
  name: string;
  area: string;
  rating: number | string;
  rating_count: string;
  // These are real arrays now; the string branch is kept because parseList
  // costs nothing and older backends round-trip them as JSON text.
  tags: string[] | string | null;
  highlight: string;
  most_loved: string;
  facts: string[] | string | null;
  address: string | null;
  phone: string | null;
  opening_time: string | null;
  closing_time: string | null;
  total_tables: number | null;
  is_open: boolean | null;
};

/** Normalize a backend list field (JSON string or array) to a string[]. */
function parseList(raw: string[] | string | null): string[] | undefined {
  if (Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

type ApiBooking = {
  booking_ref: string;
  restaurant: BrandKey;
  branch_key: BranchKey;
  branch_name: string;
  date_label: string;
  date_full: string;
  time_label: string;
  booking_date: string | null;
  booking_time: string | null;
  guests: number;
  seating_label: string;
  note: string | null;
  status: Booking['status'];
  cancellation_reason: string | null;
  cancellation_notes: string | null;
  cancelled_at: string | null;
};

export type CreateBookingInput = {
  restaurant: BrandKey;
  branch: BranchKey;
  branchName: string;
  dateLabel: string;
  dateFull: string;
  timeLabel: string;
  /** 'YYYY-MM-DD'. Required for the server-side capacity check. */
  date?: string;
  /** 'HH:mm' 24-hour slot start. Required for the capacity check. */
  time?: string;
  guests: number;
  seatingLabel: string;
  note?: string;
};

const KNOWN_STATUSES: Booking['status'][] = [
  'awaiting',
  'confirmed',
  'completed',
  'cancelled',
];

/**
 * Normalise the server status to one the UI knows. An unexpected/extra status
 * (e.g. a new admin state) must NOT reach the screens as-is — the Booking
 * Detail banner map has no fallback and would crash on an unknown key.
 */
function normalizeStatus(raw: string | null | undefined): Booking['status'] {
  const v = (raw ?? '').toString().toLowerCase().trim();
  if ((KNOWN_STATUSES as string[]).includes(v)) {
    return v as Booking['status'];
  }
  // Map a few likely server variants; anything else → 'awaiting'.
  if (v === 'pending' || v === 'requested') return 'awaiting';
  if (v === 'done' || v === 'seated' || v === 'visited') return 'completed';
  if (v === 'canceled' || v === 'rejected' || v === 'declined') return 'cancelled';
  return 'awaiting';
}

function mapBooking(a: ApiBooking): Booking {
  return {
    id: a.booking_ref,
    restaurant: a.restaurant,
    branch: a.branch_key,
    branchName: a.branch_name,
    dateLabel: a.date_label,
    dateFull: a.date_full,
    timeLabel: a.time_label,
    date: a.booking_date ?? undefined,
    time: a.booking_time ?? undefined,
    guests: a.guests,
    seatingLabel: a.seating_label,
    note: a.note ?? undefined,
    status: normalizeStatus(a.status),
    cancellationReason: a.cancellation_reason ?? undefined,
    cancellationNotes: a.cancellation_notes ?? undefined,
    cancelledAt: a.cancelled_at ?? undefined,
  };
}

/* ------------------------------ availability ------------------------------ */

/** One bookable (or blocked) seating time returned by the availability API. */
export type AvailabilitySlot = {
  /** 24-hour slot start, e.g. '19:30'. This is what create/update expect. */
  time: string;
  /** Display form, e.g. '7:30 PM'. */
  label: string;
  available: boolean;
  tables_available: number;
  tables_required: number;
  /** Why it's blocked — 'Fully booked', 'Branch is closed', … Null when open. */
  reason: string | null;
};

export type Availability = {
  branch_key: BranchKey;
  branch_name: string;
  date: string;
  guests: number;
  is_open: boolean;
  opening_time: string;
  closing_time: string;
  slot_minutes: number;
  booking_duration_minutes: number;
  total_tables: number;
  max_guests_per_table: number;
  tables_required: number;
  available_slots: AvailabilitySlot[];
  unavailable_slots: AvailabilitySlot[];
  /** Every slot in the day, available or not — what the When screen renders. */
  slots: AvailabilitySlot[];
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/app/branches/{key}/availability — real table availability for a
 * branch on a date, for a given party size.
 *
 * `date` must be 'YYYY-MM-DD' (the API 400s on display labels). A booking
 * holds its tables for `booking_duration_minutes`, so it blocks every slot it
 * overlaps, not just its start.
 */
export async function fetchAvailability(
  branchKey: BranchKey,
  {date, guests}: {date: string; guests: number},
): Promise<Availability> {
  if (!ISO_DATE.test(date)) {
    throw new Error(`availability date must be YYYY-MM-DD, got "${date}"`);
  }
  const res = await api.get(`/api/app/branches/${branchKey}/availability`, {
    params: {date, guests},
  });
  return unwrap<Availability>(res);
}

/* -------------------------------- branches -------------------------------- */

/** Refresh the bundled branch catalog text in place (keeps local photos). */
export async function hydrateBranches(): Promise<boolean> {
  try {
    const res = await api.get('/api/app/branches');
    const apiBranches = unwrap<ApiBranch[]>(res);
    apiBranches.forEach(b => {
      const target = BRANCHES.find(x => x.key === b.branch_key);
      if (!target) return;
      target.name = b.name;
      target.area = b.area;
      target.rating = Number(b.rating);
      target.ratingCount = b.rating_count;
      target.tags = parseList(b.tags) ?? target.tags;
      target.highlight = b.highlight;
      target.mostLoved = b.most_loved;
      target.facts = parseList(b.facts) ?? target.facts;
      target.address = b.address ?? undefined;
      target.phone = b.phone ?? undefined;
      target.openingTime = b.opening_time ?? undefined;
      target.closingTime = b.closing_time ?? undefined;
      target.totalTables = b.total_tables ?? undefined;
      target.isOpen = b.is_open ?? undefined;
    });
    return true;
  } catch {
    return false;
  }
}

/* -------------------------------- bookings -------------------------------- */

export async function fetchBookings(): Promise<Booking[]> {
  const res = await api.get('/api/app/bookings');
  return unwrap<ApiBooking[]>(res).map(mapBooking);
}

/** GET /api/app/bookings/{ref} — fetch one booking's live detail. Null on failure. */
export async function fetchBooking(ref: string): Promise<Booking | null> {
  try {
    const res = await api.get(`/api/app/bookings/${ref}`);
    return mapBooking(unwrap<ApiBooking>(res));
  } catch {
    return null;
  }
}

/**
 * POST /api/app/bookings. Send `date`/`time` alongside the display labels —
 * without them the server skips the capacity check. Rejects with 400 when the
 * slot is full or outside opening hours; the reason is in the response message.
 */
export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  const res = await api.post('/api/app/bookings', input);
  return mapBooking(unwrap<ApiBooking>(res));
}

/** POST /api/app/bookings/{ref}/cancel — records the reason the sheet collects. */
export async function cancelBooking(
  ref: string,
  {reason, notes}: {reason?: string; notes?: string} = {},
): Promise<Booking> {
  const res = await api.post(`/api/app/bookings/${ref}/cancel`, {reason, notes});
  return mapBooking(unwrap<ApiBooking>(res));
}

/**
 * PATCH /api/app/bookings/{ref}. Rescheduling re-checks slot capacity, so pass
 * `date`/`time` (machine-readable) — 400 when the new slot is full.
 */
export async function updateBooking(
  ref: string,
  patch: {
    guests?: number;
    note?: string;
    timeLabel?: string;
    dateLabel?: string;
    /** 'YYYY-MM-DD' */
    date?: string;
    /** 'HH:mm' 24-hour */
    time?: string;
  },
): Promise<Booking> {
  const body: Record<string, unknown> = {};
  if (patch.guests !== undefined) body.guests = patch.guests;
  if (patch.note !== undefined) body.note = patch.note;
  if (patch.timeLabel !== undefined) body.time_label = patch.timeLabel;
  if (patch.dateLabel !== undefined) body.date_label = patch.dateLabel;
  if (patch.date !== undefined) body.date = patch.date;
  if (patch.time !== undefined) body.time = patch.time;
  const res = await api.patch(`/api/app/bookings/${ref}`, body);
  return mapBooking(unwrap<ApiBooking>(res));
}
