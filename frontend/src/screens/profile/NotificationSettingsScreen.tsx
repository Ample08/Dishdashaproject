import React, {useCallback, useEffect, useState} from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {checkNotifications} from 'react-native-permissions';
import {useFocusEffect} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import {StackHeader} from '../../components';
import type {RootStackScreenProps} from '../../navigation/types';
import {colors, fontFamily} from '../../theme';

/** One toggle row's identity + its default on/off. */
type Toggle = {key: string; title: string; sub: string; icon: string; def: boolean};

const GROUPS: {label: string; recommended?: boolean; items: Toggle[]}[] = [
  {
    label: 'ORDERS',
    recommended: true,
    items: [
      {
        key: 'order_updates',
        title: 'Order updates',
        sub: 'Real-time status: preparing → ready → picked up',
        icon: 'notifications-outline',
        def: true,
      },
      {
        key: 'pickup_ready',
        title: 'Pickup ready',
        sub: 'The moment your food is ready — don’t leave it waiting',
        icon: 'time-outline',
        def: true,
      },
    ],
  },
  {
    label: 'RESERVATIONS',
    items: [
      {
        key: 'booking_reminders',
        title: 'Booking reminders',
        sub: '24 hours before your reservation',
        icon: 'notifications-outline',
        def: true,
      },
      {
        key: 'booking_updates',
        title: 'Booking updates',
        sub: 'Confirmed, modified, or cancelled',
        icon: 'checkmark-circle-outline',
        def: true,
      },
    ],
  },
  {
    label: 'LOYALTY',
    items: [
      {
        key: 'voucher_unlocked',
        title: 'Voucher unlocked',
        sub: 'The moment a new voucher hits your account',
        icon: 'gift-outline',
        def: true,
      },
      {
        key: 'tier_progress',
        title: 'Tier progress',
        sub: 'When you’re close to the next tier',
        icon: 'star-outline',
        def: true,
      },
      {
        key: 'weekly_summary',
        title: 'Weekly summary',
        sub: 'A recap of points earned and redeemed',
        icon: 'time-outline',
        def: false,
      },
    ],
  },
  {
    label: 'PROMOTIONS',
    items: [
      {
        key: 'personalized_offers',
        title: 'Personalized offers',
        sub: 'Deals picked based on what you love',
        icon: 'pricetag-outline',
        def: true,
      },
      {
        key: 'new_menu_items',
        title: 'New menu items',
        sub: 'When our chefs drop something new',
        icon: 'restaurant-outline',
        def: true,
      },
      {
        key: 'brand_announcements',
        title: 'Brand announcements',
        sub: 'Openings, seasonal events, campaign',
        icon: 'megaphone-outline',
        def: false,
      },
    ],
  },
];

const ALL = GROUPS.flatMap(g => g.items);
const storeKey = (k: string) => `@flavours/notif:${k}`;

/**
 * P4 · Notifications — per-category push toggles persisted locally
 * (AsyncStorage). When the OS notification permission is denied the P4b banner
 * appears and the toggles read as muted, prompting a jump to device settings.
 */
export function NotificationSettingsScreen({
  navigation,
}: RootStackScreenProps<'NotificationSettings'>) {
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(ALL.map(t => [t.key, t.def])),
  );
  const [osEnabled, setOsEnabled] = useState(true);

  // Load saved toggle states once.
  useEffect(() => {
    (async () => {
      const entries = await Promise.all(
        ALL.map(async t => [t.key, await AsyncStorage.getItem(storeKey(t.key))] as const),
      );
      setValues(prev => {
        const next = {...prev};
        entries.forEach(([key, v]) => {
          if (v != null) {
            next[key] = v === '1';
          }
        });
        return next;
      });
    })();
  }, []);

  // Re-check the OS permission whenever the screen regains focus (the user may
  // have flipped it in device settings and come back).
  useFocusEffect(
    useCallback(() => {
      checkNotifications()
        .then(({status}) => setOsEnabled(status === 'granted' || status === 'limited'))
        .catch(() => setOsEnabled(true));
    }, []),
  );

  const toggle = (key: string, val: boolean) => {
    setValues(prev => ({...prev, [key]: val}));
    AsyncStorage.setItem(storeKey(key), val ? '1' : '0').catch(() => {});
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <StackHeader title="Notifications" onBack={navigation.goBack} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          {paddingBottom: insets.bottom + 28},
        ]}>
        {/* P4b · permission-denied banner */}
        {!osEnabled ? (
          <View style={styles.banner}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
              <Icon name="alert-circle-outline" size={20} color={colors.brand.navy} />
              <Text style={styles.bannerTitle}>Notifications are off</Text>
            </View>
            <Text style={styles.bannerBody}>
              You’ve disabled notifications for Flavours in your device settings.
              Enable them to receive alerts.
            </Text>
            <Pressable onPress={() => Linking.openSettings().catch(() => {})}>
              <Text style={styles.bannerLink}>Open device settings →</Text>
            </Pressable>
          </View>
        ) : null}

        {GROUPS.map(group => (
          <View key={group.label} style={styles.group}>
            <View style={styles.groupHeader}>
              <Text style={styles.sectionLabel}>{group.label}</Text>
              {group.recommended ? (
                <View style={styles.recommend}>
                  <Text style={styles.recommendText}>RECOMMENDED</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.card}>
              {group.items.map((item, i) => (
                <View key={item.key}>
                  {i > 0 ? <View style={styles.rowDivider} /> : null}
                  <View style={styles.row}>
                    <View style={styles.rowIcon}>
                      <Icon
                        name={item.icon}
                        size={22}
                        color={colors.text.primary}
                      />
                    </View>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{item.title}</Text>
                      <Text style={styles.rowSub}>{item.sub}</Text>
                    </View>
                    <Switch
                      value={osEnabled && values[item.key]}
                      onValueChange={v => toggle(item.key, v)}
                      disabled={!osEnabled}
                      trackColor={{false: '#d8d3cb', true: colors.brand.teal}}
                      thumbColor={colors.brand.white}
                    />
                  </View>
                </View>
              ))}
            </View> 
          </View>
          
        ))}
        <Text style={styles.sectionbottom}>We'll never spam you — turn any of these off anytime.</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  scroll: {paddingHorizontal: 20, paddingTop: 4, gap: 8},
  banner: {
    backgroundColor: '#fbe6e6',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(203,62,62,0.25)',
    padding: 16,
    gap: 6,
    marginBottom: 8,
  },
  bannerTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: '#1C2330',
  },
  bannerBody: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#1C2330',
  },
  bannerLink: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: '#cb3e3e',
    marginTop: 2,
  },
  group: {gap: 4, marginTop: 8},
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
  },
  sectionLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(28,35,48,0.45)',
  },
   sectionbottom: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    marginVertical: 10,
    color: 'rgba(28,35,48,0.45)',
  },
  recommend: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.brand.pistachio,
  },
  recommendText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.brand.teal,
  },
  card: {
    backgroundColor: colors.brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    paddingHorizontal: 14,
  },
  row: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14},
  rowIcon: {width: 30, alignItems: 'center', justifyContent: 'center'},
  rowText: {flex: 1, gap: 2},
  rowTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  rowSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.secondary,
  },
  rowDivider: {height: 1, backgroundColor: 'rgba(28,35,48,0.06)'},
});
