import React, {useState} from 'react';
import {
  ActivityIndicator,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {
  assetUrl,
  fetchPromotions,
  useRemote,
  type Promotion,
} from '../services/contentService';
import type {RootStackNavigationProp, TabParamList} from '../navigation/types';
import type {BrandKey} from '../data/menu';
import {colors, fontFamily} from '../theme';
import {GradientFill} from './GradientFill';

/**
 * "Made for you, habibi" carousel (Figma 1354:255). Banners are admin-managed
 * (GET /api/app/promotions) — each row picks its own presentation:
 *   • with an image  → Image Hero card (photo + scrim + gold eyebrow)
 *   • without one    → Statement card tinted by `background_color`
 * Swipe paging with dots, exactly as before.
 */
function Chip({label, dark}: {label: string; dark?: boolean}) {
  return (
    <View style={[styles.chip, dark && styles.chipDark]}>
      <Text style={styles.chipText}>{label}</Text>
    </View>
  );
}

function PromoCard({promo, width}: {promo: Promotion; width: number}) {
  const uri = assetUrl(promo.image_url);
  const cta = promo.cta_text ? `${promo.cta_text} →` : null;

  if (uri) {
    return (
      <View style={[styles.card, {width}]}>
        <GradientFill
          colors={['#734d33', '#33211a']}
          start={{x: 0, y: 0}}
          end={{x: 1, y: 1}}
        />
        <Image source={{uri}} style={styles.heroImg} resizeMode="cover" />
        <View style={styles.heroScrim}>
          <GradientFill
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']}
            start={{x: 0, y: 0}}
            end={{x: 0, y: 1}}
            locations={[0, 0.5, 1]}
          />
        </View>
        <View style={styles.heroContent}>
          {promo.description ? (
            <Text style={styles.eyebrowGold} numberOfLines={1}>
              {promo.description.toUpperCase()}
            </Text>
          ) : null}
          <Text style={styles.titleLight} numberOfLines={2}>
            {promo.title}
          </Text>
          {cta ? <Chip label={cta} /> : null}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        styles.statement,
        {width, backgroundColor: promo.background_color ?? colors.brand.teal},
      ]}>
      <Text style={styles.eyebrowPistachio} numberOfLines={1}>
        {(promo.promo_key ?? '').toUpperCase().replace(/-/g, ' ')}
      </Text>
      <Text style={styles.statementTitle} numberOfLines={2}>
        {promo.title}
      </Text>
      {promo.description ? (
        <Text style={styles.subLight} numberOfLines={2}>
          {promo.description}
        </Text>
      ) : null}
      {cta ? <Chip label={cta} /> : null}
    </View>
  );
}

/**
 * Admin-set `cta_destination` values that are really tabs inside MainTabs.
 * Keys are what the backend sends; values are the real tab route names.
 */
const TAB_DESTINATIONS: Record<string, keyof TabParamList> = {
  OrdersHome: 'Orders',
  LoyaltyHome: 'Loyalty',
  ReservationsHome: 'Reserve',
  HomeDashboard: 'Home',
  ProfileHome: 'Profile',
};

export function PromoCarousel({brand}: {brand?: BrandKey} = {}) {
  const {width} = useWindowDimensions();
  const navigation = useNavigation<RootStackNavigationProp>();
  const cardW = width - 80; // body padding 24 + peek of next card
  const [index, setIndex] = useState(0);
  const {data, loading, error, reload} = useRemote(
    () => fetchPromotions(brand),
    [brand],
  );
  const promos = data ?? [];

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / (cardW + 12)));
  };

  /**
   * `cta_destination` is a route name set by an admin, so it can't be
   * type-checked here — navigate defensively and ignore unknown routes.
   *
   * The admin uses screen-ish names ("OrdersHome") but those live as TABS
   * inside MainTabs under shorter names, so they must be mapped and pushed as
   * a nested navigate — a plain navigate('OrdersHome') silently does nothing.
   */
  const goTo = (promo: Promotion) => {
    const dest = promo.cta_destination;
    if (!dest) {
      return;
    }

    const tab = TAB_DESTINATIONS[dest];
    if (tab) {
      navigation.navigate('MainTabs', {screen: tab});
      return;
    }

    const params =
      dest === 'BrandPage' || dest === 'Search'
        ? {brand: (promo.brand_key ?? 'Karaz') as BrandKey}
        : undefined;
    try {
      (navigation.navigate as (name: string, params?: object) => void)(
        dest,
        params,
      );
    } catch {
      // Unknown/renamed route — leave the user where they are.
    }
  };

  if (loading) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.heading}>Made for you, habibi</Text>
        <View style={styles.stateBox}>
          <ActivityIndicator color={colors.brand.teal} />
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.heading}>Made for you, habibi</Text>
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>{error}</Text>
          <Pressable style={styles.retry} onPress={reload} accessibilityRole="button">
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // Nothing scheduled right now — drop the whole block rather than show an
  // empty rail with a heading.
  if (promos.length === 0) {
    return null;
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Made for you, habibi</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardW + 12}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={16}>
        {promos.map((promo, i) => (
          <Pressable
            key={promo.promo_key}
            onPress={() => goTo(promo)}
            disabled={!promo.cta_destination}
            accessibilityRole="button"
            accessibilityLabel={promo.title}
            // eslint-disable-next-line react-native/no-inline-styles
            style={{marginRight: i < promos.length - 1 ? 12 : 0}}>
            <PromoCard promo={promo} width={cardW} />
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {promos.map((promo, i) => (
          <View
            key={promo.promo_key}
            style={[styles.dot, i === index && styles.dotActive]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {gap: 12},
  heading: {
    fontFamily: fontFamily.displayBold,
    fontSize: 20,
    color: colors.text.primary,
  },
  stateBox: {
    height: 156, // matches the card height so the feed doesn't jump
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  stateText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.secondary,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  retry: {
    borderWidth: 1.5,
    borderColor: colors.brand.navy,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  retryText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.brand.navy,
  },
  card: {
    height: 156,
    borderRadius: 18,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  // shared chip
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brand.white,
    borderWidth: 1,
    borderColor: colors.brand.champagne,
    borderRadius: 99,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 2,
  },
  chipDark: {},
  chipText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 0.66,
    color: colors.brand.navy,
  },
  // image hero
  heroImg: {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.85},
  heroScrim: {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0},
  heroContent: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
    gap: 6,
  },
  eyebrowGold: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 9,
    letterSpacing: 1.08,
    color: '#e5c78c',
  },
  titleLight: {
    fontFamily: fontFamily.displayBold,
    fontSize: 18,
    color: '#ffffff',
  },
  // statement
  statement: {
    backgroundColor: colors.brand.teal,
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 8,
    padding: 22,
  },
  eyebrowPistachio: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 9,
    letterSpacing: 1.26,
    color: colors.brand.pistachio,
  },
  statementTitle: {
    fontFamily: fontFamily.displayBold,
    fontSize: 22,
    color: '#fff7eb',
  },
  subLight: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: 'rgba(255,247,235,0.75)',
  },
  dots: {flexDirection: 'row', justifyContent: 'center', gap: 6},
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E3CFBF' ,
  },
  dotActive: {
    width: 18,
    backgroundColor:'#E26949',
  },
});
