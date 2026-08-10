import React, {useState} from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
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
import type {Asset} from 'react-native-image-picker';
import Toast from 'react-native-toast-message';
import {CalendarSheet, ImagePickerSheet, TextField} from '../../components';
import type {RootStackScreenProps} from '../../navigation/types';
import {apiErrorMessage, firstValidationMessage} from '../../services/api';
import {useAuth} from '../../state/AuthContext';
import {colors, fontFamily} from '../../theme';

/**
 * P2 · Edit Profile — account details with the Save action in the header, an
 * avatar card that opens the shared photo picker, and read-only Phone / DOB
 * fields (changed only via support). DOB stays editable when it hasn't been set
 * yet, so the profile gate can still complete an incomplete account.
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
const SUPPORT_WHATSAPP = '+971500000000';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const prettyDob = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
    2,
    '0',
  )}/${d.getFullYear()}`;

const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;

function parseDob(dob?: string | null): Date | null {
  if (!dob) {
    return null;
  }
  const d = new Date(dob.length <= 10 ? `${dob}T00:00:00` : dob);
  return isNaN(d.getTime()) ? null : d;
}

function ageOf(d: Date): number {
  let age = TODAY.getFullYear() - d.getFullYear();
  const m = TODAY.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && TODAY.getDate() < d.getDate())) {
    age -= 1;
  }
  return age;
}

const contactSupport = () =>
  Linking.openURL(`whatsapp://send?phone=${SUPPORT_WHATSAPP}`).catch(() =>
    Linking.openURL(
      `https://wa.me/${SUPPORT_WHATSAPP.replace('+', '')}`,
    ).catch(() => {}),
  );

export function EditProfileScreen({
  navigation,
  route,
}: RootStackScreenProps<'EditProfile'>) {
  const insets = useSafeAreaInsets();
  const {user, updateProfile, uploadPhoto, removePhoto} = useAuth();
  const reason = route.params?.reason;

  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [dob, setDob] = useState<Date | null>(parseDob(user?.dob));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    dob?: string;
    api?: string;
  }>({});

  // DOB is locked once the account already has one (Figma: "Set during signup").
  const dobLocked = !!parseDob(user?.dob);

  const displayName =
    [firstName, lastName].filter(Boolean).join(' ').trim() ||
    user?.name?.trim() ||
    'Guest';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w.charAt(0).toUpperCase())
    .join('');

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
    if (saving || !validate()) {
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

  const onPicked = async (asset: Asset) => {
    if (!asset.uri) {
      return;
    }
    setUploading(true);
    try {
      await uploadPhoto({
        uri: asset.uri,
        type: asset.type,
        fileName: asset.fileName,
      });
      Toast.show({type: 'success', text1: 'Photo updated'});
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Upload failed',
        text2: apiErrorMessage(error, 'Could not update your photo.'),
      });
    } finally {
      setUploading(false);
    }
  };

  const onRemovePhoto = async () => {
    setUploading(true);
    try {
      await removePhoto();
      Toast.show({type: 'info', text1: 'Photo removed'});
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Could not remove photo',
        text2: apiErrorMessage(error, 'Please try again.'),
      });
    } finally {
      setUploading(false);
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
        <Text style={styles.title}>Edit Profile</Text>
        <Pressable
          style={[styles.saveBtn, saving && styles.saveBtnOff]}
          onPress={save}
          disabled={saving}
          accessibilityRole="button">
          {saving ? (
            <ActivityIndicator size="small" color={colors.brand.navy} />
          ) : (
            <Text style={styles.saveText}>Save</Text>
          )}
        </Pressable>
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

          {/* Avatar card */}
          <View style={styles.avatarCard}>
            <View style={styles.avatar}>
              {user?.avatar_url ? (
                <Image source={{uri: user.avatar_url}} style={styles.avatarImg} />
              ) : (
                <Text style={styles.avatarText}>{initials || 'LA'}</Text>
              )}
              {uploading ? (
                <View style={styles.avatarLoading}>
                  <ActivityIndicator size="small" color={colors.brand.white} />
                </View>
              ) : null}
            </View>
            <View style={styles.avatarStack}>
              <Text style={styles.avatarLabel}>Profile Photo</Text>
              <Pressable
                onPress={() => setPhotoOpen(true)}
                hitSlop={6}
                accessibilityRole="button">
                <Text style={styles.changeLink}>Change photo →</Text>
              </Pressable>
            </View>
          </View>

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
            label="First Name"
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
            label="Last Name"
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

          {/* Phone — read-only (changed via support) */}
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Phone (WhatsApp)</Text>
            <View style={styles.lockedInput}>
              <Text style={styles.lockedText}>{user?.phone || 'Not added'}</Text>
            </View>
            <View style={styles.supportRow}>
              <Text style={styles.supportHint}>Changed your number? </Text>
              <Pressable onPress={contactSupport} hitSlop={6}>
                <Text style={styles.supportLink}>Contact support →</Text>
              </Pressable>
            </View>
          </View>

          {/* DOB — read-only once set, editable while empty (gate) */}
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Date of Birth</Text>
            {dobLocked ? (
              <>
                <View style={styles.lockedInput}>
                  <Text style={styles.lockedText}>
                    {dob ? prettyDob(dob) : ''}
                  </Text>
                </View>
                <View style={styles.supportRow}>
                  <Text style={styles.supportHint}>Set during signup · </Text>
                  <Pressable onPress={contactSupport} hitSlop={6}>
                    <Text style={styles.supportLink}>Contact support →</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Pressable
                  style={styles.pickerInput}
                  onPress={() => setCalendarOpen(true)}>
                  <Text
                    style={dob ? styles.lockedText : styles.pickerPlaceholder}>
                    {dob ? prettyDob(dob) : 'Select your birthday'}
                  </Text>
                  <Icon
                    name="calendar-outline"
                    size={18}
                    color={colors.text.tertiary}
                  />
                </Pressable>
                {errors.dob ? (
                  <Text style={styles.fieldError}>{errors.dob}</Text>
                ) : null}
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ImagePickerSheet
        visible={photoOpen}
        onClose={() => setPhotoOpen(false)}
        onPicked={onPicked}
        onRemove={user?.avatar_url ? onRemovePhoto : undefined}
      />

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

const CREAM = '#FBEED0';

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
  title: {
    flex: 1,
    fontFamily: fontFamily.displayBold,
    fontSize: 22,
    color: colors.text.primary,
    marginLeft: 4,
  },
  saveBtn: {
    minWidth: 84,
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: colors.brand.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnOff: {opacity: 0.7},
  saveText: {fontFamily: fontFamily.bodyBold, fontSize: 15, color: colors.brand.navy},
  scroll: {paddingHorizontal: 20, paddingTop: 12, gap: 16},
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
  avatarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: colors.brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    padding: 18,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brand.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {width: '100%', height: '100%'},
  avatarText: {
    fontFamily: fontFamily.displayBold,
    fontSize: 20,
    color: colors.text.primary,
  },
  avatarLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarStack: {gap: 4},
  avatarLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
  },
  changeLink: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: '#3f9d5c',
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
  field: {gap: 8},
  fieldLabel: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 13,
    color: colors.text.primary,
  },
  lockedInput: {
    height: 52,
    borderRadius: 12,
    backgroundColor: CREAM,
    borderWidth: 1,
    borderColor: '#efdca8',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  lockedText: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 15,
    color: colors.text.secondary,
  },
  pickerInput: {
    height: 52,
    borderRadius: 12,
    backgroundColor: CREAM,
    borderWidth: 1,
    borderColor: '#efdca8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  pickerPlaceholder: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 15,
    color: colors.text.tertiary,
  },
  supportRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap'},
  supportHint: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12.5,
    color: colors.text.secondary,
  },
  supportLink: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12.5,
    color: '#3f9d5c',
  },
  fieldError: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12,
    color: colors.status.error,
  },
});
