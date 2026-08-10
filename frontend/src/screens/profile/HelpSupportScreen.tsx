import React, {useMemo, useState} from 'react';
import {
  Linking,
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
import {StackHeader} from '../../components';
import {WhatsAppMark} from '../../components/icons';
import type {RootStackScreenProps} from '../../navigation/types';
import {colors, fontFamily} from '../../theme';

const SUPPORT_WHATSAPP = '+971500000000';
const SUPPORT_EMAIL = 'support@flavours.ae';
const SUPPORT_PHONE = '+97144000000';

type QA = {q: string; a: string};
type Topic = {key: string; title: string; icon: string; items: QA[]};
type LinkKind = 'orders' | 'reserve' | 'loyalty' | 'editProfile' | 'payment';

/** The blue "jump to the relevant screen" link shown under each topic answer. */
const TOPIC_LINK: Record<string, {label: string; kind: LinkKind}> = {
  orders: {label: 'Go to Orders', kind: 'orders'},
  reservations: {label: 'Open Reserve', kind: 'reserve'},
  loyalty: {label: 'Open Loyalty', kind: 'loyalty'},
  account: {label: 'Edit Profile', kind: 'editProfile'},
  payment: {label: 'Payment Methods', kind: 'payment'},
};

const TOPICS: Topic[] = [
  {
    key: 'orders',
    title: 'Orders',
    icon: 'checkmark-circle-outline',
    items: [
      {
        q: 'How do I track my order?',
        a: 'Head to the Orders tab from the bottom bar. Your active order shows a live status timeline — from Preparing → Ready → Picked up. You’ll also get a WhatsApp update the moment your food is ready.',
      },
      {
        q: 'Can I cancel after placing an order?',
        a: 'An order can be cancelled while it is still in the Placed stage. Once the kitchen starts Preparing it, it can no longer be cancelled from the app — contact us on WhatsApp and we’ll help.',
      },
      {
        q: 'What if my order is late?',
        a: 'If your order runs past the estimate, tap Report an issue below and we’ll check with the kitchen right away on WhatsApp.',
      },
      {q: 'Can I reorder a past order?', a: 'Open Orders → history, pick an order and tap Reorder to drop the same items into a fresh cart.'},
      {q: 'How do I add pickup notes?', a: 'Add a note for the kitchen on the Cart screen before checkout.'},
      {q: 'Where do I find my receipt?', a: 'Open the order from the Orders tab and tap Share invoice.'},
    ],
  },
  {
    key: 'reservations',
    title: 'Reservations',
    icon: 'time-outline',
    items: [
      {q: 'How do I book a table?', a: 'Open the Reserve tab, choose a branch, date, party size and time slot, then confirm.'},
      {q: 'Can I modify a booking?', a: 'Open the booking from Reserve → My Bookings and tap Modify to change the date, time or guests.'},
      {q: 'How do I cancel a reservation?', a: 'Open the booking and tap Cancel — you can share a reason so we can improve.'},
      {q: 'When is my table released?', a: 'Tables are held for 15 minutes past your slot before being released.'},
      {q: 'Do reservations earn points?', a: 'Yes — completed dine-in reservations earn loyalty points on the bill.'},
    ],
  },
  {
    key: 'loyalty',
    title: 'Loyalty & Rewards',
    icon: 'star-outline',
    items: [
      {q: 'How do loyalty points work?', a: 'You earn points on every order and dine-in. Points move you up tiers and can be redeemed for experiences and vouchers.'},
      {q: 'How do I redeem a voucher?', a: 'Open Loyalty → My Vouchers, tap a voucher to reveal its code, and show it at checkout.'},
      {q: 'What are tiers?', a: 'Taste → Savor → Feast → Gourmet. Higher tiers unlock bigger perks.'},
      {q: 'How do I book an experience?', a: 'Open Loyalty → Experiences, pick one you can afford, choose a slot and confirm.'},
      {q: 'Do points expire?', a: 'Points stay active as long as your account is in use.'},
      {q: 'How does referral work?', a: 'Share your code from Profile → Refer a Friend. You both earn 100 pts on their first order.'},
      {q: 'Can I earn on discounted bills?', a: 'Yes — you still earn points on the discounted total.'},
      {q: 'Where’s my points history?', a: 'Profile → Loyalty History shows every earn and redeem.'},
    ],
  },
  {
    key: 'account',
    title: 'Account',
    icon: 'person-outline',
    items: [
      {q: 'How do I edit my profile?', a: 'Profile → Edit Profile lets you update your name, email and photo.'},
      {q: 'How do I change my number?', a: 'Your phone is tied to your login — contact support to change it.'},
      {q: 'How do I delete my account?', a: 'Profile → Delete Account. This is permanent and erases your data.'},
      {q: 'How do I manage notifications?', a: 'Profile → Notifications lets you toggle each alert type.'},
    ],
  },
  {
    key: 'payment',
    title: 'Payment',
    icon: 'card-outline',
    items: [
      {q: 'Which payment methods work?', a: 'Cards plus Apple Pay and Google Pay where available.'},
      {q: 'How do I save a card?', a: 'Profile → Payment Methods → Add to store a card for faster checkout.'},
      {q: 'Is my payment secure?', a: 'Payments are processed over encrypted, PCI-compliant channels.'},
      {q: 'How do I get a refund?', a: 'Refunds for cancelled orders return to your original method — contact us if you don’t see it.'},
      {q: 'Can I pay on pickup?', a: 'Orders are paid in-app before pickup so your food is ready to grab.'},
    ],
  },
];

/**
 * P5 · Help & Support — contact channels over category-based FAQ (topics expand
 * to their questions; questions expand to answers with a helpful vote), plus a
 * "Still stuck?" WhatsApp escalation. Contact actions deep-link out.
 */
export function HelpSupportScreen({
  navigation,
}: RootStackScreenProps<'HelpSupport'>) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [openTopic, setOpenTopic] = useState<string | null>('orders');
  const [openQ, setOpenQ] = useState<string | null>('orders:0');

  const q = query.trim().toLowerCase();
  const searching = q.length > 0;

  // Flat search across every topic when the user types.
  const matches = useMemo(() => {
    if (!searching) return [];
    return TOPICS.flatMap(t => t.items).filter(
      item =>
        item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q),
    );
  }, [q, searching]);

  const openWhatsApp = () =>
    Linking.openURL(`whatsapp://send?phone=${SUPPORT_WHATSAPP}`).catch(() =>
      Linking.openURL(
        `https://wa.me/${SUPPORT_WHATSAPP.replace('+', '')}`,
      ).catch(() => {}),
    );
  const openEmail = () => Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => {});
  const openCall = () => Linking.openURL(`tel:${SUPPORT_PHONE}`).catch(() => {});
  const vote = () => Toast.show({type: 'success', text1: 'Thanks for the feedback'});

  const handleLink = (kind: LinkKind) => {
    switch (kind) {
      case 'orders':
        navigation.navigate('MainTabs', {screen: 'Orders'});
        break;
      case 'reserve':
        navigation.navigate('MainTabs', {screen: 'Reserve'});
        break;
      case 'loyalty':
        navigation.navigate('MainTabs', {screen: 'Loyalty'});
        break;
      case 'editProfile':
        navigation.navigate('EditProfile');
        break;
      case 'payment':
        navigation.navigate('PaymentMethods');
        break;
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <StackHeader title="Help & Support" onBack={navigation.goBack} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scroll,
          {paddingBottom: insets.bottom + 28},
        ]}>
        {/* Search */}
        <View style={styles.search}>
          <Icon name="search" size={18} color={colors.text.tertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search help articles"
            placeholderTextColor={colors.text.tertiary}
            style={styles.searchInput}
          />
        </View>

        {/* Contact tiles */}
        <View style={styles.tiles}>
          <ContactTile label="WhatsApp" sub="Replies ~15 min" bg="#e4f7ea" onPress={openWhatsApp}>
            <WhatsAppMark size={24} />
          </ContactTile>
          <ContactTile label="Email" sub="Within 24 hrs" bg="#e8eefb" onPress={openEmail}>
            <Icon name="mail" size={22} color="#3a6fd8" />
          </ContactTile>
          <ContactTile label="Call us" sub="9 AM – 11 PM" bg="#f0ece2" onPress={openCall}>
            <Icon name="call" size={22} color={colors.text.primary} />
          </ContactTile>
        </View>

        <View style={styles.online}>
          <View style={styles.onlineDot} />
          <Text style={styles.onlineText}>Support is online now · UAE time</Text>
        </View>

        <Text style={styles.sectionLabel}>FREQUENTLY ASKED</Text>

        {searching ? (
          <View style={styles.card}>
            {matches.length === 0 ? (
              <Text style={styles.noResults}>
                No articles match “{query.trim()}”. Try WhatsApp for a quick hand.
              </Text>
            ) : (
              matches.map((item, i) => (
                <QuestionRow
                  key={item.q}
                  item={item}
                  first={i === 0}
                  expanded={openQ === `search:${i}`}
                  onToggle={() =>
                    setOpenQ(openQ === `search:${i}` ? null : `search:${i}`)
                  }
                  onVote={vote}
                />
              ))
            )}
          </View>
        ) : (
          <View style={styles.card}>
            {TOPICS.map((topic, ti) => {
              const open = openTopic === topic.key;
              return (
                <View key={topic.key}>
                  {ti > 0 ? <View style={styles.rowDivider} /> : null}
                  <Pressable
                    style={styles.topicRow}
                    onPress={() => setOpenTopic(open ? null : topic.key)}
                    accessibilityRole="button">
                    <View style={styles.topicIcon}>
                      <Icon name={topic.icon} size={18} color={colors.brand.teal} />
                    </View>
                    <View style={styles.topicText}>
                      <Text style={styles.topicTitle}>{topic.title}</Text>
                      <Text style={styles.topicCount}>
                        {topic.items.length} articles
                      </Text>
                    </View>
                    <Icon
                      name={open ? 'chevron-up' : 'chevron-forward'}
                      size={18}
                      color={colors.text.tertiary}
                    />
                  </Pressable>
                  {open
                    ? topic.items.map((item, qi) => (
                        <QuestionRow
                          key={item.q}
                          item={item}
                          first={false}
                          inset
                          expanded={openQ === `${topic.key}:${qi}`}
                          onToggle={() =>
                            setOpenQ(
                              openQ === `${topic.key}:${qi}`
                                ? null
                                : `${topic.key}:${qi}`,
                            )
                          }
                          onVote={vote}
                          link={TOPIC_LINK[topic.key]}
                          onLink={handleLink}
                        />
                      ))
                    : null}
                </View>
              );
            })}
          </View>
        )}

        {/* Still stuck? */}
        <View style={styles.stuck}>
          <Text style={styles.stuckTitle}>Still stuck?</Text>
          <Text style={styles.stuckBody}>
            Tap below — we’ll open WhatsApp with your account info pre-filled so
            we can help fast.
          </Text>
          <Pressable
            style={({pressed}) => [styles.stuckBtn, pressed && styles.pressed]}
            onPress={openWhatsApp}
            accessibilityRole="button">
            <WhatsAppMark size={22} />
            <Text style={styles.stuckBtnText}>Report an issue on WhatsApp</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function QuestionRow({
  item,
  first,
  inset,
  expanded,
  onToggle,
  onVote,
  link,
  onLink,
}: {
  item: QA;
  first: boolean;
  inset?: boolean;
  expanded: boolean;
  onToggle: () => void;
  onVote: () => void;
  link?: {label: string; kind: LinkKind};
  onLink?: (kind: LinkKind) => void;
}) {
  return (
    <View>
      {!first ? <View style={styles.rowDivider} /> : null}
      <Pressable
        style={[styles.qRow, inset && styles.qRowInset]}
        onPress={onToggle}
        accessibilityRole="button">
        <Text style={styles.qText}>{item.q}</Text>
        <Icon
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={colors.text.tertiary}
        />
      </Pressable>
      {expanded ? (
        <View style={[styles.answer, inset && styles.qRowInset]}>
          <Text style={styles.aText}>{item.a}</Text>
          {link && onLink ? (
            <Pressable
              onPress={() => onLink(link.kind)}
              hitSlop={6}
              accessibilityRole="link">
              <Text style={styles.answerLink}>{link.label} →</Text>
            </Pressable>
          ) : null}
          <Text style={styles.helpfulLabel}>WAS THIS HELPFUL?</Text>
          <View style={styles.helpfulRow}>
            <Pressable style={styles.voteChip} onPress={onVote}>
              <Text style={styles.voteText}>👍 Yes</Text>
            </Pressable>
            <Pressable style={styles.voteChip} onPress={onVote}>
              <Text style={styles.voteText}>👎 No</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function ContactTile({
  label,
  sub,
  bg,
  onPress,
  children,
}: {
  label: string;
  sub: string;
  bg: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      style={({pressed}) => [styles.tile, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button">
      <View style={[styles.tileIcon, {backgroundColor: bg}]}>{children}</View>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileSub}>{sub}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  scroll: {paddingHorizontal: 20, paddingTop: 4, gap: 14},
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.brand.white,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    color: colors.text.primary,
    padding: 0,
  },
  tiles: {flexDirection: 'row', gap: 12},
  tile: {
    flex: 1,
    backgroundColor: colors.brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    paddingVertical: 16,
    alignItems: 'center',
    gap: 6,
  },
  tileIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  tileLabel: {fontFamily: fontFamily.bodyBold, fontSize: 13, color: colors.text.primary},
  tileSub: {fontFamily: fontFamily.bodyRegular, fontSize: 11, color: colors.text.tertiary},
  online: {flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 4},
  onlineDot: {width: 7, height: 7, borderRadius: 4, backgroundColor: '#3f9d5c'},
  onlineText: {fontFamily: fontFamily.bodyMedium, fontSize: 12, color: colors.text.secondary},
  sectionLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(28,35,48,0.45)',
    marginTop: 6,
  },
  card: {
    backgroundColor: colors.brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    paddingHorizontal: 16,
  },
  topicRow: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14},
  topicIcon: {
    width: 30,
    height: 30,
    borderRadius: 18,
    backgroundColor: 'rgba(27,74,85,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicText: {flex: 1, gap: 2},
  topicTitle: {fontFamily: fontFamily.bodyBold, fontSize: 15, color: colors.text.primary},
  topicCount: {fontFamily: fontFamily.bodyRegular, fontSize: 12, color: colors.text.tertiary},
  qRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 14,
  },
  qRowInset: {paddingLeft: 48},
  qText: {flex: 1, fontFamily: fontFamily.bodyMedium, fontSize: 13.5, color: colors.text.primary},
  answer: {paddingBottom: 14, gap: 10},
  aText: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 20,
    color: colors.text.secondary,
  },
  answerLink: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: '#2f6fd6',
  },
  helpfulLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.text.tertiary,
  },
  helpfulRow: {flexDirection: 'row', gap: 10},
  voteChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.brand.ivory,
  },
  voteText: {fontFamily: fontFamily.bodyBold, fontSize: 12.5, color: colors.text.primary},
  noResults: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 20,
    color: colors.text.secondary,
    paddingVertical: 18,
  },
  rowDivider: {height: 1, backgroundColor: 'rgba(28,35,48,0.06)'},
  stuck: {
    backgroundColor: colors.brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  stuckTitle: {fontFamily: fontFamily.displayBold, fontSize: 18, color: colors.text.primary},
  stuckBody: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  stuckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'stretch',
    height: 52,
    borderRadius: 999,
    backgroundColor: '#25D366',
    marginTop: 4,
  },
  stuckBtnText: {fontFamily: fontFamily.bodyBold, fontSize: 14, color: colors.brand.white},
  pressed: {opacity: 0.7},
});
