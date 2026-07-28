import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import {Dirham} from '../../components/Dirham';
import {GradientFill} from '../../components/GradientFill';
import {findItem} from '../../data/menu';
import {
  fetchDish,
  fetchDishOptions,
  type DishOptions,
} from '../../services/menuService';
import type {RootStackScreenProps} from '../../navigation/types';
import {useCart} from '../../state/CartContext';
import {colors, fontFamily, radius} from '../../theme';

/**
 * 23 · Karaz Dish Detail (Figma 1812:1972)
 * Full-bleed hero image with a floating close button, an ivory panel that
 * overlaps the image with rounded top corners (name · price · description ·
 * meta chips · customisations) and a sticky bottom add-to-cart bar with a
 * quantity stepper and the live line total.
 */
const DISCOUNT_RED = '#f24d4d';

export function DishDetailScreen({
  navigation,
  route,
}: RootStackScreenProps<'DishDetail'>) {
  const insets = useSafeAreaInsets();
    const {width} = useWindowDimensions();
    const heroHeight = Math.min(330, Math.max(245, width * 0.72));
  const {add} = useCart();
  // Seed from the bundled catalog for an instant render, then freshen from
  // GET /api/app/menu/{slug} (live price · sold-out · description).
  const [item, setItem] = useState(() => findItem(route.params.itemId));

  useEffect(() => {
    let alive = true;
    fetchDish(route.params.itemId).then(fresh => {
      if (alive && fresh) {
        setItem(fresh);
      }
    });
    return () => {
      alive = false;
    };
  }, [route.params.itemId]);

  const [qty, setQty] = useState(1);
  const [expanded, setExpanded] = useState(false);
  // Full line count of the description (measured once, unclamped) so the
  // Read more/less toggle only shows when the text actually overflows 4 lines.
  const [descLines, setDescLines] = useState<number | null>(null);

  // Real modifier pickers + add-ons from GET /api/app/menu/{slug}/options.
  const [options, setOptions] = useState<DishOptions | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(true);
  /** group_key -> chosen option_key(s). */
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [chosenAddons, setChosenAddons] = useState<string[]>([]);
  const [note, setNote] = useState('');
  /** group_key of a required group the user hasn't answered yet. */
  const [missingGroup, setMissingGroup] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoadingOptions(true);
    fetchDishOptions(route.params.itemId)
      .then(opts => {
        if (!alive) {
          return;
        }
        setOptions(opts);
        // Pre-select every group's default (available ones only).
        if (opts) {
          const defaults: Record<string, string[]> = {};
          opts.groups.forEach(g => {
            const picks = g.options
              .filter(o => o.isDefault && o.isAvailable)
              .map(o => o.optionKey);
            defaults[g.groupKey] =
              g.selectionType === 'single' ? picks.slice(0, 1) : picks;
          });
          setSelected(defaults);
        }
      })
      .finally(() => {
        if (alive) {
          setLoadingOptions(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [route.params.itemId]);

  const basePrice = options?.basePrice ?? item?.price ?? 0;

  // Live total: base + every selected option's extra + every add-on, × qty.
  const unitPrice = useMemo(() => {
    let sum = basePrice;
    options?.groups.forEach(g => {
      (selected[g.groupKey] ?? []).forEach(key => {
        const opt = g.options.find(o => o.optionKey === key);
        sum += opt?.extraPrice ?? 0;
      });
    });
    options?.addons.forEach(a => {
      if (chosenAddons.includes(a.addonKey)) {
        sum += a.price;
      }
    });
    return sum;
  }, [basePrice, options, selected, chosenAddons]);

  if (!item) {
    return null;
  }

  const total = unitPrice * qty;
  const discounted = item.oldPrice != null;
  const fmt = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(2));

  const toggleOption = (
    groupKey: string,
    optionKey: string,
    selectionType: 'single' | 'multi',
    maxSelect: number | null,
  ) => {
    setMissingGroup(null);
    setSelected(prev => {
      const current = prev[groupKey] ?? [];
      if (selectionType === 'single') {
        return {...prev, [groupKey]: [optionKey]};
      }
      if (current.includes(optionKey)) {
        return {...prev, [groupKey]: current.filter(k => k !== optionKey)};
      }
      // Respect max_select — ignore the tap once the group is full.
      if (maxSelect != null && current.length >= maxSelect) {
        return prev;
      }
      return {...prev, [groupKey]: [...current, optionKey]};
    });
  };

  const toggleAddon = (addonKey: string) =>
    setChosenAddons(prev =>
      prev.includes(addonKey)
        ? prev.filter(k => k !== addonKey)
        : [...prev, addonKey],
    );

  const onAdd = async () => {
    if (adding) {
      return;
    }

    // Block on any unanswered required group (the server enforces this too and
    // answers 400 "Please select a <label>").
    const missing = (options?.groups ?? []).find(
      g => g.isRequired && (selected[g.groupKey] ?? []).length === 0,
    );
    if (missing) {
      setMissingGroup(missing.groupKey);
      Toast.show({
        type: 'error',
        text1: `Please select a ${missing.label}`,
        text2: 'It’s required for this dish.',
      });
      return;
    }

    // Object form: {spice: 'hot'} for single-select, {sides: [...]} for multi.
    const payloadOptions: Record<string, string | string[]> = {};
    (options?.groups ?? []).forEach(g => {
      const picks = selected[g.groupKey] ?? [];
      if (!picks.length) {
        return;
      }
      payloadOptions[g.groupKey] =
        g.selectionType === 'single' ? picks[0] : picks;
    });

    setAdding(true);
    const result = await add({
      slug: item.id,
      qty,
      options: payloadOptions,
      addons: chosenAddons,
      special_instructions: note.trim() || undefined,
    });
    setAdding(false);

    if (!result.ok) {
      if (result.message && result.message !== 'Cancelled') {
        Toast.show({type: 'error', text1: 'Could not add to cart', text2: result.message});
      }
      return;
    }
    navigation.goBack();
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingBottom: insets.bottom + 96}}>
        {/* Hero image */}
       <View style={[styles.hero, {height: heroHeight}]}>
  <Image source={item.image} style={styles.heroImage} resizeMode="cover" />

  <View style={styles.heroFade}>
    <GradientFill
      colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.25)']}
      locations={[0, 1]}
      start={{x: 0, y: 0}}
      end={{x: 0, y: 1}}
    />
  </View>
</View>

        {/* Overlapping panel */}
        <View style={styles.panel}>
          {/* Dish identity */}
          <View style={styles.identity}>
            <Text style={styles.name}>{item.name}</Text>

            <View style={styles.priceRow}>
              {discounted ? (
                <>
                  <Dirham size={11} color="rgba(28,36,48,0.4)" />
                  <Text style={styles.priceOld}>{item.oldPrice}</Text>
                </>
              ) : null}
              <Dirham size={15} color={colors.text.primary} />
              <Text style={styles.price}>{fmt(basePrice)}</Text>
              {item.discountPct ? (
                <View style={styles.discountChip}>
                  <Text style={styles.discountText}>−{item.discountPct}%</Text>
                </View>
              ) : null}
            </View>

            <Text
              style={styles.desc}
              numberOfLines={descLines == null ? undefined : expanded ? undefined : 4}
              onTextLayout={e => {
                if (descLines == null) {
                  setDescLines(e.nativeEvent.lines.length);
                }
              }}>
              {item.desc}
            </Text>
            {descLines != null && descLines > 4 ? (
              <Pressable onPress={() => setExpanded(e => !e)} hitSlop={8}>
                <Text style={styles.readMore}>
                  {expanded ? 'Read less ›' : 'Read more ›'}
                </Text>
              </Pressable>
            ) : null}

          </View>

          {/* Customisations — real modifier groups + add-ons from the API */}
          <View style={styles.customisations}>
            {loadingOptions ? (
              <View style={styles.optionsLoading}>
                <ActivityIndicator color={colors.brand.navy} />
              </View>
            ) : null}

            {options?.groups.map(group => {
              const picks = selected[group.groupKey] ?? [];
              const single = group.selectionType === 'single';
              const full =
                !single &&
                group.maxSelect != null &&
                picks.length >= group.maxSelect;

              return (
                <View key={group.groupKey} style={styles.card}>
                  <View style={styles.cardHead}>
                    <Text style={styles.cardTitle}>{group.label}</Text>
                    {group.isRequired ? (
                      <View style={styles.requiredPill}>
                        <Text style={styles.requiredText}>Required</Text>
                      </View>
                    ) : (
                      <View style={styles.optionalPill}>
                        <Text style={styles.optionalText}>Optional</Text>
                      </View>
                    )}
                  </View>

                  {!single && group.maxSelect != null ? (
                    <Text style={styles.groupHint}>
                      Choose up to {group.maxSelect}
                    </Text>
                  ) : null}

                  {missingGroup === group.groupKey ? (
                    <Text style={styles.groupError}>
                      Please select a {group.label}
                    </Text>
                  ) : null}

                  <View>
                    {group.options.map((opt, i) => {
                      const on = picks.includes(opt.optionKey);
                      // Unavailable options, and extra picks past max_select.
                      const disabled = !opt.isAvailable || (full && !on);
                      return (
                        <View key={opt.optionKey}>
                          {i > 0 ? <View style={styles.cardDivider} /> : null}
                          <Pressable
                            style={[styles.optionRow, disabled && styles.optionRowOff]}
                            disabled={disabled}
                            accessibilityRole={single ? 'radio' : 'checkbox'}
                            accessibilityState={{selected: on, disabled}}
                            onPress={() =>
                              toggleOption(
                                group.groupKey,
                                opt.optionKey,
                                group.selectionType,
                                group.maxSelect,
                              )
                            }>
                            <View style={styles.sideLabelRow}>
                              <Text style={styles.optionLabel}>{opt.label}</Text>
                              {opt.extraPrice > 0 ? (
                                <>
                                  <Text style={styles.sidePlus}>+</Text>
                                  <Dirham size={11} color={colors.brand.karaz} />
                                  <Text style={styles.sidePrice}>
                                    {fmt(opt.extraPrice)}
                                  </Text>
                                </>
                              ) : null}
                              {!opt.isAvailable ? (
                                <Text style={styles.soldOutText}>Unavailable</Text>
                              ) : null}
                            </View>
                            {single ? (
                              <View style={[styles.radio, on && styles.radioOn]}>
                                {on ? <View style={styles.radioDot} /> : null}
                              </View>
                            ) : (
                              <View style={[styles.checkbox, on && styles.checkboxOn]}>
                                {on ? (
                                  <Icon
                                    name="checkmark"
                                    size={14}
                                    color={colors.brand.ivory}
                                  />
                                ) : null}
                              </View>
                            )}
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })}

            {/* Add-ons */}
            {options?.addons.length ? (
              <View style={styles.card}>
                <View style={styles.cardHead}>
                  <Text style={styles.cardTitle}>Add-ons</Text>
                  <View style={styles.optionalPill}>
                    <Text style={styles.optionalText}>Optional</Text>
                  </View>
                </View>
                <View>
                  {options.addons.map((addon, i) => {
                    const on = chosenAddons.includes(addon.addonKey);
                    return (
                      <View key={addon.addonKey}>
                        {i > 0 ? <View style={styles.cardDivider} /> : null}
                        <Pressable
                          style={styles.optionRow}
                          accessibilityRole="checkbox"
                          accessibilityState={{selected: on}}
                          onPress={() => toggleAddon(addon.addonKey)}>
                          <View style={styles.sideLabelRow}>
                            <Text style={styles.optionLabel}>{addon.name}</Text>
                            <Text style={styles.sidePlus}>+</Text>
                            <Dirham size={11} color={colors.brand.karaz} />
                            <Text style={styles.sidePrice}>{fmt(addon.price)}</Text>
                          </View>
                          <View style={[styles.checkbox, on && styles.checkboxOn]}>
                            {on ? (
                              <Icon
                                name="checkmark"
                                size={14}
                                color={colors.brand.ivory}
                              />
                            ) : null}
                          </View>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Note for the kitchen — sent as special_instructions */}
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>Special instructions</Text>
                <View style={styles.optionalPill}>
                  <Text style={styles.optionalText}>Optional</Text>
                </View>
              </View>
              <TextInput
                style={styles.noteInput}
                value={note}
                onChangeText={t => setNote(t.slice(0, 120))}
                placeholder="No onions, extra napkins…"
                placeholderTextColor={colors.text.tertiary}
                multiline
              />
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Floating close button */}
      <Pressable
        style={[styles.closeBtn, {top: insets.top + 8}]}
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
        accessibilityLabel="Close">
        <Icon name="close" size={20} color={colors.text.primary} />
      </Pressable>

      {/* Sticky add-to-cart bar */}
      <View style={[styles.stickyBar, {paddingBottom: insets.bottom + 12}]}>
        <View style={styles.stepper}>
          <Pressable
            onPress={() => setQty(q => Math.max(1, q - 1))}
            hitSlop={8}
            style={styles.stepBtn}
            accessibilityLabel="Decrease quantity">
            <Text style={styles.stepSign}>−</Text>
          </Pressable>
          <Text style={styles.stepQty}>{qty}</Text>
          <Pressable
            onPress={() => setQty(q => q + 1)}
            hitSlop={8}
            style={styles.stepBtn}
            accessibilityLabel="Increase quantity">
            <Text style={styles.stepSign}>+</Text>
          </Pressable>
        </View>

        <Pressable
          style={[styles.cta, adding && styles.ctaDisabled]}
          disabled={adding}
          onPress={onAdd}
          accessibilityRole="button">
          <Text style={styles.ctaText}>
            {adding ? 'Adding…' : 'Add to cart  ·'}
          </Text>
          {!adding ? (
            <>
              <Dirham size={15} color={colors.brand.navy} />
              <Text style={styles.ctaText}>{fmt(total)}</Text>
            </>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
 hero: {
  width: '100%',
  backgroundColor: colors.brand.navy,
  overflow: 'hidden',
},

heroImage: {
  width: '100%',
  height: '100%',
},

heroFade: {position: 'absolute', left: 0, right: 0, bottom: 0,},

panel: {
  marginTop: -28,
  backgroundColor: colors.brand.ivory,
  borderTopLeftRadius: 24,
  borderTopRightRadius: 24,
  paddingTop: 18,
},
  // heroFade: {position: 'absolute', left: 0, right: 0, bottom: 0, height: 80},
  // panel: {
  //   marginTop: -24,
  //   backgroundColor: colors.brand.ivory,
  //   borderTopLeftRadius: 24,
  //   borderTopRightRadius: 24,
  //   paddingTop: 18,
  // },
  identity: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 10,
  },
  name: {
    fontFamily: fontFamily.displayBold,
    fontSize: 32,
    lineHeight: 38,
    color: colors.text.primary,
  },
  priceRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  priceOld: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 16,
    color: 'rgba(28,36,48,0.4)',
    textDecorationLine: 'line-through',
    marginLeft: 2,
  },
  price: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 18,
    color: colors.text.primary,
    marginLeft: 2,
  },
  discountChip: {
    backgroundColor: DISCOUNT_RED,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  discountText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    color: colors.brand.white,
  },
  desc: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    lineHeight: 22,
    color: colors.text.secondary,
  },
  readMore: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.karaz,
  },
  optionsLoading: {paddingVertical: 24, alignItems: 'center'},
  groupHint: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: -4,
  },
  groupError: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.status.error,
    marginTop: -4,
  },
  optionRowOff: {opacity: 0.4},
  soldOutText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    color: colors.text.tertiary,
  },
  noteInput: {
    minHeight: 72,
    borderRadius: 10,
    backgroundColor: colors.surface.input,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    color: colors.text.primary,
    textAlignVertical: 'top',
  },
  customisations: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 16,
  },
  card: {
    backgroundColor: colors.brand.white,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    color: colors.text.primary,
  },
  requiredPill: {
    backgroundColor: 'rgba(188,30,60,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  requiredText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.brand.karaz,
  },
  optionalPill: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  optionalText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.text.secondary,
  },
  cardDivider: {height: 1, backgroundColor: colors.border.subtle},
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  optionLabel: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    color: colors.text.primary,
  },
  sideLabelRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  sidePlus: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.karaz,
  },
  sidePrice: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.karaz,
    marginLeft: -4,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: {borderColor: colors.brand.navy},
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.brand.navy,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    backgroundColor: colors.brand.navy,
    borderColor: colors.brand.navy,
  },
  closeBtn: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 2},
    elevation: 4,
  },
  stickyBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: colors.brand.white,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: {width: 0, height: -4},
    elevation: 8,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 6,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border.default,
  },
  stepBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepSign: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 18,
    color: colors.text.primary,
  },
  stepQty: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    color: colors.text.primary,
    minWidth: 14,
    textAlign: 'center',
  },
  cta: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.brand.pistachio,
    overflow: 'hidden',
  },
  ctaDisabled: {opacity: 0.6},
  shimmer: {
    position: 'absolute',
    top: '-70%',
    width: 26,
    height: '240%',
  },
  ctaText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    color: colors.brand.navy,
  },
});
