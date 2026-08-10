import React, {useMemo, useState} from 'react';
import {Image, ScrollView, StatusBar, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {BottomSheet, ProfileListRow, ProfileRowDivider} from '../../components';
import type {TabScreenProps} from '../../navigation/types';
import {useAuth} from '../../state/AuthContext';
import {useLoyalty} from '../../state/LoyaltyContext';
import {colors, fontFamily} from '../../theme';
import {
  DeleteAccountSheetBody,
  LogoutSheetBody,
  VerifyDeleteSheetBody,
} from '../profile/accountSheets';

/** Which account-management sheet is open (P9 / P10 / P10b), if any. */
type Sheet = 'logout' | 'delete' | 'verify' | null;

export function ProfileHomeScreen({navigation}: TabScreenProps<'Profile'>) {
  const insets = useSafeAreaInsets();
  const {user, signOut} = useAuth();
  const {tier, points} = useLoyalty();
  const [sheet, setSheet] = useState<Sheet>(null);

  const displayName = useMemo(() => {
    const full = [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim();
    return full || user?.name?.trim() || 'Guest';
  }, [user]);
  const initial = displayName.charAt(0).toUpperCase();
  const firstName = displayName.split(/\s+/)[0];

  const doSignOut = async () => {
    setSheet(null);
    await signOut();
    navigation.getParent()?.reset({index: 0, routes: [{name: 'SignIn'}]});
  };

  const doDelete = async () => {
    // No delete-account endpoint yet — clear the session locally, then show the
    // P11 farewell (which lands on Sign In).
    setSheet(null);
    await signOut();
    navigation
      .getParent()
      ?.reset({index: 0, routes: [{name: 'AccountDeleted', params: {name: firstName}}]});
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.body, {paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32}]}>
        {/* IdentityHero */}
        <View style={styles.hero}>
          <View style={styles.row1}>
            <View style={styles.avatar}>
              {user?.avatar_url ? (
                <Image source={{uri: user.avatar_url}} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarText}>{initial}</Text>
              )}
            </View>
            <View style={styles.idStack}>
              <Text style={styles.name} numberOfLines={1}>
                {displayName}
              </Text>
              <View style={styles.tierBadge}>
                <View style={styles.tierDot} />
                <Text style={styles.tierText}>{tier.name.toUpperCase()} MEMBER</Text>
              </View>
            </View>
          </View>
          <View style={styles.row2}>
            <Text style={styles.email}>{user?.email || 'Not added'}</Text>
            <Text style={styles.phone}>{user?.phone ?? '—'}</Text>
            <Text style={styles.memberSince}>
              {points.toLocaleString()} POINTS · {tier.name.toUpperCase()} TIER
            </Text>
          </View>
        </View>

        <SectionLabel>ACCOUNT</SectionLabel>
        <View style={styles.card}>
          <ProfileListRow
            icon="person-outline"
            title="Edit Profile"
            subtitle="Update name, email, photo"
            onPress={() => navigation.navigate('EditProfile', undefined)}
          />
          <ProfileRowDivider />
          <ProfileListRow
            icon="card-outline"
            title="Payment Methods"
            subtitle="Cards, Apple Pay, wallet"
            onPress={() => navigation.navigate('PaymentMethods')}
          />
          <ProfileRowDivider />
          <ProfileListRow
            icon="notifications-outline"
            title="Notifications"
            subtitle="Order updates, promos, reminders"
            onPress={() => navigation.navigate('NotificationSettings')}
          />
        </View>

        <SectionLabel>REWARDS</SectionLabel>
        <View style={styles.card}>
          <ProfileListRow
            icon="gift-outline"
            title="Refer a Friend"
            subtitle="You both earn 100 pts"
            onPress={() => navigation.navigate('ReferFriend')}
          />
          <ProfileRowDivider />
          <ProfileListRow
            icon="time-outline"
            title="Loyalty History"
            subtitle="All earn + redeem activity"
            onPress={() => navigation.navigate('LoyaltyHistory')}
          />
        </View>

        <SectionLabel>SUPPORT</SectionLabel>
        <View style={styles.card}>
          <ProfileListRow
            icon="help-circle-outline"
            title="Help & Support"
            subtitle="FAQ, contact us"
            onPress={() => navigation.navigate('HelpSupport')}
          />
          <ProfileRowDivider />
          <ProfileListRow
            icon="information-circle-outline"
            title="About & Legal"
            subtitle="Privacy · Terms · Version"
            onPress={() => navigation.navigate('AboutLegal')}
          />
        </View>

        <SectionLabel session>SESSION</SectionLabel>
        <View style={styles.card}>
          <ProfileListRow
            icon="log-out-outline"
            title="Log out"
            subtitle="Sign out of this device"
            onPress={() => setSheet('logout')}
          />
          <ProfileRowDivider inset={20} />
          <ProfileListRow
            icon="trash-outline"
            title="Delete Account"
            subtitle="Permanently erase your account"
            danger
            onPress={() => setSheet('delete')}
          />
        </View>
      </ScrollView>

      {/* P9 · Log out */}
      <BottomSheet visible={sheet === 'logout'} onClose={() => setSheet(null)}>
        <LogoutSheetBody onConfirm={doSignOut} onCancel={() => setSheet(null)} />
      </BottomSheet>

      {/* P10 · Delete account */}
      <BottomSheet visible={sheet === 'delete'} onClose={() => setSheet(null)}>
        <DeleteAccountSheetBody
          onContinue={() => setSheet('verify')}
          onCancel={() => setSheet(null)}
        />
      </BottomSheet>

      {/* P10b · Verify to delete */}
      <BottomSheet
        visible={sheet === 'verify'}
        onClose={() => setSheet(null)}
        avoidKeyboard>

        <VerifyDeleteSheetBody
          registeredPhone={user?.phone ?? null}
          onConfirm={doDelete}
          onCancel={() => setSheet(null)}
        />
      </BottomSheet>
    </View>
  );
}

function SectionLabel({children, session}: {children: string; session?: boolean}) {
  return (
    <View style={session ? styles.sectionSession : styles.section}>
      <Text style={session ? styles.sectionTextSession : styles.sectionText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  body: {paddingHorizontal: 20, gap: 12},
  hero: {
    backgroundColor: colors.brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    paddingHorizontal: 20,
    paddingVertical: 22,
    gap: 8,
    shadowColor: 'rgba(28,36,48,0.06)',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 3,
  },
  row1: {flexDirection: 'row', alignItems: 'center', gap: 16, height: 90},
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.brand.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {width: '100%', height: '100%'},
  avatarText: {fontFamily: fontFamily.displayBold, fontSize: 28, color: colors.text.primary},
  idStack: {flex: 1, gap: 6},
  name: {fontFamily: fontFamily.displayBold, fontSize: 22, color: colors.text.primary},
  tierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 19,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(244,165,116,0.22)',
    alignSelf: 'flex-start',
  },
  tierDot: {width: 6, height: 6, borderRadius: 3, backgroundColor: '#f4a574'},
  tierText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.text.primary,
  },
  row2: {gap: 4},
  email: {fontFamily: fontFamily.bodyMedium, fontSize: 13, color: 'rgba(28,35,48,0.65)'},
  phone: {fontFamily: fontFamily.bodyMedium, fontSize: 13, color: 'rgba(28,35,48,0.55)'},
  memberSince: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 11,
    letterSpacing: 0.88,
    color: 'rgba(28,35,48,0.45)',
  },
  section: {paddingTop: 8, paddingBottom: 4},
  sectionText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.32,
    color: 'rgba(28,35,48,0.45)',
  },
  sectionSession: {height: 25, justifyContent: 'center'},
  sectionTextSession: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 0.88,
    color: 'rgba(28,35,48,0.5)',
  },
  card: {
    backgroundColor: colors.brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(28,35,48,0.05)',
    overflow: 'hidden',
  },
});
