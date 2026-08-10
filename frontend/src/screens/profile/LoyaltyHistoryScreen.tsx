import React, {useMemo, useState} from 'react';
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
import {StackHeader} from '../../components';
import type {RootStackScreenProps} from '../../navigation/types';
import {useLoyalty} from '../../state/LoyaltyContext';
import {colors, fontFamily} from '../../theme';

/**
 * P7 · Loyalty History — a tier summary strip over the real point-history
 * ledger (GET /api/app/loyalty/point-history via LoyaltyContext). The All /
 * Earned / Redeemed chips filter by the sign of each entry's delta.
 */
type Filter = 'All' | 'Earned' | 'Redeemed';
const FILTERS: Filter[] = ['All', 'Earned', 'Redeemed'];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_ABBR: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** Pull a trailing "3 Jun 2026" style date out of the entry's sub-line. */
function parseEntryDate(sub: string): Date | null {
  const m = sub.match(/(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})/);
  if (!m) return null;
  const month = MONTH_ABBR[m[2].slice(0, 3).toLowerCase()];
  if (month === undefined) return null;
  return new Date(Number(m[3]), month, Number(m[1]));
}

/** Bucket a date into This Week / Last Week / <Month> like the Figma. */
function groupLabel(date: Date | null): string {
  if (!date) return 'Earlier';
  const now = new Date();
  const days = Math.floor((now.getTime() - date.getTime()) / 86400000);
  if (days <= 7) return 'This Week';
  if (days <= 14) return 'Last Week';
  const label = MONTHS[date.getMonth()];
  return date.getFullYear() === now.getFullYear()
    ? label
    : `${label} ${date.getFullYear()}`;
}

export function LoyaltyHistoryScreen({
  navigation,
}: RootStackScreenProps<'LoyaltyHistory'>) {
  const insets = useSafeAreaInsets();
  const {points, tier, next, pointsToNext, pointHistory, loaded} = useLoyalty();
  const [filter, setFilter] = useState<Filter>('All');

  // Filter, then bucket into ordered date groups (This Week → Last Week → month).
  const sections = useMemo(() => {
    const rows =
      filter === 'Earned'
        ? pointHistory.filter(e => e.delta > 0)
        : filter === 'Redeemed'
        ? pointHistory.filter(e => e.delta < 0)
        : pointHistory;

    const order: string[] = [];
    const byLabel = new Map<string, typeof rows>();
    rows.forEach(e => {
      const label = groupLabel(parseEntryDate(e.sub));
      if (!byLabel.has(label)) {
        byLabel.set(label, []);
        order.push(label);
      }
      byLabel.get(label)!.push(e);
    });
    return order.map(label => ({label, entries: byLabel.get(label)!}));
  }, [filter, pointHistory]);

  const hasRows = sections.length > 0;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <StackHeader title="Loyalty History" onBack={navigation.goBack} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          {paddingBottom: insets.bottom + 28},
        ]}>
        {/* Tier summary */}
        <View style={styles.summary}>
          <View>
            <Text style={styles.summaryTier}>
              {tier.name.toUpperCase()} MEMBER
            </Text>
            <View style={styles.summaryPts}>
              <Text style={styles.summaryPtsNum}>
                {points.toLocaleString()}
              </Text>
              <Text style={styles.summaryPtsLabel}>pts</Text>
            </View>
          </View>
          {next ? (
            <View style={styles.summaryNext}>
              <Text style={styles.summaryNextLabel}>
                NEXT: {next.name.toUpperCase()}
              </Text>
              <Text style={styles.summaryNextValue}>
                {pointsToNext.toLocaleString()} pts to go
              </Text>
            </View>
          ) : null}
        </View>

        {/* Filter chips */}
        <View style={styles.chips}>
          {FILTERS.map(f => {
            const on = f === filter;
            return (
              <Pressable
                key={f}
                onPress={() => setFilter(f)}
                style={[styles.chip, on && styles.chipOn]}
                accessibilityRole="button">
                <Text style={[styles.chipText, on && styles.chipTextOn]}>
                  {f}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Ledger */}
        {!loaded ? (
          <ActivityIndicator
            style={styles.loading}
            color={colors.brand.pistachio}
          />
        ) : !hasRows ? (
          <View style={styles.empty}>
            <Icon name="time-outline" size={30} color={colors.text.tertiary} />
            <Text style={styles.emptyText}>
              {filter === 'All'
                ? 'No activity yet. Earn points on your next order or dine-in.'
                : `No ${filter.toLowerCase()} activity yet.`}
            </Text>
          </View>
        ) : (
          sections.map(section => (
            <View key={section.label} style={styles.section}>
              <Text style={styles.sectionLabel}>
                {section.label.toUpperCase()}
              </Text>
              <View style={styles.card}>
                {section.entries.map((e, i) => {
                  const earn = e.delta > 0;
                  return (
                    <View key={e.id}>
                      {i > 0 ? <View style={styles.rowDivider} /> : null}
                      <View style={styles.entry}>
                        <View
                          style={[
                            styles.entryIcon,
                            {backgroundColor: earn ? '#e4f2e0' : '#eef1f6'},
                          ]}>
                          <Icon
                            name={earn ? 'arrow-up' : 'arrow-down'}
                            size={16}
                            color={earn ? '#3f9d5c' : '#8792a6'}
                          />
                        </View>
                        <View style={styles.entryText}>
                          <Text style={styles.entryTitle} numberOfLines={1}>
                            {e.title}
                          </Text>
                          <Text style={styles.entrySub} numberOfLines={1}>
                            {e.sub}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.entryDelta,
                            {color: earn ? '#3f9d5c' : colors.text.secondary},
                          ]}>
                          {earn ? '+' : ''}
                          {e.delta} pts
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  scroll: {paddingHorizontal: 20, paddingTop: 4, gap: 16},
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor:'white',
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  summaryTier: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: '#a97b3c',
  },
  summaryPts: {flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 4},
  summaryPtsNum: {
   // fontFamily: fontFamily.displayBold,
    fontSize: 25,
    color: colors.text.primary,
  },
  summaryPtsLabel: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 13,
    color: colors.text.secondary,
  },
  summaryNext: {alignItems: 'flex-end'},
  summaryNextLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 0.5,
    color: '#3f9d5c',
  },
  summaryNextValue: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 3,
  },
  chips: {flexDirection: 'row', gap: 10},
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.brand.white,
  },
  chipOn: {backgroundColor: colors.brand.navy, borderColor: colors.brand.navy},
  chipText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.text.secondary,
  },
  chipTextOn: {color: colors.brand.white},
  section: {gap: 8},
  sectionLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(28,35,48,0.45)',
  },
  loading: {paddingVertical: 40},
  empty: {alignItems: 'center', gap: 10, paddingVertical: 48, paddingHorizontal: 24},
  emptyText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  entry: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12},
  entryIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryText: {flex: 1, gap: 2},
  entryTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  entrySub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.secondary,
  },
  entryDelta: {fontFamily: fontFamily.bodyBold, fontSize: 14},
  rowDivider: {height: 1, backgroundColor: 'rgba(28,35,48,0.06)'},
});
