import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import {
  fetchPromos,
  validatePromo,
  type PromoCode,
} from '../services/cartService';
import {colors, fontFamily, radius} from '../theme';

/**
 * Offers sheet — the promo codes available for this brand (GET /api/app/promos),
 * each checked against the current cart amount (POST /api/app/promo/validate) so
 * the user sees up-front what they'd save and why a code is not usable yet.
 */
type Checked = PromoCode & {
  valid: boolean;
  reason?: string;
  discountAmount?: number;
};

export function OffersSheet({
  brand,
  amount,
  onApply,
  onClose,
}: {
  brand?: string;
  /** Cart amount the codes are validated against (server subtotal). */
  amount: number;
  onApply: (code: string) => void;
  onClose: () => void;
}) {
  const [offers, setOffers] = useState<Checked[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchPromos(brand)
      .then(async list => {
        // Validate every code against the live cart amount, in parallel.
        const checked = await Promise.all(
          list.map(async p => {
            const v = await validatePromo(p.code, amount, brand);
            return {
              ...p,
              valid: v.valid,
              reason: v.reason,
              discountAmount: v.discountAmount,
            };
          }),
        );
        if (alive) {
          // Usable offers first, then the ones that need a bigger basket.
          setOffers(
            checked.sort((a, b) => Number(b.valid) - Number(a.valid)),
          );
        }
      })
      .finally(() => {
        if (alive) {
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [brand, amount]);

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.title}>Available offers</Text>
        <Pressable hitSlop={8} onPress={onClose} accessibilityLabel="Close">
          <Icon name="close" size={20} color={colors.text.secondary} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand.navy} />
        </View>
      ) : offers.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No offers available right now.</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}>
          {offers.map(o => (
            <Pressable
              key={o.code}
              style={[styles.card, !o.valid && styles.cardDisabled]}
              disabled={!o.valid}
              onPress={() => onApply(o.code)}
              accessibilityRole="button"
              accessibilityLabel={`Apply ${o.code}`}>
              <View style={styles.cardLeft}>
                <Icon
                  name="pricetag"
                  size={16}
                  color={o.valid ? colors.brand.navy : colors.text.tertiary}
                />
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.code}>{o.code}</Text>
                {o.desc ? <Text style={styles.desc}>{o.desc}</Text> : null}
                {o.valid ? (
                  o.discountAmount ? (
                    <Text style={styles.saves}>
                      Saves AED {o.discountAmount.toFixed(2)}
                    </Text>
                  ) : null
                ) : (
                  <Text style={styles.reason}>
                    {o.reason ?? 'Not applicable to this order'}
                  </Text>
                )}
              </View>
              {o.valid ? (
                <Text style={styles.apply}>Apply</Text>
              ) : (
                <Icon
                  name="lock-closed-outline"
                  size={15}
                  color={colors.text.tertiary}
                />
              )}
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {maxHeight: 460},
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
  title: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 17,
    color: colors.text.primary,
  },
  center: {paddingVertical: 32, alignItems: 'center'},
  emptyText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: colors.text.secondary,
  },
  list: {gap: 10, paddingBottom: 8},
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.brand.white,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  cardDisabled: {opacity: 0.55},
  cardLeft: {width: 20, alignItems: 'center'},
  cardBody: {flex: 1, gap: 2},
  code: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    letterSpacing: 0.5,
    color: colors.text.primary,
  },
  desc: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.secondary,
  },
  saves: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.status.success,
  },
  reason: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11.5,
    color: colors.text.tertiary,
  },
  apply: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.karaz,
  },
});
