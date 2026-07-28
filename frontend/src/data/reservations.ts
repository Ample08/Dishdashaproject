/**
 * Reservation data model — branches, seating and booking types.
 * Time slots are NOT defined here: they come live from
 * GET /api/app/branches/{key}/availability (see services/reservationService).
 * Source: Figma "Flavours" Reservation section (Section · Reservation 4732:24).
 * Restaurants reuse the order-side BrandKey (Karaz / Jade); branches are the
 * three reservable locations shown on the Place screen (41 · Place).
 */
import {dashboardImages} from '../assets/dashboardImages';
import type {BrandKey} from './menu';

export type BranchKey = 'dubai-mall' | 'creek' | 'yas-island';

export type Branch = {
  key: BranchKey;
  name: string; // 'Dubai Mall'
  area: string; // 'Fashion Avenue · Downtown Dubai'
  rating: number; // 4.7
  ratingCount: string; // '2.1k'
  tags: string[]; // ['Arabic', 'Turkish', 'Fast food']
  highlight: string; // 'Kids zone with a toy library'
  mostLoved: string; // 'Lamb Mansaf'
  /** Rotating one-liners for the FactTicker on the expanded card. */
  facts: string[];
  /** Ambiance photo for the expanded-card gallery (first slide). */
  photo: ReturnType<typeof require>;
  /** Full swipeable gallery for the expanded card (auto + manual). */
  photos: ReturnType<typeof require>[];

  // --- Hydrated from GET /api/app/branches (absent until hydrateBranches runs).
  /** Street address, e.g. 'Fashion Ave, Dubai Mall'. */
  address?: string;
  /** Reservations line, used by Booking Detail's Call action. */
  phone?: string;
  openingTime?: string; // '11:00'
  closingTime?: string; // '23:00'
  totalTables?: number;
  /** False when the branch is temporarily not taking reservations. */
  isOpen?: boolean;
};

/**
 * Offline fallback for the branch catalog — the bundled copy ships with the
 * local photos, and {@link hydrateBranches} overwrites the text fields (plus
 * address/phone/hours) from GET /api/app/branches on launch.
 */
export const BRANCHES: Branch[] = [
  {
    key: 'dubai-mall',
    name: 'Dubai Mall',
    area: 'Fashion Avenue · Downtown Dubai',
    rating: 4.7,
    ratingCount: '2.1k',
    tags: ['Arabic', 'Turkish', 'Fast food'],
    highlight: 'Kids zone with a toy library',
    mostLoved: 'Lamb Mansaf',
    facts: [
      'Avg. table held 12 min past slot',
      'Window seats face the fountain',
      'Live oud on Thursday nights',
    ],
    photo: require('../assets/reservations/branch-dubai-mall.jpg'),
    photos: [
      require('../assets/reservations/branch-dubai-mall.jpg'),
      dashboardImages.dishes.mansaf,
      dashboardImages.dishes.hummus,
    ],
  },
  {
    key: 'creek',
    name: 'The Creek',
    area: 'Festival Avenue · Dubai Festival City',
    rating: 4.6,
    ratingCount: '1.8k',
    tags: ['Seafood', 'Grill', 'Levantine'],
    highlight: 'Marina-view terrace deck',
    mostLoved: 'Grilled Hammour',
    facts: [
      'Terrace overlooks the marina',
      'Sunset slots book out fastest',
      'Shisha lounge on the deck',
    ],
    photo: require('../assets/reservations/branch-creek.jpg'),
    photos: [
      require('../assets/reservations/branch-creek.jpg'),
      dashboardImages.dishes.shish,
      dashboardImages.dishes.fattoush,
    ],
  },
  {
    key: 'yas-island',
    name: 'Yas Island',
    area: 'Yas Bay Waterfront · Abu Dhabi',
    rating: 4.8,
    ratingCount: '1.2k',
    tags: ['Emirati', 'Fine dining', 'Rooftop'],
    highlight: 'Rooftop skyline lounge',
    mostLoved: 'Camel Slider',
    facts: [
      'Rooftop bar with skyline view',
      'Valet parking after 6 PM',
      'Private booths for groups of 6+',
    ],
    photo: require('../assets/reservations/branch-yas-island.jpg'),
    photos: [
      require('../assets/reservations/branch-yas-island.jpg'),
      dashboardImages.dishes.kanafeh,
      dashboardImages.dishes.maklouba,
    ],
  },
];

export const branchByKey = (key: BranchKey): Branch =>
  BRANCHES.find(b => b.key === key) ?? BRANCHES[0];

/** Seating area + shisha preference (42 · When & Table). */
export type SeatingArea = 'indoor' | 'terrace';
export type ShishaPref = 'shisha' | 'non';

/**
 * Day-part segment names for the time picker (43 · When).
 * These are only tab labels — the actual slots come from
 * GET /api/app/branches/{key}/availability and are bucketed into these
 * segments by {@link segmentForTime}.
 */
export const TIME_SEGMENTS = [
  'Morning',
  'Lunch',
  'Afternoon',
  'Dinner',
  'Late',
] as const;
export type TimeSegment = (typeof TIME_SEGMENTS)[number];

/** Bucket a 24-hour slot start ('19:30') into its day-part segment. */
export function segmentForTime(time: string): TimeSegment {
  const hour = Number(time.split(':')[0]);
  if (hour < 12) return 'Morning';
  if (hour < 15) return 'Lunch';
  if (hour < 18) return 'Afternoon';
  if (hour < 21) return 'Dinner';
  return 'Late';
}

// Slot times are no longer defined here — every screen and sheet now reads them
// from GET /api/app/branches/{key}/availability via reservationService.

/** Local (not UTC) 'YYYY-MM-DD' — the only date format the API accepts. */
export function toISODate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Guest count bounds for the TableViz stepper (round table 2–6, banquet 7–8). */
export const MIN_GUESTS = 2;
export const MAX_GUESTS = 10;

export type BookingStatus = 'awaiting' | 'confirmed' | 'completed' | 'cancelled';

export type Booking = {
  id: string; // 'BR-DJM-4082'
  restaurant: BrandKey; // 'Karaz'
  branch: BranchKey;
  branchName: string; // 'Dubai Mall'
  dateLabel: string; // 'Fri, Jun 12'
  dateFull: string; // 'Friday, Jun 12 · 2026'
  timeLabel: string; // '7:00 PM'
  /** Machine-readable counterparts — what the capacity check actually uses. */
  date?: string; // '2026-06-12'
  time?: string; // '19:00'
  guests: number;
  seatingLabel: string; // 'Indoor · Non-Shisha Lounge'
  note?: string;
  status: BookingStatus;
  // Populated once the booking is cancelled.
  cancellationReason?: string;
  cancellationNotes?: string;
  cancelledAt?: string; // ISO timestamp
};

/** Which list tab a booking belongs to. */
export type BookingTab = 'Upcoming' | 'Completed' | 'Cancelled';

export const tabForStatus = (s: BookingStatus): BookingTab => {
  if (s === 'cancelled') {
    return 'Cancelled';
  }
  if (s === 'completed') {
    return 'Completed';
  }
  return 'Upcoming'; // awaiting + confirmed
};

/** "WHY RESERVE? · Premium dining starts here" benefit rows (40 · Reservations). */
export const RESERVE_BENEFITS: {title: string; body: string; icon: string}[] = [
  {
    title: 'Skip the wait',
    body: 'Walk straight to your reserved table — no queue, no awkward hover.',
    icon: 'walk-outline',
  },
  {
    title: 'Pick your moment',
    body: 'Best tables fill within hours. Lock yours before the night is gone.',
    icon: 'time-outline',
  },
  {
    title: 'Personalised welcome',
    body: 'Tell the chef about birthdays, allergies or surprises ahead of time.',
    icon: 'sparkles-outline',
  },
  {
    title: 'Earn 100 points',
    body: 'Loyalty grows with every dine, unlocking perks the more you visit.',
    icon: 'ribbon-outline',
  },
];
