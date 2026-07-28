import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import {CalendarSheet} from '../../components/CalendarSheet';
import {BottomSheet} from '../../components/BottomSheet';
import {PrimaryButton} from '../../components/PrimaryButton';
import {ReservationHeader} from '../../components/ReservationHeader';
import {StepNav} from '../../components/StepNav';
import {
  TIME_SEGMENTS,
  segmentForTime,
  toISODate,
  type TimeSegment,
} from '../../data/reservations';
import type {RootStackScreenProps} from '../../navigation/types';
import {apiErrorMessage} from '../../services/api';
import {
  fetchAvailability,
  type Availability,
  type AvailabilitySlot,
} from '../../services/reservationService';
import {useReservations} from '../../state/ReservationContext';
import {useProfileGate} from '../../state/useProfileGate';
import {colors, fontFamily, radius} from '../../theme';
import {ConfirmBookingReview} from './ConfirmBookingScreen';

const WD_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WD_FULL = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];
const MON_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const keyOf = (d: Date) =>
  `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const shortLabel = (d: Date) =>
  `${WD_SHORT[d.getDay()]}, ${MON_SHORT[d.getMonth()]} ${d.getDate()}`;
const fullLabel = (d: Date) =>
  `${WD_FULL[d.getDay()]}, ${MON_SHORT[d.getMonth()]} ${d.getDate()} · ${d.getFullYear()}`;

const addDays = (d: Date, days: number) => {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
};

/**
 * 43 · When (Figma 4396:6) — date chips (+ calendar sheet), day-part time
 * segments with slot chips, and an optional note.
 */
export function WhenScreen({navigation}: RootStackScreenProps<'ReservationWhen'>) {
  const insets = useSafeAreaInsets();
  const {draft, patchDraft, createBooking, resetDraft} = useReservations();
  const requireProfile = useProfileGate();

  const quickDays = useMemo(() => {
    const base = new Date();
    return [0, 1, 2].map(off => {
      const d = new Date(base);
      d.setDate(base.getDate() + off);
      return d;
    });
  }, []);

  const [picked, setPicked] = useState<Date>(quickDays[0]);
  const [calendar, setCalendar] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [segment, setSegment] = useState<TimeSegment>('Dinner');
  const [slot, setSlot] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const pickedKey = keyOf(picked);
  const onQuickKeys = quickDays.map(keyOf);
  const customPicked = !onQuickKeys.includes(pickedKey);

  /* ------------------------------ availability ----------------------------- */

  const branch = draft.branch ?? 'dubai-mall';
  const guests = draft.guests;
  const isoDate = toISODate(picked);

  const [availability, setAvailability] = useState<Availability | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  // Bumping this re-runs the effect below — that's the retry button.
  const [reloadKey, setReloadKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoadingSlots(true);
    setSlotsError(null);
    fetchAvailability(branch, {date: isoDate, guests})
      .then(data => {
        if (!alive) return;
        setAvailability(data);
        // A slot chosen for the previous date/party size may not exist now.
        setSlot(prev =>
          prev && data.slots.some(s => s.time === prev && s.available)
            ? prev
            : null,
        );
      })
      .catch(err => {
        if (!alive) return;
        setAvailability(null);
        setSlotsError(apiErrorMessage(err, "Couldn't load available times"));
      })
      .finally(() => {
        if (alive) setLoadingSlots(false);
      });
    return () => {
      alive = false;
    };
  }, [branch, isoDate, guests, reloadKey]);

  /** The API's flat slot list bucketed into the day-part tabs. */
  const slotsBySegment = useMemo(() => {
    const buckets = {} as Record<TimeSegment, AvailabilitySlot[]>;
    TIME_SEGMENTS.forEach(s => {
      buckets[s] = [];
    });
    availability?.slots.forEach(s => buckets[segmentForTime(s.time)].push(s));
    return buckets;
  }, [availability]);

  // Land the user on a day-part that actually has slots (a branch that opens
  // at noon has no Morning tab content at all).
  useEffect(() => {
    if (!availability) return;
    if (slotsBySegment[segment].length > 0) return;
    const firstWithSlots = TIME_SEGMENTS.find(
      s => slotsBySegment[s].length > 0,
    );
    if (firstWithSlots) setSegment(firstWithSlots);
  }, [availability, slotsBySegment, segment]);

  const branchClosed = availability !== null && !availability.is_open;
  const visibleSlots = slotsBySegment[segment] ?? [];
  const canContinue = slot !== null;

  const saveDraft = () => {
    patchDraft({
      dateLabel: shortLabel(picked),
      dateFull: fullLabel(picked),
      date: isoDate,
      segment,
      time: slot,
      note,
    });
  };

  const onContinue = () => {
    if (!canContinue) return;
    saveDraft();
    setConfirmOpen(true);
  };

  const retrySlots = useCallback(() => setReloadKey(k => k + 1), []);

  const confirmBooking = () =>
    requireProfile(async () => {
      if (submitting) return;
      saveDraft();
      setSubmitting(true);
      try {
        const booking = await createBooking();
        resetDraft();
        setConfirmOpen(false);
        navigation.replace('ReservationSuccess', {bookingId: booking.id});
      } catch {
        // The slot was refused server-side; createBooking toasted the reason.
        // Keep the sheet open and refresh availability so the taken slot greys out.
        setReloadKey(k => k + 1);
      } finally {
        setSubmitting(false);
      }
    }, 'Add your name, email and date of birth to book a table.');

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <ReservationHeader title="New Reservation" onBack={navigation.goBack} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}>
        <Text style={styles.h1}>When shall we host you?</Text>

        {/* Date */}
        <Text style={styles.section}>DATE</Text>
        <View style={styles.dateRow}>
          {quickDays.map((d, i) => {
            const active = keyOf(d) === pickedKey;
            return (
              <Pressable
                key={i}
                style={[styles.dateChip, active && styles.dateChipActive]}
                onPress={() => setPicked(d)}>
                <Text style={[styles.dateTop, active && styles.dateOnDark]}>
                  {i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : WD_FULL[d.getDay()].slice(0, 3)}
                </Text>
                <Text style={[styles.dateBig, active && styles.dateOnDark]}>
                  {MON_SHORT[d.getMonth()]} {d.getDate()}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          style={[styles.pickAnother, customPicked && styles.pickAnotherActive]}
          onPress={() => setCalendar(true)}>
          <Icon
            name="calendar-outline"
            size={16}
            color={customPicked ? colors.brand.navy : colors.text.secondary}
          />
          <Text
            style={[styles.pickText, customPicked && {color: colors.brand.navy}]}>
            {customPicked ? `Picked: ${shortLabel(picked)}` : 'Pick another date'}
          </Text>
        </Pressable>

        {/* Time */}
        <Text style={[styles.section, {marginTop: 24}]}>TIME</Text>
        <View style={styles.segments}>
          {TIME_SEGMENTS.map(s => {
            const active = s === segment;
            const empty = availability !== null && slotsBySegment[s].length === 0;
            return (
              <Pressable
                key={s}
                onPress={() => {
                  setSegment(s);
                  setSlot(null);
                }}
                style={styles.segment}>
                <Text
                  style={[
                    styles.segmentText,
                    active && styles.segmentActive,
                    empty && styles.segmentEmpty,
                  ]}>
                  {s}
                </Text>
                {active && <View style={styles.segmentBar} />}
              </Pressable>
            );
          })}
        </View>

        {loadingSlots ? (
          <View style={styles.slotsState}>
            <ActivityIndicator color={colors.brand.navy} />
            <Text style={styles.slotsStateText}>Checking live availability…</Text>
          </View>
        ) : slotsError ? (
          <View style={styles.slotsState}>
            <Icon name="cloud-offline-outline" size={22} color={colors.status.error} />
            <Text style={styles.slotsStateText}>{slotsError}</Text>
            <Pressable
              style={styles.retryBtn}
              onPress={retrySlots}
              accessibilityRole="button">
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : branchClosed ? (
          <View style={styles.slotsState}>
            <Icon name="moon-outline" size={22} color={colors.brand.navy} />
            <Text style={styles.slotsStateText}>
              {availability?.branch_name ?? 'This branch'} isn't taking bookings
              on {shortLabel(picked)}. Try another date.
            </Text>
          </View>
        ) : visibleSlots.length === 0 ? (
          <View style={styles.slotsState}>
            <Text style={styles.slotsStateText}>
              No {segment.toLowerCase()} seatings on this date.
            </Text>
          </View>
        ) : (
          <View style={styles.slots}>
            {visibleSlots.map(s => {
              const active = s.time === slot;
              return (
                <Pressable
                  key={s.time}
                  style={[
                    styles.slotChip,
                    active && styles.slotActive,
                    !s.available && styles.slotDisabled,
                  ]}
                  disabled={!s.available}
                  onPress={() => setSlot(s.time)}
                  accessibilityRole="button"
                  accessibilityState={{selected: active, disabled: !s.available}}
                  accessibilityLabel={
                    s.available
                      ? `${s.label}, available`
                      : `${s.label}, ${s.reason ?? 'unavailable'}`
                  }>
                  <Text
                    style={[
                      styles.slotText,
                      active && styles.dateOnDark,
                      !s.available && styles.slotTextDisabled,
                    ]}>
                    {s.time}
                  </Text>
                  {!s.available && s.reason ? (
                    <Text style={styles.slotReason} numberOfLines={1}>
                      {s.reason}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )}

        {availability && !branchClosed && !loadingSlots ? (
          <Text style={styles.slotsHint}>
            Showing tables for {availability.guests}{' '}
            {availability.guests === 1 ? 'guest' : 'guests'} · open{' '}
            {availability.opening_time}–{availability.closing_time}
          </Text>
        ) : null}

        {/* Note */}
        <Text style={[styles.section, {marginTop: 24}]}>ANYTHING ELSE?</Text>
        <TextInput
          style={styles.note}
          value={note}
          onChangeText={setNote}
          multiline
          placeholder="Birthday? Anniversary? Allergies, seating preference, surprises — tell us anything…"
          placeholderTextColor={colors.text.tertiary}
          textAlignVertical="top"
        />
      </ScrollView>

      <View style={[styles.footer, {paddingBottom: insets.bottom + 8}]}>
        <View style={styles.ctaWrap}>
          <PrimaryButton
            label={slot ? 'Continue to Confirm' : 'Pick a time'}
            onPress={onContinue}
            disabled={!canContinue}
            style={styles.cta}
          />
        </View>
        <StepNav current="When" />
      </View>

      <CalendarSheet
        visible={calendar}
        initial={picked}
        minDate={new Date()}
        maxDate={addDays(new Date(), 60)}
        subtitle="Available within next 60 days"
        onClose={() => setCalendar(false)}
        onSelect={setPicked}
      />

      <BottomSheet
        visible={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        sheetStyle={styles.confirmSheet}>
        <ConfirmBookingReview
          onEdit={() => {
            setConfirmOpen(false);
            navigation.navigate('WhenTable');
          }}
        />
        <PrimaryButton
          label="Confirm Booking"
          onPress={confirmBooking}
          style={styles.confirmCta}
        />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  scroll: {paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28},
  h1: {
    fontFamily: fontFamily.displayBold,
    fontSize: 28,
    color: colors.brand.navy,
    marginBottom: 20,
  },
  section: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: 'rgba(28,35,48,0.5)',
    marginBottom: 10,
  },

  dateRow: {flexDirection: 'row', gap: 10},
  dateChip: {
    flex: 1,
    height: 64,
    borderRadius: radius.card,
    backgroundColor: colors.brand.white,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dateChipActive: {backgroundColor: colors.brand.navy, borderColor: colors.brand.navy},
  dateTop: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 11,
    color: colors.text.secondary,
  },
  dateBig: {
    fontFamily: fontFamily.displayBold,
    fontSize: 16,
    color: colors.brand.navy,
  },
  dateOnDark: {color: colors.brand.champagne},
  pickAnother: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: '#ffffff',
    borderStyle: 'dashed',
    borderColor: 'rgba(28,35,48,0.3)',
  },
  pickAnotherActive: {
    borderStyle: 'solid',
    borderColor: colors.brand.navy,
    backgroundColor: '#ffffff',
  },
  pickText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.text.secondary,
  },

  segments: {flexDirection: 'row', gap: 18, marginBottom: 14},
  segment: {alignItems: 'center', gap: 4},
  segmentText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.secondary,
  },
  segmentActive: {color: colors.brand.navy},
  /** Day-part the branch has no seatings in on the selected date. */
  segmentEmpty: {opacity: 0.35},
  segmentBar: {
    height: 2,
    width: 18,
    borderRadius: 1,
    backgroundColor: colors.brand.navy,
  },
  slots: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  slotChip: {
    minWidth: 64,
    paddingHorizontal: 14,
    paddingVertical: 6,
    minHeight: 42,
    borderRadius: radius.card,
    backgroundColor: colors.brand.white,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  slotActive: {backgroundColor: colors.brand.navy, borderColor: colors.brand.navy},
  /** Kept visible (greyed) rather than hidden, so the user sees it exists. */
  slotDisabled: {
    backgroundColor: '#efece8',
    borderColor: 'rgba(28,35,48,0.08)',
  },
  slotText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.brand.navy,
  },
  slotTextDisabled: {
    color: 'rgba(28,35,48,0.38)',
    textDecorationLine: 'line-through',
  },
  slotReason: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 9,
    color: 'rgba(28,35,48,0.45)',
  },

  slotsState: {
    minHeight: 88,
    borderRadius: radius.card,
    backgroundColor: colors.brand.white,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  slotsStateText: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 13,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.brand.pistachio,
  },
  retryText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.text.onButton,
  },
  slotsHint: {
    marginTop: 10,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    color: colors.text.tertiary,
  },

  note: {
    minHeight: 110,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.15)',
    backgroundColor: colors.brand.white,
    padding: 14,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    color: colors.brand.navy,
  },

  footer: {backgroundColor: colors.brand.ivory, paddingTop: 6},
  ctaWrap: {paddingHorizontal: 30, marginBottom: 4},
  cta: {height: 54},
  confirmSheet: {backgroundColor: colors.brand.ivory},
  confirmCta: {height: 54, marginTop: 4},
});
