import React, {useEffect, useState} from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import {BottomSheet, PrimaryButton, StackHeader, TextField} from '../../components';
import type {RootStackScreenProps} from '../../navigation/types';
import {colors, fontFamily} from '../../theme';

/**
 * P3 · Payment Methods. There is no payment backend yet, so cards live in
 * local storage (added by the member — no seeded fakes) and the wallet rows
 * track a local connect state. The layout mirrors the Figma; the data is real
 * (user-entered) rather than placeholder.
 */
type Card = {id: string; brand: string; last4: string; expiry: string};

const CARDS_KEY = '@flavours/payment_cards';
const WALLETS_KEY = '@flavours/payment_wallets';

function brandOf(number: string): string {
  const n = number.replace(/\s/g, '');
  if (/^4/.test(n)) return 'VISA';
  if (/^3[47]/.test(n)) return 'AMEX';
  if (/^5/.test(n)) return 'Mastercard';
  return 'Card';
}

export function PaymentMethodsScreen({
  navigation,
}: RootStackScreenProps<'PaymentMethods'>) {
  const insets = useSafeAreaInsets();
  const [cards, setCards] = useState<Card[]>([]);
  const [wallets, setWallets] = useState<Record<string, boolean>>({
    apple: false,
    google: false,
  });
  const [adding, setAdding] = useState(false);
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [c, w] = await Promise.all([
        AsyncStorage.getItem(CARDS_KEY),
        AsyncStorage.getItem(WALLETS_KEY),
      ]);
      if (c) {
        try {
          setCards(JSON.parse(c));
        } catch {}
      }
      if (w) {
        try {
          setWallets(prev => ({...prev, ...JSON.parse(w)}));
        } catch {}
      }
    })();
  }, []);

  const persistCards = (next: Card[]) => {
    setCards(next);
    AsyncStorage.setItem(CARDS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const persistWallets = (next: Record<string, boolean>) => {
    setWallets(next);
    AsyncStorage.setItem(WALLETS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const addCard = () => {
    const digits = number.replace(/\D/g, '');
    if (digits.length < 12) {
      setErr('Enter a valid card number.');
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(expiry.trim())) {
      setErr('Expiry must be MM/YY.');
      return;
    }
    const card: Card = {
      id: `c-${Date.now()}`,
      brand: brandOf(digits),
      last4: digits.slice(-4),
      expiry: expiry.trim(),
    };
    persistCards([...cards, card]);
    setAdding(false);
    setNumber('');
    setExpiry('');
    setErr(null);
    Toast.show({type: 'success', text1: 'Card added'});
  };

  const removeCard = (id: string) => {
    persistCards(cards.filter(c => c.id !== id));
    Toast.show({type: 'info', text1: 'Card removed'});
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <StackHeader
        title="Payment Methods"
        onBack={navigation.goBack}
        right={
          <Pressable
            style={styles.addBtn}
            onPress={() => {
              setErr(null);
              setAdding(true);
            }}
            accessibilityRole="button">
            <Icon name="add" size={16} color={colors.brand.navy} />
            <Text style={styles.addText}>Add</Text>
          </Pressable>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          {paddingBottom: insets.bottom + 28},
        ]}>
        <Text style={styles.sectionLabel}>SAVED CARDS</Text>
        {cards.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="card-outline" size={30} color={colors.text.tertiary} />
            <Text style={styles.emptyText}>
              No saved cards yet. Tap “Add” to save one for faster checkout.
            </Text>
          </View>
        ) : (
          <View style={styles.card}>
            {cards.map((c, i) => (
              <View key={c.id}>
                {i > 0 ? <View style={styles.rowDivider} /> : null}
                <View style={styles.cardRow}>
                  <View style={styles.brandBadge}>
                    <Text style={styles.brandText}>{c.brand}</Text>
                  </View>
                  <View style={styles.cardText}>
                    <View style={styles.cardNumRow}>
                      <Text style={styles.cardNum}>•••• {c.last4}</Text>
                      {i === 0 ? (
                        <View style={styles.defaultTag}>
                          <Text style={styles.defaultText}>DEFAULT</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.cardExp}>Expires {c.expiry}</Text>
                  </View>
                  <Pressable
                    hitSlop={8}
                    onPress={() => removeCard(c.id)}
                    accessibilityRole="button"
                    accessibilityLabel="Remove card">
                    <Icon
                      name="trash-outline"
                      size={18}
                      color={colors.text.tertiary}
                    />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        <Text style={styles.sectionLabel}>WALLETS</Text>
        <View style={styles.card}>
          <WalletRow
            label="Apple Pay"
            sub="Fast, secure checkout"
            connected={wallets.apple}
            onToggle={() =>
              persistWallets({...wallets, apple: !wallets.apple})
            }
          />
          <View style={styles.rowDivider} />
          <WalletRow
            label="Google Pay"
            sub="Fast, secure checkout"
            connected={wallets.google}
            onToggle={() =>
              persistWallets({...wallets, google: !wallets.google})
            }
          />
        </View>
      </ScrollView>

      {/* Add-card sheet */}
      <BottomSheet
        visible={adding}
        onClose={() => setAdding(false)}
        avoidKeyboard>

        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Add a card</Text>
          <TextField
            label="Card number"
            value={number}
            onChangeText={v => {
              setNumber(v);
              setErr(null);
            }}
            placeholder="4242 4242 4242 4242"
            keyboardType="number-pad"
          />
          <TextField
            label="Expiry (MM/YY)"
            value={expiry}
            onChangeText={v => {
              setExpiry(v);
              setErr(null);
            }}
            placeholder="08/28"
            keyboardType="numbers-and-punctuation"
          />
          {err ? <Text style={styles.err}>{err}</Text> : null}
          <PrimaryButton label="Save card" onPress={addCard} />
        </View>
      </BottomSheet>
    </View>
  );
}

function WalletRow({
  label,
  sub,
  connected,
  onToggle,
}: {
  label: string;
  sub: string;
  connected: boolean;
  onToggle: () => void;
}) {
  return (
    <View style={styles.walletRow}>
      <View style={styles.walletIcon}>
        <Icon name="wallet-outline" size={20} color={colors.text.primary} />
      </View>
      <View style={styles.cardText}>
        <Text style={styles.walletLabel}>{label}</Text>
        <Text style={styles.cardExp}>{sub}</Text>
      </View>
      <Pressable
        style={[styles.connectBtn, connected && styles.connectedBtn]}
        onPress={onToggle}
        accessibilityRole="button">
        <Text style={[styles.connectText, connected && styles.connectedText]}>
          {connected ? 'CONNECTED' : 'Connect'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  scroll: {paddingHorizontal: 20, paddingTop: 4, gap: 10},
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 999,
    backgroundColor: colors.brand.pistachio,
  },
  addText: {fontFamily: fontFamily.bodyBold, fontSize: 13, color: colors.brand.navy},
  sectionLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(28,35,48,0.45)',
    marginTop: 8,
  },
  empty: {alignItems: 'center', gap: 10, paddingVertical: 36, paddingHorizontal: 24},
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
  },
  cardRow: {flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16},
  brandBadge: {
    width: 44,
    height: 30,
    borderRadius: 6,
    backgroundColor: colors.brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontFamily: fontFamily.bodyBlack,
    fontSize: 9,
    letterSpacing: 0.5,
    color: colors.brand.white,
  },
  cardText: {flex: 1, gap: 3},
  cardNumRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  cardNum: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    letterSpacing: 1,
    color: colors.text.primary,
  },
  defaultTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: 'rgba(158,211,135,0.3)',
  },
  defaultText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 8.5,
    letterSpacing: 0.5,
    color: '#3f7d4e',
  },
  cardExp: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.secondary,
  },
  walletRow: {flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16},
  walletIcon: {
    width: 44,
    height: 30,
    borderRadius: 6,
    backgroundColor: '#eef1f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
  },
  connectBtn: {
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 999,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.brand.teal,
  },
  connectedBtn: {
    backgroundColor: 'rgba(158,211,135,0.28)',
    borderColor: 'transparent',
  },
  connectText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.brand.teal,
  },
  connectedText: {color: '#3f7d4e'},
  rowDivider: {height: 1, backgroundColor: 'rgba(28,35,48,0.06)'},
  sheet: {paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, gap: 14},
  sheetTitle: {
    fontFamily: fontFamily.displayBold,
    fontSize: 20,
    color: colors.text.primary,
  },
  err: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12,
    color: colors.status.error,
  },
});
