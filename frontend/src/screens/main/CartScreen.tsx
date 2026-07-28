import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { BottomSheet, Coin, ConfirmDialog, SchedulePickupSheet } from '../../components';
import { BranchPickerSheet } from '../../components/BranchPickerSheet';
import { OffersSheet } from '../../components/OffersSheet';
import { Dirham } from '../../components/Dirham';
import { Shimmer } from '../../components/Shimmer';
import { dashboardImages } from '../../assets/dashboardImages';
import { BRANDS, findItem, type MenuItem } from '../../data/menu';
import type { RootStackScreenProps } from '../../navigation/types';
import { fetchRecommendations } from '../../services/menuService';
import { useCart } from '../../state/CartContext';
import { useProfileGate } from '../../state/useProfileGate';
import { colors, fontFamily, radius } from '../../theme';

/**
 * 24 · Cart (Figma 1853:2055) — top bar, ordering-from card with pickup-timing
 * radios, line items, "Pair with your order" cross-sell rail, order note,
 * skip-cutlery toggle, tip selector, promo code, bill summary, sticky CTA.
 *
 * All money on this screen comes from the SERVER cart (subtotal, discount,
 * service fee, VAT, total). The tip is a purely client-side extra shown as its
 * own line — it is never folded into the server total.
 */
const TIP_OPTIONS = [10, 20];

type Pickup = 'now' | 'later';
type Sheet = null | 'branch' | 'schedule' | 'offers';

export function CartScreen({ navigation }: RootStackScreenProps<'Cart'>) {
  const insets = useSafeAreaInsets();
  const requireProfile = useProfileGate();
  const {
    cart,
    lines,
    updateQty,
    removeLine,
    add,
    qtyOf,
    inc,
    dec,
    clear,
    applyPromo,
    removePromo,
    loading,
  } = useCart();

  const brand = BRANDS[cart.brandKey ?? 'Karaz'];
  const [sheet, setSheet] = useState<Sheet>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [branchName, setBranchName] = useState(brand.branch);
  const [pickup, setPickup] = useState<Pickup>('now');
  const [scheduleLabel, setScheduleLabel] = useState('Today, 7:30 PM');
  const [tip, setTip] = useState(20);
  const [skipCutlery, setSkipCutlery] = useState(false);
  const [note, setNote] = useState('');
  const [promo, setPromo] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);

  // "Pair with your order" — real suggestions for the first line's dish.
  const [recommendations, setRecommendations] = useState<MenuItem[]>([]);
  const firstSlug = lines[0]?.slug;

  useEffect(() => {
    if (!firstSlug) {
      setRecommendations([]);
      return;
    }
    let alive = true;
    fetchRecommendations(firstSlug, 6).then(items => {
      if (alive) {
        setRecommendations(items);
      }
    });
    return () => {
      alive = false;
    };
  }, [firstSlug]);

  // Confirmation dialog: remove a single line or clear the whole cart.
  const [confirm, setConfirm] = useState<
    null | { kind: 'remove'; id: number; name: string } | { kind: 'clear' }
  >(null);

  const empty = lines.length === 0;
  const fmt = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(2));
  // Server total + the client-side tip, shown separately in the bill.
  const payable = empty ? 0 : cart.total + tip;

  const onApplyPromo = async () => {
    const code = promo.trim();
    if (!code || promoBusy) {
      return;
    }
    setPromoBusy(true);
    setPromoError(null);
    const result = await applyPromo(code);
    setPromoBusy(false);
    if (!result.ok) {
      // e.g. "Minimum order of AED 50.00 required"
      setPromoError(result.message ?? 'That code could not be applied.');
    } else {
      setPromo('');
    }
  };

  const onRemovePromo = async () => {
    setPromoError(null);
    await removePromo();
  };

  /** Tapped a code in the offers sheet — apply it straight away. */
  const onPickOffer = async (code: string) => {
    setSheet(null);
    setPromoError(null);
    setPromoBusy(true);
    const result = await applyPromo(code);
    setPromoBusy(false);
    if (!result.ok) {
      setPromoError(result.message ?? 'That code could not be applied.');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable
          style={styles.iconBtn}
          hitSlop={8}
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
        >
          <Icon name="chevron-back" size={24} color={colors.text.primary} />
        </Pressable>
        <Text style={styles.topTitle}>Your cart</Text>
        <Pressable
          style={styles.iconBtn}
          hitSlop={8}
          accessibilityLabel="More"
          onPress={() => setMenuOpen(true)}
        >
          <Icon
            name="ellipsis-horizontal"
            size={20}
            color={colors.text.primary}
          />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 120 },
        ]}
      >
        {/* Ordering-from + pickup timing */}
        <View style={styles.card}>
          <View style={styles.gap4}>
            <Text style={styles.eyebrow}>ORDERING FROM</Text>
            <Text style={styles.brandName}>{brand.name}</Text>
            <View style={styles.branchRow}>
              <Icon
                name="location-outline"
                size={16}
                color={colors.text.secondary}
              />
              <View style={styles.branchText}>
                <Text style={styles.branchTitle}>
                  {branchName} · {brand.distance}
                </Text>
                <Text style={styles.branchSub}>{brand.address}</Text>
              </View>
              <Pressable hitSlop={8} onPress={() => setSheet('branch')}>
                <Text style={styles.switchLink}>Switch</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.cardDivider} />

          <Pressable style={styles.radioRow} onPress={() => setPickup('now')}>
            <View style={[styles.radio, pickup === 'now' && styles.radioOn]}>
              {pickup === 'now' ? <View style={styles.radioDot} /> : null}
            </View>
            <View style={styles.radioText}>
              <Text style={styles.radioTitle}>Prepare now</Text>
              <Text style={styles.radioSub}>Ready in 15–20 mins</Text>
            </View>
          </Pressable>

          <Pressable
            style={styles.radioRow}
            onPress={() => {
              setPickup('later');
              setSheet('schedule');
            }}>
            <View style={[styles.radio, pickup === 'later' && styles.radioOn]}>
              {pickup === 'later' ? <View style={styles.radioDot} /> : null}
            </View>
            <View style={styles.radioText}>
              <Text style={styles.radioTitle}>Schedule for later</Text>
              <Text style={styles.radioSub}>{scheduleLabel}</Text>
            </View>
            <Pressable hitSlop={8} onPress={() => setSheet('schedule')}>
              <Text style={styles.changeLink}>Change</Text>
            </Pressable>
          </Pressable>
        </View>

        {/* Line items */}
        <View style={styles.itemsHeader}>
          <Text style={styles.sectionTitle}>Your items</Text>
          <Pressable style={styles.addMore} onPress={() => navigation.goBack()}>
            <Text style={styles.addMoreText}>+ Add more</Text>
          </Pressable>
        </View>

        {empty ? (
          <View style={styles.empty}>
            <Icon
              name="bag-handle-outline"
              size={40}
              color={colors.text.tertiary}
            />
            <Text style={styles.emptyTitle}>Your cart is empty</Text>
            <Text style={styles.emptySub}>
              Add a few dishes to get started.
            </Text>
          </View>
        ) : (
          <View style={styles.itemsList}>
            {lines.map(line => {
              // The server cart carries no artwork — reuse the bundled image.
              const art =
                findItem(line.slug)?.image ?? dashboardImages.dishes.hummus;
              // Chosen modifiers + add-ons, e.g. "Extra Hot · Saffron rice".
              const choices = [
                ...line.options.map(o => o.label),
                ...line.addons.map(a =>
                  a.qty > 1 ? `${a.name} ×${a.qty}` : a.name,
                ),
              ].join(' · ');

              return (
                <View key={line.id} style={styles.lineCard}>
                  <Image
                    source={art}
                    style={styles.cardImg}
                    resizeMode="cover"
                  />
                  <View style={styles.cardInfo}>
                    <View style={styles.cardHead}>
                      <Text style={styles.cardName} numberOfLines={1}>
                        {line.name}
                      </Text>
                      {choices ? (
                        <Text style={styles.cardDesc} numberOfLines={2}>
                          {choices}
                        </Text>
                      ) : null}
                      {line.specialInstructions ? (
                        <Text style={styles.cardNote} numberOfLines={2}>
                          “{line.specialInstructions}”
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.cardBottom}>
                      <View style={styles.priceRow}>
                        <Dirham size={13} color={colors.text.primary} />
                        <Text style={styles.price}>{fmt(line.lineTotal)}</Text>
                      </View>
                      <View style={styles.stepper}>
                        <Pressable
                          onPress={() =>
                            line.qty === 1
                              ? setConfirm({
                                  kind: 'remove',
                                  id: line.id,
                                  name: line.name,
                                })
                              : updateQty(line.id, line.qty - 1)
                          }
                          hitSlop={6}
                          style={styles.stepBtn}
                        >
                          <Icon
                            name={line.qty === 1 ? 'trash-outline' : 'remove'}
                            size={15}
                            color={colors.brand.navy}
                          />
                        </Pressable>
                        <Text style={styles.qty}>{line.qty}</Text>
                        <Pressable
                          onPress={() => updateQty(line.id, line.qty + 1)}
                          hitSlop={6}
                          style={styles.stepBtn}
                        >
                          <Icon name="add" size={15} color={colors.brand.navy} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Cross-sell rail */}
        {!empty && recommendations.length > 0 && (
          <View style={styles.crossSell}>
            <Text style={styles.sectionTitle}>Pair with your order</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.railRow}
            >
              {recommendations.map(a => {
                const q = qtyOf(a.id);
                return (
                  <View key={a.id} style={styles.squareCard}>
                    <View style={styles.squareImgWrap}>
                      <Image
                        source={a.image}
                        style={styles.squareImg}
                        resizeMode="cover"
                      />
                      {q > 0 ? (
                        <View style={styles.squareStepper}>
                          <Pressable
                            onPress={() => dec(a.id)}
                            hitSlop={6}
                            style={styles.stepBtn}
                          >
                            <Icon
                              name={q === 1 ? 'trash-outline' : 'remove'}
                              size={14}
                              color={colors.brand.navy}
                            />
                          </Pressable>
                          <Text style={styles.qty}>{q}</Text>
                          <Pressable
                            onPress={() => inc(a.id)}
                            hitSlop={6}
                            style={styles.stepBtn}
                          >
                            <Icon
                              name="add"
                              size={14}
                              color={colors.brand.navy}
                            />
                          </Pressable>
                        </View>
                      ) : (
                        <Pressable
                          style={styles.squareAdd}
                          onPress={() => add(a)}
                        >
                          <Icon
                            name="add"
                            size={20}
                            color={colors.brand.navy}
                          />
                        </Pressable>
                      )}
                    </View>
                    <View style={styles.squareInfo}>
                      <View style={styles.priceRow}>
                        <Dirham size={11} color={colors.text.primary} />
                        <Text style={styles.price}>{a.price}</Text>
                      </View>
                      <Text style={styles.squareName} numberOfLines={1}>
                        {a.name}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Order note */}
        <View style={styles.card}>
          <Text style={styles.noteTitle}>Order note</Text>
          <Text style={styles.noteSub}>
            {brand.name} will try to honour your request — flag allergies, prep
            style, or pickup timing.
          </Text>
          <TextInput
            style={styles.noteInput}
            value={note}
            onChangeText={t => setNote(t.slice(0, 120))}
            placeholder="No onion, allergies, ready by 7…"
            placeholderTextColor={colors.text.tertiary}
            multiline
          />
          <Text style={styles.noteCount}>{note.length} / 120</Text>
        </View>

        {/* Skip cutlery */}
        <View style={[styles.card, styles.cutleryCard]}>
          <View style={styles.cutleryIcon}>
            <Icon
              name="restaurant-outline"
              size={22}
              color={colors.brand.navy}
            />
          </View>
          <View style={styles.cutleryText}>
            <Text style={styles.cutleryTitle}>Skip the cutlery?</Text>
            <Text style={styles.cutlerySub}>
              Skip the single-use cutlery — small step for you, big love for the
              planet.
            </Text>
          </View>
          <Switch
            value={skipCutlery}
            onValueChange={setSkipCutlery}
            trackColor={{
              false: colors.border.default,
              true: colors.brand.pistachio,
            }}
            thumbColor={colors.brand.white}
          />
        </View>

        {/* Tip */}
        <View style={styles.card}>
          <Text style={styles.tipTitle}>Tip the kitchen</Text>
          <Text style={styles.tipSub}>
            100% goes to the team who cooked your meal.
          </Text>
          <View style={styles.tipRow}>
            {TIP_OPTIONS.map(t => {
              const active = tip === t;
              return (
                <Pressable
                  key={t}
                  style={[styles.tipBtn, active && styles.tipBtnActive]}
                  onPress={() => setTip(t)}
                >
                  <Dirham
                    size={12}
                    color={active ? colors.brand.ivory : colors.text.primary}
                  />
                  <Text
                    style={[
                      styles.tipBtnText,
                      active && styles.tipBtnTextActive,
                    ]}
                  >
                    {t}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              style={[
                styles.tipBtn,
                !TIP_OPTIONS.includes(tip) && styles.tipBtnActive,
              ]}
              onPress={() => setTip(30)}
            >
              <Text
                style={[
                  styles.tipBtnText,
                  !TIP_OPTIONS.includes(tip) && styles.tipBtnTextActive,
                ]}
              >
                Custom
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Promo code */}
        <View style={styles.card}>
          <View style={styles.promoHead}>
            <Text style={styles.eyebrow}>PROMO CODE</Text>
            {!cart.promoCode && !empty ? (
              <Pressable
                hitSlop={8}
                onPress={() => setSheet('offers')}
                accessibilityRole="button">
                <Text style={styles.viewOffers}>View offers</Text>
              </Pressable>
            ) : null}
          </View>

          {cart.promoCode ? (
            // Applied — show the code, the discount it earned, and a way out.
            <View style={styles.promoApplied}>
              <Icon
                name="pricetag"
                size={16}
                color={colors.brand.navy}
              />
              <View style={styles.promoAppliedText}>
                <Text style={styles.promoAppliedCode}>{cart.promoCode}</Text>
                <Text style={styles.promoAppliedSub}>
                  {cart.promo?.description ?? 'Discount applied'} · −
                  {fmt(cart.discount)} AED
                </Text>
              </View>
              <Pressable hitSlop={8} onPress={onRemovePromo}>
                <Text style={styles.promoRemove}>Remove</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.promoRow}>
                <View style={styles.promoField}>
                  <Icon
                    name="pricetag-outline"
                    size={16}
                    color={colors.text.tertiary}
                  />
                  <TextInput
                    style={styles.promoInput}
                    value={promo}
                    onChangeText={t => {
                      setPromo(t);
                      setPromoError(null);
                    }}
                    placeholder="Enter promo code"
                    placeholderTextColor={colors.text.tertiary}
                    autoCapitalize="characters"
                    onSubmitEditing={onApplyPromo}
                  />
                </View>
                <Pressable
                  style={[styles.promoApply, promoBusy && styles.promoApplyBusy]}
                  disabled={promoBusy}
                  onPress={onApplyPromo}
                >
                  {promoBusy ? (
                    <ActivityIndicator size="small" color={colors.brand.ivory} />
                  ) : (
                    <Text style={styles.promoApplyText}>Apply</Text>
                  )}
                </Pressable>
              </View>
              {promoError ? (
                <Text style={styles.promoError}>{promoError}</Text>
              ) : null}
            </>
          )}
        </View>

        {/* Bill summary — every figure below comes from the server cart. */}
        {!empty && (
          <View style={styles.card}>
            <Text style={styles.eyebrow}>BILL SUMMARY</Text>
            <BillRow label="Subtotal" value={fmt(cart.subtotal)} />
            {cart.discount > 0 ? (
              <BillRow
                label={`Discount${cart.promoCode ? ` (${cart.promoCode})` : ''}`}
                value={`−${fmt(cart.discount)}`}
              />
            ) : null}
            <BillRow label="Service fee" value={fmt(cart.serviceFee)} />
            <BillRow label="VAT" value={fmt(cart.vat)} />
            <BillRow label="Tip (added at payment)" value={fmt(tip)} />
            <View style={styles.cardDivider} />
            <View style={styles.pointsStrip}>
              {/* <Icon
                name="sparkles-outline"
                size={16}
                color={colors.brand.navy}
              /> */}
              <Coin size={16}  />
              <Text style={styles.pointsText}>
                Earn <Text style={styles.pointsBold}>+12 pts</Text> on this
                order
              </Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <View style={styles.priceRow}>
                <Dirham size={15} color={colors.text.primary} />
                <Text style={styles.totalValue}>{fmt(payable)}</Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Sticky place-order bar */}
      <View
        style={[styles.stickyBar, { paddingBottom: insets.bottom + 12 }]}
        pointerEvents="box-none"
      >
        <Pressable
          style={[styles.cta, (empty || loading) && styles.ctaDisabled]}
          disabled={empty || loading}
          accessibilityRole="button"
          onPress={() =>
            requireProfile(
              () => navigation.navigate('Payment'),
              'Add your name, email and date of birth to place an order.',
            )
          }
        >
          {!empty ? <Shimmer /> : null}
          <Text style={styles.ctaText}>Place order ·</Text>
          <View style={styles.ctaIcon}>
            <Dirham size={14} color={colors.brand.navy} />
          </View>
          <Text style={styles.ctaText}>{fmt(payable)}</Text>
        </Pressable>
      </View>

      {/* Switch-branch sheet */}
      <BottomSheet visible={sheet === 'branch'} onClose={() => setSheet(null)}>
        <BranchPickerSheet
          selected={branchName}
          onSelect={b => {
            setBranchName(b);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      </BottomSheet>

      {/* Schedule pickup sheet */}
      {/* Available offers — codes from /promos, each checked via /promo/validate */}
      <BottomSheet visible={sheet === 'offers'} onClose={() => setSheet(null)}>
        <OffersSheet
          brand={cart.brandKey ?? undefined}
          amount={cart.subtotal}
          onApply={onPickOffer}
          onClose={() => setSheet(null)}
        />
      </BottomSheet>

      <BottomSheet visible={sheet === 'schedule'} onClose={() => setSheet(null)}>
        <SchedulePickupSheet
          initialLabel={scheduleLabel}
          onClose={() => setSheet(null)}
          onConfirm={summary => {
            setScheduleLabel(summary);
            setPickup('later');
            setSheet(null);
          }}
        />
      </BottomSheet>

      {/* Top-right "Clear cart" dropdown menu */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable
          style={styles.menuBackdrop}
          onPress={() => setMenuOpen(false)}
        >
          <View style={[styles.menu, { top: insets.top + 52 }]}>
            <Pressable
              style={styles.menuItem}
              onPress={() => {
                setMenuOpen(false);
                setConfirm({ kind: 'clear' });
              }}
              accessibilityRole="button"
            >
              <Icon
                name="trash-outline"
                size={18}
                color={colors.status.error}
              />
              <Text style={styles.menuText}>Clear cart</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Remove-item / clear-cart confirmation */}
      <ConfirmDialog
        visible={confirm !== null}
        title={
          confirm?.kind === 'clear' ? 'Clear your cart?' : 'Remove this item?'
        }
        message={
          confirm?.kind === 'clear'
            ? 'All items will be removed. You can always add them back.'
            : `"${
                confirm?.name ?? 'This item'
              }" will be taken off your cart. You can always add it back.`
        }
        confirmLabel={confirm?.kind === 'clear' ? 'Clear cart' : 'Remove'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm?.kind === 'clear') {
            clear();
          } else if (confirm?.kind === 'remove') {
            removeLine(confirm.id);
          }
          setConfirm(null);
        }}
      />
    </View>
  );
}

function BillRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.billRow}>
      <Text style={styles.billLabel}>{label}</Text>
      <View style={styles.priceRow}>
        <Dirham size={12} color={colors.text.primary} />
        <Text style={styles.billValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.brand.ivory },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 18,
    color: colors.text.primary,
  },
  scroll: { paddingHorizontal: 20, paddingTop: 12, gap: 12 },

  card: {
    backgroundColor: colors.brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  gap4: { gap: 4 },
  cardDivider: { height: 1, backgroundColor: colors.border.subtle },
  eyebrow: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.text.tertiary,
  },
  brandName: {
    fontFamily: fontFamily.displayBold,
    fontSize: 28,
    color: colors.text.primary,
  },
  branchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  branchText: { flex: 1 },
  branchTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  branchSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    color: colors.text.secondary,
  },
  switchLink: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.text.primary,
  },

  // pickup radios
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.brand.navy },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.brand.navy,
  },
  radioText: { flex: 1, gap: 2 },
  radioTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  radioSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.secondary,
  },
  changeLink: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.text.primary,
  },

  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  sectionTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    color: colors.text.primary,
  },
  addMore: {
    backgroundColor: colors.brand.pistachio,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addMoreText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.brand.navy,
  },
  itemsList: { gap: 12 },

  // line item
  lineCard: {
    flexDirection: 'row',
    minHeight: 120,
    backgroundColor: colors.brand.white,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    overflow: 'hidden',
  },
  cardImg: { width: 120, height: 120, borderRadius: 12 },
  cardInfo: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: 'space-between',
  },
  cardHead: { gap: 2 },
  cardName: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  cardDesc: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    color: colors.text.secondary,
  },
  cardNote: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    fontStyle: 'italic',
    color: colors.text.tertiary,
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  price: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 76,
    height: 30,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    backgroundColor: colors.brand.white,
    paddingHorizontal: 8,
  },
  stepBtn: { alignItems: 'center', justifyContent: 'center' },
  qty: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.brand.navy,
    minWidth: 12,
    textAlign: 'center',
  },

  // cross-sell
  crossSell: { gap: 12, paddingVertical: 4 },
  railRow: { gap: 12, paddingRight: 4 },
  squareCard: {
    width: 150,
    backgroundColor: colors.brand.white,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    overflow: 'hidden',
    paddingBottom: 12,
  },
  squareImgWrap: { height: 120, width: '100%' },
  squareImg: { width: '100%', height: 120 },
  squareAdd: {
    position: 'absolute',
    right: 10,
    bottom: -16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  squareStepper: {
    position: 'absolute',
    right: 10,
    bottom: -15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 80,
    height: 32,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    backgroundColor: colors.brand.white,
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  squareInfo: { paddingHorizontal: 12, paddingTop: 20, gap: 4 },
  squareName: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.text.primary,
  },

  // order note
  noteTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  noteSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    color: colors.text.secondary,
  },
  noteInput: {
    height: 88,
    borderRadius: 10,
    backgroundColor: colors.surface.input,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    color: colors.text.primary,
    textAlignVertical: 'top',
  },
  noteCount: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    color: colors.text.tertiary,
  },

  // cutlery
  cutleryCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cutleryIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.brand.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cutleryText: { flex: 1, gap: 2 },
  cutleryTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  cutlerySub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.text.secondary,
  },

  // tip
  tipTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    color: colors.text.primary,
  },
  tipSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.secondary,
  },
  tipRow: { flexDirection: 'row', gap: 8 },
  tipBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    backgroundColor: colors.brand.white,
  },
  tipBtnActive: {
    backgroundColor: colors.brand.navy,
    borderColor: colors.brand.navy,
  },
  tipBtnText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  tipBtnTextActive: { color: colors.brand.ivory },

  // promo
  promoHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  viewOffers: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.brand.karaz,
  },
  promoRow: { flexDirection: 'row', gap: 8 },
  promoField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface.input,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  promoInput: {
    flex: 1,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    color: colors.text.primary,
    padding: 0,
  },
  promoApply: {
    backgroundColor: colors.brand.navy,
    borderRadius: 99,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoApplyBusy: { opacity: 0.7 },
  promoApplyText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.brand.ivory,
  },
  promoError: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12,
    color: colors.status.error,
  },
  promoApplied: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(178,209,142,0.22)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  promoAppliedText: { flex: 1, gap: 2 },
  promoAppliedCode: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  promoAppliedSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    color: colors.text.secondary,
  },
  promoRemove: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.status.error,
  },

  // bill
  billRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  billLabel: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    color: colors.text.secondary,
  },
  billValue: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  pointsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(237,199,128,0.22)',
  },
  pointsText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: colors.brand.navy,
  },
  pointsBold: { fontFamily: fontFamily.bodyBold },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    color: colors.text.primary,
  },
  totalValue: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 18,
    color: colors.text.primary,
  },

  // empty
  empty: { alignItems: 'center', gap: 8, paddingVertical: 48 },
  emptyTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    color: colors.text.primary,
  },
  emptySub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: colors.text.secondary,
  },

  // sticky
  stickyBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 88,
    backgroundColor: colors.brand.white,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
    paddingHorizontal: 20,
    paddingTop: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.brand.pistachio,
    overflow: 'hidden',
  },
  ctaDisabled: { opacity: 0.5 },
  ctaText: {
    zIndex: 2,
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    color: colors.brand.navy,
  },
  ctaIcon: { zIndex: 2 },

  // top-right dropdown menu
  menuBackdrop: { flex: 1 },
  menu: {
    position: 'absolute',
    right: 12,
    minWidth: 150,
    backgroundColor: colors.brand.white,
    borderRadius: 14,
    padding: 6,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  menuText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.status.error,
  },
});
