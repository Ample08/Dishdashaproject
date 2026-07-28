import React, {useState} from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import {Dirham} from '../../components/Dirham';
import {Shimmer} from '../../components/Shimmer';
import {BRANDS} from '../../data/menu';
import type {RootStackScreenProps} from '../../navigation/types';
import {useCart} from '../../state/CartContext';
import {useOrders} from '../../state/OrderContext';
import {useProfileGate} from '../../state/useProfileGate';
import {apiErrorMessage} from '../../services/api';
import {
  createOrderFromCart,
  payOrder,
  type PaymentMethod,
  type PlacedOrder,
} from '../../services/paymentService';
import {colors, fontFamily, radius} from '../../theme';
import { Coin } from '../../components';

/**
 * 25 · Payment (Figma 2015:2359)
 * Order recap + points-earn strip, a "PAY WITH" radio list (Apple Pay /
 * Google Pay / New card with inline card form), a security note and a sticky
 * pistachio "Pay · {total}" bar.
 *
 * Checkout is two server calls:
 *   1. POST /api/app/orders {from_cart: true} — the backend builds the order
 *      from the stored cart, applies the promo and empties the cart.
 *   2. POST /api/app/orders/{ref}/pay — charges it.
 *
 * The pay call answers 200 for BOTH outcomes, so we branch on `paid`: a
 * decline keeps the user here (with `failure_reason`) so they can retry with
 * the order that already exists — we never claim success on an unpaid order.
 *
 * Mock gateway rules: any Luhn-valid card succeeds, 4000000000000002 always
 * declines, and method 'cash' needs no card at all.
 */
type Method = 'apple' | 'google' | 'card';

const API_METHOD: Record<Method, PaymentMethod> = {
  apple: 'apple_pay',
  google: 'google_pay',
  card: 'card',
};

export function PaymentScreen({navigation}: RootStackScreenProps<'Payment'>) {
  const insets = useSafeAreaInsets();
  const {cart, count, total, refresh} = useCart();
  const {startOrder} = useOrders();
  const requireProfile = useProfileGate();
  const [method, setMethod] = useState<Method>('google');
  const [saveCard, setSaveCard] = useState(false);
  const [paying, setPaying] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // Controlled card fields — these are actually submitted to the gateway.
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');

  /**
   * An order that was created but whose payment was declined. Retrying must
   * pay THIS order — the cart was already consumed creating it.
   */
  const [pendingOrder, setPendingOrder] = useState<PlacedOrder | null>(null);

  // Totals come straight from the server cart (or the created order on retry).
  const payable = pendingOrder ? pendingOrder.total : total;
  const totalLabel = payable.toFixed(2);

  // Recap reflects the cart's brand/branch; points earn at 5 AED = 1 pt.
  const brandKey = cart.brandKey ?? 'Karaz';
  const brandInfo = BRANDS[brandKey];
  const pointsEarned = Math.max(0, Math.floor(cart.subtotal / 5));
  const itemCount = pendingOrder ? pendingOrder.itemCount : count;

  const placeOrder = async () => {
    if (paying) {
      return;
    }

    setPaying(true);
    setFailure(null);
    try {
      // Step 1 — reuse the already-created order when retrying a decline.
      const order =
        pendingOrder ??
        (await createOrderFromCart({
          branch: brandInfo.branch,
          paymentMethod: API_METHOD[method],
        }));
      setPendingOrder(order);

      // Step 2 — charge it. 200 does NOT mean paid; `paid` does.
      const result = await payOrder(order.id, {
        method: API_METHOD[method],
        card:
          method === 'card'
            ? {
                number: cardNumber.replace(/\s+/g, ''),
                expiry: cardExpiry,
                cvv: cardCvv,
                name: cardName,
              }
            : undefined,
      });

      if (!result.paid) {
        // Declined — the order exists but is unpaid. Stay put so they can retry.
        setFailure(result.failureReason ?? 'Your payment was declined.');
        Toast.show({
          type: 'error',
          text1: 'Payment declined',
          text2: result.failureReason ?? 'Please try another card.',
        });
        return;
      }

      // Paid — the backend emptied the cart when it built the order.
      setPendingOrder(null);
      startOrder(order);
      refresh();
      Toast.show({
        type: 'success',
        text1: 'Payment successful',
        text2: `Ref ${order.id} · we'll start preparing it.`,
      });
      navigation.navigate('OrderSuccess');
    } catch (e) {
      const message = apiErrorMessage(e, 'We couldn’t complete your payment.');
      setFailure(message);
      Toast.show({type: 'error', text1: 'Payment failed', text2: message});
    } finally {
      setPaying(false);
    }
  };

  // Backstop gate — Cart blocks this earlier, but a guest can still land here
  // via a deep link or back-stack, and an order needs a real customer on it.
  const onPay = () =>
    requireProfile(
      placeOrder,
      'Add your name, email and date of birth to place an order.',
    );

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      {/* TopBar */}
      <View style={[styles.topBar, {paddingTop: insets.top + 8}]}>
        <Pressable
          style={styles.backBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}>
          <Icon name="chevron-back" size={24} color={colors.text.primary} />
        </Pressable>
        <Text style={styles.title}>Payment</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}>
        {/* Order recap */}
        <View style={styles.recap}>
          <Text style={styles.recapBrand}>{brandInfo.name}</Text>
          <View style={styles.dot} />
          <Text style={styles.recapMuted}>{brandInfo.branch}</Text>
          <View style={styles.dot} />
          <Text style={styles.recapMuted}>{itemCount} items</Text>
          <View style={styles.dot} />
          <View style={styles.recapTotal}>
            <Dirham size={11} color={colors.text.primary} />
            <Text style={styles.recapTotalText}>{totalLabel}</Text>
            <Icon name="chevron-down" size={14} color={colors.text.primary} />
          </View>
        </View>

        <View style={styles.hairline} />

        {/* Points earn strip */}
        <View style={styles.earnStrip}>
        
          <Coin size={16}  />
          <Text style={styles.earnText}>
            Earn <Text style={styles.earnBold}>+{pointsEarned} pts</Text> on this order
          </Text>
        </View>

        {/* Methods */}
        <View style={styles.methods}>
          <Text style={styles.sectionLabel}>PAY WITH</Text>

          <MethodCard
            icon={<Icon name="logo-apple" size={22} color={colors.text.primary} />}
            label="Apple Pay"
            sub="One-tap with Touch ID / Face ID"
            selected={method === 'apple'}
            onPress={() => setMethod('apple')}
          />

          <MethodCard
            icon={<Icon name="logo-google" size={20} color={colors.text.primary} />}
            label="Google Pay"
            sub="One-tap with your Google account"
            selected={method === 'google'}
            onPress={() => setMethod('google')}
          />

          <MethodCard
            icon={<Icon name="card-outline" size={22} color={colors.text.primary} />}
            label="New card"
            sub="Pay with Visa, Mastercard, or Amex"
            selected={method === 'card'}
            onPress={() => setMethod('card')}>
            {method === 'card' && (
              <View style={styles.cardForm}>
                <TextInput
                  style={styles.input}
                  value={cardNumber}
                  onChangeText={setCardNumber}
                  placeholder="Card number"
                  placeholderTextColor={colors.text.tertiary}
                  keyboardType="number-pad"
                  autoComplete="cc-number"
                />
                <View style={styles.inputRow}>
                  <TextInput
                    style={[styles.input, styles.inputHalf]}
                    value={cardExpiry}
                    onChangeText={setCardExpiry}
                    placeholder="MM / YY"
                    placeholderTextColor={colors.text.tertiary}
                    keyboardType="number-pad"
                  />
                  <TextInput
                    style={[styles.input, styles.inputHalf]}
                    value={cardCvv}
                    onChangeText={setCardCvv}
                    placeholder="CVC"
                    placeholderTextColor={colors.text.tertiary}
                    keyboardType="number-pad"
                    secureTextEntry
                  />
                </View>
                <TextInput
                  style={styles.input}
                  value={cardName}
                  onChangeText={setCardName}
                  placeholder="Name on card"
                  placeholderTextColor={colors.text.tertiary}
                  autoCapitalize="words"
                />
                <Pressable
                  style={styles.saveRow}
                  onPress={() => setSaveCard(s => !s)}>
                  <View
                    style={[styles.checkbox, saveCard && styles.checkboxOn]}>
                    {saveCard && (
                      <Icon name="checkmark" size={14} color={colors.brand.white} />
                    )}
                  </View>
                  <Text style={styles.saveText}>Save card for next time</Text>
                </Pressable>
              </View>
            )}
          </MethodCard>
        </View>

        {/* Decline banner — the order exists but is UNPAID until this clears */}
        {failure ? (
          <View style={styles.failureBox}>
            <Icon name="alert-circle-outline" size={18} color={colors.status.error} />
            <View style={styles.failureTextCol}>
              <Text style={styles.failureTitle}>Payment not completed</Text>
              <Text style={styles.failureBody}>{failure}</Text>
              {pendingOrder ? (
                <Text style={styles.failureBody}>
                  Order {pendingOrder.id} is saved — tap Pay to try again.
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Trust note */}
        <View style={styles.trustNote}>
          <Icon name="lock-closed-outline" size={16} color={colors.text.secondary} />
          <Text style={styles.trustText}>
            Encrypted via Network International. Card details never stored on our
            servers.
          </Text>
        </View>
      </ScrollView>

      {/* Sticky pay bar */}
      <View style={[styles.payBar, {paddingBottom: insets.bottom + 12}]}>
        <Pressable
          style={[styles.payBtn, paying && styles.payBtnBusy]}
          disabled={paying}
          accessibilityRole="button"
          onPress={onPay}>
          {paying ? (
            <Text style={styles.payBtnText}>Processing…</Text>
          ) : (
            <>
              <Text style={styles.payBtnText}>
                {pendingOrder ? 'Retry payment ·' : 'Pay ·'}
              </Text>
              <View style={styles.payBtnIcon}>
                <Dirham size={16} color={colors.brand.navy} />
              </View>
              <Text style={styles.payBtnText}>{totalLabel}</Text>
              <Shimmer />
            </>
          )}
        </Pressable>
        <Text style={styles.terms}>
          By tapping Pay, you accept our Terms of Service.
        </Text>
      </View>
    </View>
  );
}

function MethodCard({
  icon,
  label,
  sub,
  selected,
  onPress,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  sub: string;
  selected: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      style={[styles.methodCard, selected && styles.methodCardSelected]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{selected}}>
      <View style={styles.methodRow}>
        <View style={styles.methodIcon}>{icon}</View>
        <View style={styles.methodTextCol}>
          <Text style={styles.methodLabel}>{label}</Text>
          <Text style={styles.methodSub}>{sub}</Text>
        </View>
        <View style={[styles.radio, selected && styles.radioOn]}>
          {selected && <View style={styles.radioDot} />}
        </View>
      </View>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 18,
    color: colors.text.primary,
  },
  scroll: {paddingBottom: 24},
  recap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
  },
  recapBrand: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  recapMuted: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: colors.text.secondary,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: colors.text.tertiary,
  },
  recapTotal: {flexDirection: 'row', alignItems: 'center', gap: 4},
  recapTotalText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.text.primary,
  },
  hairline: {height: 1, backgroundColor: colors.border.subtle},
  earnStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(237,199,128,0.22)',
  },
  earnText: {
    flex: 1,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: colors.brand.navy,
  },
  earnBold: {fontFamily: fontFamily.bodyBold},
  methods: {paddingHorizontal: 20, paddingTop: 20, gap: 12},
  sectionLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.text.tertiary,
  },
  methodCard: {
    backgroundColor: colors.brand.white,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    borderRadius: radius.input,
    overflow: 'hidden',
  },
  methodCardSelected: {borderColor: colors.brand.navy},
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
  },
  methodIcon: {
    width: 40,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodTextCol: {flex: 1, gap: 2},
  methodLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
  },
  methodSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.secondary,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: {
    borderColor: colors.brand.navy,
    backgroundColor: colors.brand.navy,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand.white,
  },
  cardForm: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 16,
    gap: 10,
  },
  input: {
    height: 40,
    backgroundColor: colors.surface.input,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    color: colors.text.primary,
  },
  inputRow: {flexDirection: 'row', gap: 10},
  inputHalf: {flex: 1},
  saveRow: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4},
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    borderColor: colors.brand.navy,
    backgroundColor: colors.brand.navy,
  },
  saveText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: colors.text.primary,
  },
  trustNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  trustText: {
    flex: 1,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    lineHeight: 16,
    color: colors.text.secondary,
  },
  payBar: {
    backgroundColor: colors.brand.white,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 8,
  },
  payBtn: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: colors.brand.pistachio,
  },
  payBtnText: {
    zIndex: 2,
    fontFamily: fontFamily.bodyBold,
    fontSize: 16,
    color: colors.brand.navy,
  },
  payBtnBusy: {opacity: 0.7},
  payBtnIcon: {zIndex: 2},
  failureBox: {
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: 20,
    marginTop: 16,
    padding: 14,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.status.error,
    backgroundColor: 'rgba(214,69,69,0.08)',
  },
  failureTextCol: {flex: 1, gap: 2},
  failureTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.status.error,
  },
  failureBody: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.text.secondary,
  },
  terms: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    color: colors.text.tertiary,
    textAlign: 'center',
  },
});
