import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import {dashboardImages} from '../assets/dashboardImages';
import {BRANCHES, type Branch} from '../data/reservations';
import {hydrateBranches} from '../services/reservationService';
import {colors, fontFamily} from '../theme';

/**
 * Location / branch picker (Figma 1781:5). This is the single implementation —
 * the Home dashboard renders it too, replacing what used to be three separate
 * hardcoded copies of the branch list.
 *
 * Branches come from GET /api/app/branches via `hydrateBranches()`, which
 * refreshes the bundled catalogue in place (keeping the local photos) — see
 * services/reservationService. The bundled copy doubles as the offline
 * fallback, so a failed refresh still renders a usable list.
 */

export type BranchListState = {
  branches: Branch[];
  loading: boolean;
  /** True when the API refresh failed — the bundled catalogue is showing. */
  stale: boolean;
  reload: () => void;
};

/** Load the real branch catalogue, with a refresh/retry affordance. */
export function useBranchList(): BranchListState {
  const [branches, setBranches] = useState<Branch[]>(() => [...BRANCHES]);
  const [loading, setLoading] = useState(true);
  const [stale, setStale] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    hydrateBranches()
      .then(ok => {
        if (cancelled) return;
        setStale(!ok);
        // hydrateBranches patches BRANCHES in place — snapshot it so React
        // re-renders with the refreshed names/areas.
        setBranches([...BRANCHES]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [nonce]);

  const reload = useCallback(() => setNonce(n => n + 1), []);

  return {branches, loading, stale, reload};
}

export function BranchPickerSheet({
  selected,
  onSelect,
  onClose,
}: {
  selected: string;
  onSelect: (branch: string) => void;
  onClose: () => void;
}) {
  const {branches, loading, stale, reload} = useBranchList();

  return (
    <View>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Select location</Text>
          <Text style={styles.subtitle}>Pick a restaurant and branch</Text>
        </View>
        <Pressable style={styles.close} onPress={onClose} accessibilityLabel="Close">
          <Icon name="close" size={16} color={colors.text.secondary} />
        </Pressable>
      </View>

      <Pressable style={styles.locateBtn} accessibilityRole="button">
        <Text style={styles.locateText}>Use my current location</Text>
      </Pressable>

      <View style={styles.detected}>
        <View style={styles.detectedDot} />
        <Text style={styles.detectedText}>Detected: Al Nahda St, Dubai</Text>
      </View>

      {loading && branches.length === 0 ? (
        <View style={styles.stateBox}>
          <ActivityIndicator color={colors.brand.navy} />
        </View>
      ) : branches.length === 0 ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>No branches are available right now.</Text>
          <Pressable style={styles.retry} onPress={reload} accessibilityRole="button">
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {stale ? (
            <Pressable
              style={styles.staleRow}
              onPress={reload}
              accessibilityRole="button">
              <Icon name="refresh-outline" size={13} color={colors.text.secondary} />
              <Text style={styles.staleText}>
                Couldn't refresh branches — tap to retry
              </Text>
            </Pressable>
          ) : null}
          <BranchGroup
            title="OUR BRANCHES"
            branches={branches}
            selected={selected}
            onSelect={onSelect}
          />
        </>
      )}
    </View>
  );
}

function BranchGroup({
  title,
  branches,
  selected,
  onSelect,
}: {
  title: string;
  branches: Branch[];
  selected: string;
  onSelect: (branch: string) => void;
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.sectionLabel}>{title}</Text>
      {branches.map(b => {
        const isSelected = b.name === selected;

        return (
          <Pressable
            key={b.key}
            style={styles.row}
            onPress={() => onSelect(b.name)}
            accessibilityRole="button">
            <View style={styles.monogram}>
              <Image
                source={dashboardImages.karazLogo}
                style={styles.monogramLogo}
                resizeMode="contain"
              />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowName}>{b.name}</Text>
              <Text style={styles.rowAddress}>{b.address ?? b.area}</Text>
            </View>
            {isSelected ? (
              <View style={styles.check}>
                <Icon name="checkmark" size={15} color={colors.brand.navy} />
              </View>
            ) : (
              <Icon name="chevron-forward" size={18} color={colors.text.tertiary} />
            )}
          </Pressable>
        );
      })}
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
    fontFamily: fontFamily.displayBold,
    fontSize: 22,
    color: colors.text.primary,
  },
  subtitle: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.secondary,
  },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surface.input,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  locateBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.pistachio,
    borderRadius: 12,
    paddingVertical: 12,
  },
  locateText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.navy,
  },
  detected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 14,
  },
  detectedDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.text.secondary,
  },
  detectedText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    color: colors.text.secondary,
  },
  stateBox: {alignItems: 'center', gap: 12, paddingVertical: 32},
  stateText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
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
  staleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 10,
  },
  staleText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    color: colors.text.secondary,
  },
  group: {paddingBottom: 10},
  sectionLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.54,
    color: colors.text.tertiary,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e8dbc9',
  },
  monogram: {
    width: 40,
    height: 40,
    borderRadius: 4,
    backgroundColor: colors.brand.karaz,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  monogramLogo: {width: 30, height: 30},
  rowText: {flex: 1, gap: 2},
  rowName: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  rowAddress: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    lineHeight: 14,
    color: colors.text.secondary,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.brand.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
