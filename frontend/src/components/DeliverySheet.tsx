import React from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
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
import {
  assetUrl,
  fetchDeliveryPartners,
  useRemote,
  type DeliveryPartner,
} from '../services/contentService';
import type {BrandKey} from '../data/menu';
import {colors, fontFamily} from '../theme';

/**
 * 22 · Delivery Partners (Figma 6522:21646) — "Prefer delivery?" full-screen
 * modal shown when the Delivery toggle is tapped on the Brand Page. Ivory
 * background, close button top-right, and the partner list on white cards.
 *
 * Partners are admin-managed — GET /api/app/delivery-partners.
 */

/**
 * Brand tints for the logo tile fallback, so when the admin hasn't uploaded a
 * `logo_url` we still show a coloured branded chip (matching Figma) instead of
 * dark truncated text on a pale box. Matched by a substring of the name.
 */
const PARTNER_TINTS: {match: string; bg: string; fg: string}[] = [
  {match: 'talabat', bg: '#FF5A00', fg: '#FFFFFF'},
  {match: 'careem', bg: '#00A551', fg: '#FFFFFF'},
  {match: 'noon', bg: '#FEEE00', fg: '#111111'},
  {match: 'deliveroo', bg: '#00CCBC', fg: '#FFFFFF'},
  {match: 'keeta', bg: '#00B14F', fg: '#FFFFFF'},
];

function tintFor(name: string): {bg: string; fg: string} {
  const n = name.toLowerCase();
  return (
    PARTNER_TINTS.find(t => n.includes(t.match)) ?? {
      bg: colors.brand.navy,
      fg: colors.brand.ivory,
    }
  );
}

/**
 * Try the native app first (`deep_link`), fall back to the website. Linking
 * only tells us a scheme *can* be opened, so a failed open also falls back.
 */
async function openPartner(partner: DeliveryPartner) {
  const targets = [partner.deep_link, partner.web_url].filter(
    (url): url is string => Boolean(url),
  );
  for (const url of targets) {
    try {
      if (await Linking.canOpenURL(url)) {
        await Linking.openURL(url);
        return true;
      }
    } catch {
      // Try the next target.
    }
  }
  Toast.show({
    type: 'error',
    text1: `Could not open ${partner.name}`,
    text2: 'The app or link is unavailable on this device.',
  });
  return false;
}

export function DeliverySheet({
  visible,
  onClose,
  brand,
}: {
  visible: boolean;
  onClose: () => void;
  brand?: BrandKey;
}) {
  const insets = useSafeAreaInsets();
  // Deferred until the modal is actually opened.
  const {data, loading, error, reload} = useRemote(
    () => fetchDeliveryPartners(brand),
    [brand],
    visible,
  );
  const partners = data ?? [];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={[styles.root, {paddingTop: insets.top}]}>
        <StatusBar barStyle="dark-content" />

        <View style={styles.topBar}>
          <Pressable style={styles.close} onPress={onClose} accessibilityLabel="Close">
            <Icon name="close" size={20} color={colors.brand.ivory} />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            {paddingBottom: insets.bottom + 24},
          ]}>
          <Text style={styles.eyebrow}>DELIVERY</Text>
          <Text style={styles.title}>Prefer delivery?</Text>
          <Text style={styles.subtitle}>
            Karaz menu lives on our delivery partners. Pick one to order food
            straight to your doorstep.
          </Text>

          <Text style={styles.sectionLabel}>OUR PARTNERS</Text>

          {loading ? (
            <View style={styles.stateBox}>
              <ActivityIndicator color={colors.brand.teal} />
            </View>
          ) : error ? (
            <View style={styles.stateBox}>
              <Text style={styles.stateText}>{error}</Text>
              <Pressable style={styles.retry} onPress={reload} accessibilityRole="button">
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : partners.length === 0 ? (
            <View style={styles.stateBox}>
              <Text style={styles.stateText}>
                No delivery partners are available for this brand yet.
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {partners.map(p => {
                const logo = assetUrl(p.logo_url);
                const canOpen = Boolean(p.deep_link || p.web_url);
                const tint = tintFor(p.name);

                return (
                  <View key={p.partner_key} style={styles.row}>
                    <View
                      style={[
                        styles.logo,
                        !logo && {backgroundColor: tint.bg},
                      ]}>
                      {logo ? (
                        <Image
                          source={{uri: logo}}
                          style={styles.logoImage}
                          resizeMode="contain"
                        />
                      ) : (
                        <Text
                          style={[styles.logoText, {color: tint.fg}]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.7}>
                          {p.name}
                        </Text>
                      )}
                    </View>
                    <Text style={styles.partnerName}>{p.name}</Text>
                    <Pressable
                      style={[styles.orderBtn, !canOpen && styles.orderBtnDisabled]}
                      disabled={!canOpen}
                      onPress={async () => {
                        const opened = await openPartner(p);
                        if (opened) {
                          onClose();
                        }
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Order from ${p.name}`}>
                      <Text style={styles.orderText}>Order now</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.brand.ivory,
  },
  topBar: {
    height: 48,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  eyebrow: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: colors.brand.teal,
  },
  title: {
    fontFamily: fontFamily.displayBlack,
    fontSize: 30,
    color: colors.text.primary,
    marginTop: 10,
  },
  subtitle: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text.secondary,
    marginTop: 8,
  },
  sectionLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: colors.text.tertiary,
    marginTop: 24,
    marginBottom: 12,
  },
  list: {gap: 12},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.brand.white,
    borderRadius: 14,
    padding: 12,
    shadowColor: 'rgba(13,33,43,1)',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 2},
    elevation: 1,
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    backgroundColor: colors.brand.ivory,
    overflow: 'hidden',
  },
  logoImage: {width: '100%', height: '100%'},
  logoText: {
    fontFamily: fontFamily.bodyBlack,
    fontSize: 12,
    color: colors.brand.navy,
    textAlign: 'center',
  },
  stateBox: {alignItems: 'center', gap: 12, paddingVertical: 36},
  stateText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  retry: {
    borderWidth: 1.5,
    borderColor: colors.brand.navy,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.navy,
  },
  partnerName: {
    flex: 1,
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
  },
  orderBtn: {
    borderWidth: 1.5,
    borderColor: colors.brand.navy,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  orderBtnDisabled: {opacity: 0.4},
  orderText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.navy,
  },
});
