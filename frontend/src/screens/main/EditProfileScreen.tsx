import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import {CalendarSheet, PrimaryButton, TextField} from '../../components';
import type {RootStackScreenProps} from '../../navigation/types';
import {apiErrorMessage, firstValidationMessage} from '../../services/api';
import {useAuth} from '../../state/AuthContext';
import {colors, fontFamily} from '../../theme';

/**
 * Edit account details — the screen the profile gate pushes when an order /
 * booking / loyalty action needs a finished profile. Unlike Profile Setup this
 * is an "edit your account" screen, not onboarding: it is pushed over whatever
 * the user was doing and returns there on save so they can retry immediately.
 */
const TODAY = new Date();
const MIN_AGE = 13;
const DOB_DEFAULT = new Date(TODAY.getFullYear() - 25, 0, 1);
const MAX_DOB = new Date(
  TODAY.getFullYear() - MIN_AGE,
  TODAY.getMonth(),
  TODAY.getDate(),
);
const MIN_DOB = new Date(TODAY.getFullYear() - 100, 0, 1);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const prettyDob = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;

/** Parse the backend `dob` ("YYYY-MM-DD" or ISO) into a Date, or null. */
function parseDob(dob?: string | null): Date | null {
  if (!dob) {
    return null;
  }
  const d = new Date(dob.length <= 10 ? `${dob}T00:00:00` : dob);
  return isNaN(d.getTime()) ? null : d;
}

/** Whole years between a birth date and today. */
function ageOf(d: Date): number {
  let age = TODAY.getFullYear() - d.getFullYear();
  const m = TODAY.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && TODAY.getDate() < d.getDate())) {
    age -= 1;
  }
  return age;
}

export function EditProfileScreen({
  navigation,
  route,
}: RootStackScreenProps<'EditProfile'>) {
  const insets = useSafeAreaInsets();
  const {user, updateProfile} = useAuth();
  const reason = route.params?.reason;

  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [dob, setDob] = useState<Date | null>(parseDob(user?.dob));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    dob?: string;
    api?: string;
  }>({});

  // Same required fields as `isProfileComplete`: a real name, email and DOB.
  const validate = (): boolean => {
    const fullName = `${firstName} ${lastName}`.trim();
    const next: typeof errors = {};
    if (fullName.length < 2) {
      next.name = 'Enter your full name (at least 2 characters).';
    } else if (fullName.length > 50) {
      next.name = 'Name must be 50 characters or less.';
    }
    if (!email.trim()) {
      next.email = 'Email is required.';
    } else if (!EMAIL_RE.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (!dob) {
      next.dob = 'Date of birth is required.';
    } else if (ageOf(dob) < MIN_AGE) {
      next.dob = `You must be at least ${MIN_AGE} years old.`;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (saving) {
      return;
    }
    if (!validate()) {
      return;
    }
    const fullName = `${firstName} ${lastName}`.trim();
    const patch: Parameters<typeof updateProfile>[0] = {};
    if (fullName) patch.name = fullName;
    if (firstName.trim()) patch.first_name = firstName.trim();
    if (lastName.trim()) patch.last_name = lastName.trim();
    if (email.trim()) patch.email = email.trim();
    if (dob) patch.dob = toIsoDate(dob);

    setSaving(true);
    setErrors({});
    try {
      await updateProfile(patch);
      Toast.show({type: 'success', text1: 'Account details saved'});
      // Back to whatever the user was doing so they can retry straight away.
      navigation.goBack();
    } catch (error) {
      const message =
        firstValidationMessage(error) ??
        apiErrorMessage(error, 'Could not save your details. Please try again.');
      setErrors(e => ({...e, api: message}));
      Toast.show({type: 'error', text1: 'Save failed', text2: message});
    } finally {
      setSaving(false);
    }
  };

  const clearError = (key: 'name' | 'email' | 'dob') =>
    setErrors(e => ({...e, [key]: undefined, api: undefined}));

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.topBar, {paddingTop: insets.top + 8}]}>
        <Pressable
          style={styles.backBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}>
          <Icon name="chevron-back" size={24} color={colors.text.primary} />
        </Pressable>
        <Text style={styles.title}>Account details</Text>
        <View style={styles.backBtn} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scroll,
            {paddingBottom: insets.bottom + 32},
          ]}>
          {reason ? (
            <View style={styles.notice}>
              <Icon
                name="information-circle-outline"
                size={18}
                color={colors.brand.navy}
              />
              <Text style={styles.noticeText}>{reason}</Text>
            </View>
          ) : null}

          {errors.api ? (
            <View style={styles.apiError}>
              <Icon
                name="alert-circle-outline"
                size={16}
                color={colors.status.error}
              />
              <Text style={styles.apiErrorText}>{errors.api}</Text>
            </View>
          ) : null}

          <TextField
            label="First name"
            value={firstName}
            onChangeText={v => {
              setFirstName(v);
              clearError('name');
            }}
            placeholder="First name"
            autoCapitalize="words"
            error={errors.name}
          />
          <TextField
            label="Last name"
            value={lastName}
            onChangeText={v => {
              setLastName(v);
              clearError('name');
            }}
            placeholder="Last name"
            autoCapitalize="words"
          />
          <TextField
            label="Email"
            value={email}
            onChangeText={v => {
              setEmail(v);
              clearError('email');
            }}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            error={errors.email}
          />
          <Pressable onPress={() => setCalendarOpen(true)}>
            <View pointerEvents="none">
              <TextField
                label="Date of birth"
                value={dob ? prettyDob(dob) : ''}
                onChangeText={() => {}}
                placeholder="Select your birthday"
                error={errors.dob}
                trailing={
                  <Icon
                    name="calendar-outline"
                    size={18}
                    color={colors.text.tertiary}
                  />
                }
              />
            </View>
          </Pressable>

          <PrimaryButton
            label="Save details"
            onPress={save}
            loading={saving}
            disabled={saving}
          />
          <Pressable
            style={styles.cancel}
            onPress={() => navigation.goBack()}
            disabled={saving}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <CalendarSheet
        visible={calendarOpen}
        initial={dob ?? DOB_DEFAULT}
        minDate={MIN_DOB}
        maxDate={MAX_DOB}
        pickerStyle="yearMonth"
        title="Your date of birth"
        confirmLabel="Set date of birth"
        onClose={() => setCalendarOpen(false)}
        onSelect={d => {
          setDob(d);
          clearError('dob');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  flex: {flex: 1},
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  backBtn: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center'},
  title: {fontFamily: fontFamily.bodyBold, fontSize: 18, color: colors.text.primary},
  scroll: {paddingHorizontal: 24, paddingTop: 12, gap: 16},
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.brand.champagne,
  },
  noticeText: {
    flex: 1,
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12.5,
    color: colors.brand.navy,
  },
  apiError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(190,45,45,0.22)',
    backgroundColor: 'rgba(190,45,45,0.08)',
  },
  apiErrorText: {
    flex: 1,
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12,
    color: colors.status.error,
  },
  cancel: {alignItems: 'center', paddingVertical: 6},
  cancelText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.text.tertiary,
  },
});
