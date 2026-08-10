import React from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import {Mascot, StackHeader} from '../../components';
import type {RootStackScreenProps} from '../../navigation/types';
import {colors, fontFamily} from '../../theme';

const APP_VERSION = '1.0.0';
const BUILD_INFO = 'Build 42 · Released Jul 2026';

const LEGAL: {label: string; url: string}[] = [
  {label: 'Privacy Policy', url: 'https://flavours.ae/privacy'},
  {label: 'Terms of Service', url: 'https://flavours.ae/terms'},
  {label: 'Cookie Policy', url: 'https://flavours.ae/cookies'},
  {label: 'Open Source Licenses', url: 'https://flavours.ae/licenses'},
];

const ABOUT: {title: string; description: string}[] = [
  {title: 'One app, three tables.', description: "Flavours brings Karaz's charcoal grills, Jade's Levantine table, and Bait Um Abdallah's family catering into one place — with rewards, reservations, and warm welcomes across the UAE."},
];

/**
 * P6 · About & Legal — app identity card (brand mark + version) over the
 * external legal + about links. Static app metadata (no user data).
 */
export function AboutLegalScreen({
  navigation,
}: RootStackScreenProps<'AboutLegal'>) {
  const insets = useSafeAreaInsets();
  const open = (url: string) => Linking.openURL(url).catch(() => {});

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <StackHeader title="About & Legal" onBack={navigation.goBack} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          {paddingBottom: insets.bottom + 28},
        ]}>
        {/* Identity card */}
        <View style={styles.idCard}>
          <View style={styles.mascotWrap}>
            <Mascot width={44} />
          </View>
          <Text style={styles.brand}>Flavours by DishDash</Text>
          <Text style={styles.brands}>Karaz · Jade · Bait Um Abdallah</Text>
          <View style={styles.versionPill}>
            <View style={styles.versionDot} />
            <Text style={styles.versionText}>VERSION {APP_VERSION}</Text>
          </View>
          <Text style={styles.build}>{BUILD_INFO}</Text>
        </View>

        <Text style={styles.sectionLabel}>LEGAL</Text>
        <View style={styles.card}>
          {LEGAL.map((item, i) => (
            <LinkRow
              key={item.label}
              label={item.label}
              first={i === 0}
              onPress={() => open(item.url)}
            />
          ))}
        </View>

        <Text style={styles.sectionLabel}>ABOUT</Text>
        <View style={styles.card}>
          {ABOUT.map((item, i) => ( 
            <View key={item.title}>
              {i > 0 ? <View style={styles.rowDivider} /> : null}
              <Text style={[styles.linkText, {paddingVertical: 10}]}>
                {item.title}
              </Text>
              <Text style={[styles.linkText, {paddingBottom: 16, color: colors.text.secondary}]}>
                {item.description}
              </Text>
            </View>
          ))}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>© 2026 DishDash Flavours</Text>
          <Text style={styles.footerText}>Made in the UAE with 🤍</Text>
        </View>
      </ScrollView>
    </View>
  );
}
         
           

function LinkRow({
  label,
  first,
  onPress,
}: {
  label: string;
  first: boolean;
  onPress: () => void;
}) {
  return (
    <>
      {!first ? <View style={styles.rowDivider} /> : null}
      <Pressable
        style={({pressed}) => [styles.linkRow, pressed && styles.pressed]}
        onPress={onPress}
        accessibilityRole="link">
        <Text style={styles.linkText}>{label}</Text>
        <Icon
          name="open-outline"
          size={18}
          color={colors.text.tertiary}
        />
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  scroll: {paddingHorizontal: 20, paddingTop: 4, gap: 14},
  idCard: {
    backgroundColor: colors.brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    paddingVertical: 26,
    alignItems: 'center',
    gap: 6,
  },
  mascotWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(158,211,135,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  brand: {
    fontFamily: fontFamily.displayBold,
    fontSize: 20,
    color: colors.text.primary,
  },
  brands: {
    fontFamily: fontFamily.displayItalic,
    fontSize: 13,
    color: colors.text.tertiary,
  },
  versionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(158,211,135,0.18)',
  },
  versionDot: {width: 6, height: 6, borderRadius: 3, backgroundColor: '#3f9d5c'},
  versionText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: '#3f9d5c',
  },
  build: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.tertiary,
    marginTop: 2,
  },
  sectionLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(28,35,48,0.45)',
    marginTop: 6,
  },
  card: {
    backgroundColor: colors.brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    paddingHorizontal: 18,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  linkText: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 14,
    color: colors.text.primary,
  },
  rowDivider: {height: 1, backgroundColor: 'rgba(28,35,48,0.06)'},
  pressed: {opacity: 0.6},
  footer: {alignItems: 'center', gap: 4, paddingTop: 12, paddingBottom: 4},
  footerText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.tertiary,
  },
});
