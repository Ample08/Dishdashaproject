import React from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import {fetchEarnWays, useRemote} from '../services/contentService';
import {colors, fontFamily} from '../theme';

/** Fallback glyph when a row has no admin-set `icon_key`. */
const DEFAULT_ICON = 'sparkles-outline';

/**
 * Earn Ways Sheet · Hi-Fi (Figma 2597:3270) — "Ways to earn points": champagne
 * quest cards, each with an icon, copy, and a secondary CTA.
 * Rendered as BottomSheet children (grabber/padding come from BottomSheet).
 *
 * Content is admin-managed — GET /api/app/loyalty/earn-ways.
 */
export function EarnWaysSheet({
  onClose,
  onFindBranch,
}: {
  onClose: () => void;
  onFindBranch?: () => void;
}) {
  const {data, loading, error, reload} = useRemote(fetchEarnWays, []);
  const earnWays = data ?? [];

  return (
    <View>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Ways to earn points</Text>
          <Text style={styles.subtitle}>Earn points to climb tiers and unlock more.</Text>
        </View>
        <Pressable style={styles.close} onPress={onClose} accessibilityLabel="Close">
          <Icon name="close" size={16} color={colors.text.secondary} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator color={colors.brand.navy} />
        </View>
      ) : error ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>{error}</Text>
          <Pressable style={styles.retry} onPress={reload} accessibilityRole="button">
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : earnWays.length === 0 ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>
            No earning options are available right now.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {earnWays.map(way => {
            // 'findBranch' is the one destination this sheet handles inline;
            // anything else just dismisses back to the host screen.
            const findBranch = way.cta_destination === 'findBranch';
            const sub =
              way.description ??
              (way.points > 0 ? `Earn ${way.points} pts` : '');

            return (
              <View key={way.earn_key} style={styles.card}>
                <View style={styles.iconCircle}>
                  <Icon
                    name={way.icon_key ?? DEFAULT_ICON}
                    size={20}
                    color={colors.brand.navy}
                  />
                </View>
                <View style={styles.cardText}>
                  <Text style={styles.cardTitle}>{way.title}</Text>
                  {sub ? <Text style={styles.cardSub}>{sub}</Text> : null}
                </View>
                {way.cta_text ? (
                  <Pressable
                    style={styles.cta}
                    onPress={findBranch ? onFindBranch : onClose}
                    accessibilityRole="button">
                    <Text style={styles.ctaText}>{way.cta_text}</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 16,
  },
  headerText: {flex: 1, gap: 4},
  title: {
    fontFamily: fontFamily.displayBlack,
    fontSize: 23,
    color: colors.brand.navy,
  },
  subtitle: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: 'rgba(28,36,48,0.6)',
  },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f5f5f7',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  stateBox: {alignItems: 'center', gap: 12, paddingVertical: 32},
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
  list: {gap: 10},
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.brand.champagne,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    borderRadius: 14,
    paddingLeft: 14,
    paddingRight: 12,
    paddingVertical: 14,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: {flex: 1, gap: 2},
  cardTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.navy,
  },
  cardSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: 'rgba(28,36,48,0.65)',
  },
  cta: {
    backgroundColor: colors.brand.white,
    borderWidth: 1.5,
    borderColor: colors.brand.navy,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  ctaText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.navy,
  },
});
