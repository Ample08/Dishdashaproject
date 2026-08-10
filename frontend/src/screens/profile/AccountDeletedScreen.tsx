import React, {useState} from 'react';
import {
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
import {Mascot, PrimaryButton} from '../../components';
import type {RootStackScreenProps} from '../../navigation/types';
import {colors, fontFamily} from '../../theme';

const REASONS = [
  'Too many notifications',
  'Not using it enough',
  'Privacy concerns',
  'Missing my favourite brand',
  'Prefer other apps',
  'Something else',
];

/**
 * P11 · Sad to See You Go — the post-deletion confirmation. The account is
 * already gone (signed out) by the time this shows; an optional exit survey is
 * captured locally, and both CTAs land the user back on Sign In.
 */
export function AccountDeletedScreen({
  navigation,
  route,
}: RootStackScreenProps<'AccountDeleted'>) {
  const insets = useSafeAreaInsets();
  const firstName = (route.params as {name?: string} | undefined)?.name;
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState('');

  const toggle = (r: string) =>
    setPicked(prev =>
      prev.includes(r) ? prev.filter(x => x !== r) : [...prev, r],
    );

  const close = () =>
    navigation.reset({index: 0, routes: [{name: 'SignIn'}]});

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scroll,
          {paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24},
        ]}>
        <View style={styles.mascotWrap}>
          <Mascot width={56} color={colors.brand.navy} />
        </View>
        <Text style={styles.title}>Sorry to see you go</Text>
        <Text style={styles.sub}>
          Your account and data have been erased. Thanks for tasting with us
          {firstName ? `, ${firstName}` : ''}.
        </Text>

        {/* Survey */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Mind sharing why?</Text>
          <Text style={styles.cardHint}>Optional — helps us do better.</Text>
          <View style={styles.chips}>
            {REASONS.map(r => {
              const on = picked.includes(r);
              return (
                <Pressable
                  key={r}
                  onPress={() => toggle(r)}
                  style={[styles.chip, on && styles.chipOn]}
                  accessibilityRole="button">
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>
                    {r}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Tell us more (optional)…"
            placeholderTextColor={colors.text.tertiary}
            multiline
            style={styles.textarea}
          />
        </View>

        {/* Come back later */}
        <View style={styles.infoBox}>
          <Icon name="heart" size={18} color={colors.brand.teal} />
          <View style={styles.infoText}>
            <Text style={styles.infoTitle}>Miss us later?</Text>
            <Text style={styles.infoBody}>
              You can create a fresh account anytime — same phone number works.
            </Text>
          </View>
        </View>

        {/* <PrimaryButton label="Send feedback & close" onPress={close} /> */}
        <Pressable style={styles.skip1} onPress={close} accessibilityRole="button">
          <Text style={styles.skipText1}>Send feedback & close</Text>
        </Pressable>
        <Pressable style={styles.skip} onPress={close} accessibilityRole="button">
          <Text style={styles.skipText}>Skip and close</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  scroll: {paddingHorizontal: 24, alignItems: 'stretch', gap: 12},
  mascotWrap: {alignSelf: 'center', marginBottom: 4},
  title: {
    fontFamily: fontFamily.displayBold,
    fontSize: 26,
    color: colors.text.primary,
    textAlign: 'center',
  },
  sub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 20,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: 4,
  },
  card: {
    backgroundColor: colors.brand.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    padding: 18,
    gap: 10,
  },
  cardTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
  },
  cardHint: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.tertiary,
    marginTop: -6,
  },
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#1C23300D',
    backgroundColor: '#1C23300D',
  },
  chipOn: {
    borderColor: colors.brand.pistachio,
    backgroundColor: 'rgba(158,211,135,0.18)',
  },
  chipText: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12.5,
    color: colors.text.secondary,
  },
  chipTextOn: {color: colors.brand.navy, fontFamily: fontFamily.bodyBold},
  textarea: {
    minHeight: 70,
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor:'#FCF8F2',
    backgroundColor: '#FCF8F2',
    padding: 12,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: colors.text.primary,
    textAlignVertical: 'top',
    marginTop: 2,
  },
  infoBox: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    backgroundColor: 'rgba(27,74,85,0.08)',
    borderRadius: 14,
    padding: 14,
  },
  infoText: {flex: 1, gap: 2},
  infoTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.teal,
  },
  infoBody: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#1C2330',
  },
  skip1: {alignItems: 'center', paddingVertical: 15,backgroundColor: '#1B505C', borderRadius: 999},
  skipText1: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: 'white',
  },
  skip: {alignItems: 'center', paddingVertical: 10},
  skipText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.secondary,
  },
});
