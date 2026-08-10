import React, {useState} from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import {colors, fontFamily} from '../../theme';

const DANGER = '#c0392f';

/** P9 · Log out confirm. */
export function LogoutSheetBody({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <View style={styles.sheet}>
      <View style={[styles.iconCircle, {backgroundColor: '#f6dcdc'}]}>
        <Icon name="log-out-outline" size={30} color={DANGER} />
      </View>
      <Text style={styles.title}>Log out?</Text>
      <Text style={styles.body}>
        You’ll need to sign in again to view your orders, rewards and saved
        cards.
      </Text>
      <Pressable style={styles.dangerBtn} onPress={onConfirm} accessibilityRole="button">
        <Text style={styles.dangerText}>Log out</Text>
      </Pressable>
      <Pressable style={styles.ghostBtn} onPress={onCancel} accessibilityRole="button">
        <Text style={styles.ghostText}>Cancel</Text>
      </Pressable>
    </View>
  );
}

const LOSS = [
  'Your tier & loyalty points',
  'Order history & saved addresses',
  'Saved payment methods',
  'Active vouchers & referrals',
];

/** P10 · Delete account confirm. */
export function DeleteAccountSheetBody({
  onContinue,
  onCancel,
}: {
  onContinue: () => void;
  onCancel: () => void;
}) {
  return (
    <View style={styles.sheet}>
      <View style={[styles.iconCircle, {backgroundColor: '#f6dcdc'}]}>
        <Icon name="warning-outline" size={28} color={DANGER} />
      </View>
      <Text style={styles.title}>Delete account?</Text>
      <Text style={styles.body}>This can’t be undone. You’ll permanently lose:</Text>
      <View style={styles.lossCard}>
        {LOSS.map(item => (
          <View key={item} style={styles.lossRow}>
            <Icon name="close" size={16} color={DANGER} />
            <Text style={styles.lossText}>{item}</Text>
          </View>
        ))}
      </View>
      <Pressable style={styles.dangerBtn} onPress={onContinue} accessibilityRole="button">
        <Text style={styles.dangerText}>Delete forever</Text>
      </Pressable>
      <Pressable style={styles.ghostBtn} onPress={onCancel} accessibilityRole="button">
        <Text style={styles.ghostText}>Keep account</Text>
      </Pressable>
    </View>
  );
}

/** P10b · Verify to delete — final confirmation with the registered mobile. */
export function VerifyDeleteSheetBody({
  registeredPhone,
  onConfirm,
  onCancel,
}: {
  registeredPhone: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const confirm = () => {
    const entered = value.replace(/\D/g, '');
    if (entered.length < 6) {
      setErr('Enter your registered mobile number.');
      return;
    }
    // Loose check: the tail of the entered number must match the stored one.
    if (registeredPhone) {
      const stored = registeredPhone.replace(/\D/g, '');
      if (!stored.endsWith(entered.slice(-6))) {
        setErr('That number doesn’t match your account.');
        return;
      }
    }
    onConfirm();
  };

  return (
    <View style={styles.sheet}>
      <View style={[styles.iconCircle, {backgroundColor: '#f6dcdc'}]}>
        <Icon name="shield-outline" size={26} color={DANGER} />
      </View>
      <Text style={styles.title}>Confirm it’s you</Text>
      <Text style={styles.body}>
        Enter your registered mobile number to permanently delete your account.
      </Text>
      <View style={styles.fieldWrap}>
        <Text style={styles.fieldLabel}>REGISTERED MOBILE</Text>
        <View style={styles.phoneField}>
          <Text style={styles.phonePrefix}>🇦🇪 +971</Text>
          <TextInput
            value={value}
            onChangeText={v => {
              setValue(v);
              setErr(null);
            }}
            placeholder="50 123 4567"
            placeholderTextColor={colors.text.tertiary}
            keyboardType="phone-pad"
            style={styles.phoneInput}
          />
        </View>
        {err ? (
          <Text style={styles.err}>{err}</Text>
        ) : (
          <Text style={styles.finalNote}>
            🔒 This is a final check — no going back.
          </Text>
        )}
      </View>
      <Pressable style={styles.dangerBtn} onPress={confirm} accessibilityRole="button">
        <Text style={styles.dangerText}>Permanently delete</Text>
      </Pressable>
      <Pressable style={styles.ghostBtn} onPress={onCancel} accessibilityRole="button">
        <Text style={styles.ghostText}>Cancel, I don’t want to delete</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {paddingHorizontal: 22, paddingTop: 8, paddingBottom: 22, alignItems: 'center', gap: 10},
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  title: {
    fontFamily: fontFamily.displayBold,
    fontSize: 24,
    color: colors.text.primary,
  },
  body: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.text.secondary,
    textAlign: 'center',
    paddingHorizontal: 6,
  },
  lossCard: {
    alignSelf: 'stretch',
    backgroundColor: 'rgba(192,57,47,0.06)',
    borderRadius: 14,
    padding: 16,
    gap: 12,
    marginVertical: 4,
  },
  lossRow: {flexDirection: 'row', alignItems: 'center', gap: 10},
  lossText: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 13,
    color: colors.text.primary,
  },
  fieldWrap: {alignSelf: 'stretch', gap: 8, marginVertical: 4},
  fieldLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: colors.text.tertiary,
  },
  phoneField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.brand.white,
    paddingHorizontal: 14,
  },
  phonePrefix: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
  },
  phoneInput: {
    flex: 1,
    fontFamily: fontFamily.bodyMedium,
    fontSize: 15,
    color: colors.text.primary,
    padding: 0,
  },
  finalNote: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.tertiary,
  },
  err: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12,
    color: DANGER,
  },
  dangerBtn: {
    alignSelf: 'stretch',
    height: 54,
    borderRadius: 999,
    backgroundColor: DANGER,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  dangerText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.brand.white,
  },
  ghostBtn: {
    alignSelf: 'stretch',
    height: 52,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
  },
});
