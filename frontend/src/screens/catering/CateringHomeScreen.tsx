import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import {Shimmer} from '../../components/Shimmer';
import {FeatureRow} from '../../components/catering/FeatureRow';
import {HeroVideo} from '../../components/catering/HeroVideo';
import {fetchCateringContent, useRemote} from '../../services/contentService';
import type {RootStackScreenProps} from '../../navigation/types';
import {colors, fontFamily} from '../../theme';

const HERO_HEIGHT = 300;
const BLUE = colors.brand.umabdallah;

/** Static section copy from the design; the data underneath is server-owned. */
const REVIEW_KICKER = 'LOVED BY OUR CUSTOMERS';
const REVIEW_HEADLINE = 'Real reviews from real events';
const REVIEW_SUB = "From weddings to corporate events here's what guests say.";
const REVIEW_SEE_ALL = 'Read all review on Google';

/** Feature rows have no per-item icon in the API — reuse the design order. */
const FEATURE_ICONS = [
  'restaurant-outline',
  'calendar-outline',
  'car-outline',
  'sparkles-outline',
];

/** 'Layla Ahmed' → 'LA' for the avatar fallback. */
function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('');
}

function Stars({size = 13, count = 5}: {size?: number; count?: number}) {
  const filled = Math.max(0, Math.min(5, Math.round(count)));
  return (
    <View style={styles.stars}>
      {Array.from({length: 5}).map((_, i) => (
        <Icon
          key={i}
          name={i < filled ? 'star' : 'star-outline'}
          size={size}
          color={BLUE}
        />
      ))}
    </View>
  );
}

/**
 * UA1 · Catering Home (Bait Um Abdallah) — Figma 6522:27094.
 * Looping hero reel, a cream panel with brand identity + Back / My Inquiries
 * pills, three feature rows, a reviews block (aggregate + testimonials) and the
 * pinned "Get a Catering Inquiry" CTA. Accent colour is Um Abdallah blue.
 */
export function CateringHomeScreen({
  navigation,
}: RootStackScreenProps<'CateringHome'>) {
  const insets = useSafeAreaInsets();
  const {data: content, loading, error, reload} = useRemote(
    fetchCateringContent,
    [],
  );

  const features = content?.features ?? [];
  const testimonials = content?.testimonials ?? [];
  const faqs = content?.faqs ?? [];

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingBottom: insets.bottom + 110}}>
        {/* Hero video */}
        <HeroVideo height={HERO_HEIGHT} />

        {/* Cream panel overlapping the hero */}
        <View style={styles.panel}>
          {/* Back / My Inquiries */}
          <View style={styles.iconRow}>
            <Pressable
              style={styles.pill}
              onPress={() => navigation.goBack()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Go back">
              <Icon name="chevron-back" size={16} color={colors.brand.navy} />
              <Text style={styles.pillText}>Back</Text>
            </Pressable>

            <Pressable
              style={styles.pill}
              onPress={() => navigation.navigate('MyCateringInquiries')}
              hitSlop={8}
              accessibilityRole="button">
              <Icon name="reader-outline" size={16} color={BLUE} />
              <Text style={[styles.pillText, {color: BLUE}]}>My Inquiries</Text>
            </Pressable>
          </View>

          {/* Brand identity */}
          <Text style={styles.brand}>Bait Um Abdallah</Text>
          <Text style={styles.service}>Catering Service</Text>
          <Text style={styles.tagline}>
            {content?.description?.trim() ||
              'Let Bait Um Abdallah bring the warmth of authentic Arabic hospitality to your next gathering from intimate dinners to grand celebrations.'}
          </Text>

          {loading ? (
            <View style={styles.stateBox}>
              <ActivityIndicator color={BLUE} />
            </View>
          ) : error ? (
            <View style={styles.stateBox}>
              <Text style={styles.stateText}>{error}</Text>
              <Pressable style={styles.retry} onPress={reload} accessibilityRole="button">
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Features */}
              {features.length > 0 ? (
                <View style={styles.features}>
                  {features.map((title, i) => (
                    <FeatureRow
                      key={title}
                      icon={FEATURE_ICONS[i % FEATURE_ICONS.length]}
                      title={title}
                      sub=""
                    />
                  ))}
                </View>
              ) : null}

              <View style={styles.divider} />

              {/* Reviews */}
              <Text style={styles.kicker}>{REVIEW_KICKER}</Text>
              <Text style={styles.reviewsTitle}>{REVIEW_HEADLINE}</Text>
              <Text style={styles.reviewsSub}>{REVIEW_SUB}</Text>

              {/* Aggregate rating */}
              {content?.rating ? (
                <View style={styles.aggregate}>
                  <View style={styles.aggregateTop}>
                    <Text style={styles.aggregateScore}>
                      {content.rating.toFixed(1)}
                    </Text>
                    <View style={styles.aggregateStack}>
                      <Stars size={14} count={content.rating} />
                      {content.rating_count ? (
                        <Text style={styles.aggregateCount}>
                          Based on {content.rating_count} events
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <Pressable style={styles.seeAllRow} hitSlop={6} accessibilityRole="button">
                    <Text style={styles.seeAll}>{REVIEW_SEE_ALL}</Text>
                    <Icon name="arrow-forward" size={14} color={BLUE} />
                  </Pressable>
                </View>
              ) : null}

              {/* Review cards */}
              {testimonials.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.reviewCards}>
                  {testimonials.map(t => (
                    <View key={`${t.name}-${t.quote}`} style={styles.reviewCard}>
                      <View style={styles.reviewTop}>
                        <Stars size={13} count={t.rating} />
                      </View>
                      <Text style={styles.reviewQuote}>{t.quote}</Text>
                      <View style={styles.reviewAuthor}>
                        <View style={styles.avatar}>
                          <Text style={styles.avatarText}>{initialsOf(t.name)}</Text>
                        </View>
                        <View style={styles.nameStack}>
                          <Text style={styles.reviewName}>{t.name}</Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              ) : (
                <Text style={styles.emptyText}>
                  No reviews have been published yet.
                </Text>
              )}

             
            </>
          )}
        </View>
      </ScrollView>

      {/* Pinned CTA */}
      <View style={[styles.ctaBar, {paddingBottom: insets.bottom + 12}]}>
        <Pressable
          style={({pressed}) => [styles.cta, pressed && styles.ctaPressed]}
          onPress={() => navigation.navigate('CateringStep1')}
          accessibilityRole="button">
          <Text style={styles.ctaText}>Get a Catering Inquiry</Text>
          <Shimmer />
        </Pressable>
      </View>
    </View>
  );
}

const MUTED = 'rgba(28,35,48,0.55)';

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},

  panel: {
    marginTop: -24,
    backgroundColor: colors.brand.ivory,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  iconRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 12,
    paddingRight: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.brand.white,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.1)',
  },
  pillText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.brand.navy,
  },

  brand: {
    fontFamily: fontFamily.displayBold,
    fontSize: 40,
    lineHeight: 48,
    color: colors.text.primary,
  },
  service: {
    fontFamily: fontFamily.displayBold,
    fontSize: 20,
    color: BLUE,
    marginTop: 2,
  },
  tagline: {
    fontFamily: fontFamily.bodyRegular,
    fontStyle: 'italic',
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(28,36,48,0.65)',
    marginTop: 8,
  },

  features: {marginTop: 12},

  stateBox: {alignItems: 'center', gap: 12, paddingVertical: 40},
  stateText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(28,36,48,0.65)',
    textAlign: 'center',
  },
  retry: {
    borderWidth: 1.5,
    borderColor: BLUE,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryText: {fontFamily: fontFamily.bodyBold, fontSize: 13, color: BLUE},
  emptyText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: 'rgba(28,36,48,0.55)',
    marginTop: 14,
  },

  faqs: {marginTop: 12, gap: 12},
  faq: {
    backgroundColor: colors.brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.08)',
    padding: 16,
    gap: 6,
  },
  faqQ: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  faqA: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    lineHeight: 18,
    color: 'rgba(28,36,48,0.7)',
  },

  divider: {
    height: 1,
    backgroundColor: 'rgba(28,35,48,0.1)',
    marginVertical: 16,
  },

  kicker: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.54,
    color: BLUE,
  },
  reviewsTitle: {
    fontFamily: fontFamily.displayBold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.text.primary,
    marginTop: 6,
  },
  reviewsSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: 'rgba(28,36,48,0.65)',
    marginTop: 6,
  },

  aggregate: {
    marginTop: 12,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 8,
    backgroundColor: colors.brand.white,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.06)',
  },
  aggregateTop: {flexDirection: 'row', alignItems: 'center', gap: 12},
  aggregateScore: {
    fontFamily: fontFamily.displayBold,
    fontSize: 28,
    color: colors.text.primary,
  },
  aggregateStack: {flex: 1, gap: 2},
  aggregateCount: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12,
    color: 'rgba(28,35,48,0.6)',
  },
  seeAllRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  seeAll: {fontFamily: fontFamily.bodyBold, fontSize: 13, color: BLUE},

  stars: {flexDirection: 'row', alignItems: 'center', gap: 3},

  reviewCards: {gap: 8, paddingTop: 12, paddingRight: 20},
  reviewCard: {
    width: 300,
    backgroundColor: colors.brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.08)',
    padding: 18,
    gap: 12,
  },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewDate: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 11,
    color: 'rgba(28,35,48,0.5)',
  },
  reviewQuote: {
    fontFamily: fontFamily.displayItalic,
    fontSize: 14,
    lineHeight: 22,
    color: 'rgba(28,35,48,0.85)',
  },
  reviewAuthor: {flexDirection: 'row', alignItems: 'center', gap: 10},
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.text.inverse,
  },
  nameStack: {flex: 1, gap: 2},
  reviewName: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 13,
    color: colors.text.primary,
  },
  reviewEvent: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: MUTED,
  },

  ctaBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: colors.brand.ivory,
    borderTopWidth: 1,
    borderTopColor: 'rgba(28,35,48,0.06)',
  },
  cta: {
    height: 45,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: colors.brand.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(107,77,26,1)',
    shadowOpacity: 0.22,
    shadowRadius: 7,
    shadowOffset: {width: 0, height: 6},
    elevation: 4,
  },
  ctaPressed: {opacity: 0.9},
  ctaText: {
    zIndex: 2,
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    color: colors.brand.navy,
  },
});
