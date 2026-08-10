import React from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import {StackHeader} from '../../components';
import {WhatsAppMark} from '../../components/icons';
import type {RootStackScreenProps} from '../../navigation/types';
import {useAuth} from '../../state/AuthContext';
import {colors, fontFamily} from '../../theme';

/**
 * P8 · Refer a Friend — the member's real referral code (ApiUser.referral_code)
 * with copy + share affordances. Sharing uses the native Share sheet (which
 * offers Copy on both platforms); WhatsApp deep-links when installed.
 */
export function ReferFriendScreen({
  navigation,
}: RootStackScreenProps<'ReferFriend'>) {
  const insets = useSafeAreaInsets();
  const {user} = useAuth();
  const code = user?.referral_code?.trim() || null;

  const message = code
    ? `Join me on Flavours by Dish Dash! Use my code ${code} — we each earn 100 pts when you place your first order.`
    : 'Join me on Flavours by Dish Dash — great food, real rewards.';

  const share = async () => {
    try {
      await Share.share({message});
    } catch {
      // user dismissed — no-op
    }
  };

  const shareWhatsApp = async () => {
    const url = `whatsapp://send?text=${encodeURIComponent(message)}`;
    const ok = await Linking.canOpenURL(url).catch(() => false);
    if (ok) {
      Linking.openURL(url).catch(() => share());
    } else {
      share();
    }
  };

  const copyOrShare = () => {
    if (!code) {
      return;
    }
    Toast.show({type: 'info', text1: 'Share your code', text2: code});
    share();
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <StackHeader title="Refer a Friend" onBack={navigation.goBack} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          {paddingBottom: insets.bottom + 28},
        ]}>
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroBadge}>
            <Icon name="gift" size={34} color={colors.brand.pistachio} />
          </View>
          <Text style={styles.heroEyebrow}>SHARE FLAVOURS · EARN TOGETHER</Text>
          <View style={styles.heroPtsRow}>
            <Text style={styles.heroPts}>100</Text>
            <Text style={styles.heroPtsUnit}>pts{'\n'}each</Text>
          </View>
          <Text style={styles.heroSub}>
            Share the app — you both earn 100 pts when they place their first
            order.
          </Text>
        </View>

        {/* Code */}
        <Text style={styles.sectionLabel}>YOUR CODE</Text>
        <View style={styles.codeCard}>
          <View style={styles.codeTextWrap}>
            <Text style={styles.codeLabel}>REFERRAL CODE</Text>
            <Text style={styles.codeValue}>{code ?? 'Not available yet'}</Text>
          </View>
          <Pressable
            style={({pressed}) => [
              styles.copyBtn,
              !code && styles.copyBtnOff,
              pressed && styles.pressed,
            ]}
            onPress={copyOrShare}
            disabled={!code}
            accessibilityRole="button">
            <Icon name="copy-outline" size={15} color={colors.brand.navy} />
            <Text style={styles.copyText}>Copy</Text>
          </Pressable>
        </View>

        {/* Share row */}
        <Text style={styles.sectionLabel}>SHARE VIA</Text>
        <View style={styles.shareRow}>
          <ShareButton label="WhatsApp" onPress={shareWhatsApp} bg="#e4f7ea">
            <WhatsAppMark size={26} />
          </ShareButton>
          <ShareButton label="Copy link" onPress={copyOrShare} bg="#eef1f6">
            <Icon name="link" size={22} color={colors.text.primary} />
          </ShareButton>
          <ShareButton label="Share" onPress={share} bg="#eef1f6">
            <Icon name="share-social" size={20} color={colors.text.primary} />
          </ShareButton>
          <ShareButton label="More" onPress={share} bg="#eef1f6">
            <Icon name="ellipsis-horizontal" size={22} color={colors.text.primary} />
          </ShareButton>
        </View>
      </ScrollView>
    </View>
  );
}

function ShareButton({
  label,
  onPress,
  bg,
  children,
}: {
  label: string;
  onPress: () => void;
  bg: string;
  children: React.ReactNode;
}) {
  return (
    <Pressable style={styles.shareBtn} onPress={onPress} accessibilityRole="button">
      <View style={[styles.shareCircle, {backgroundColor: bg}]}>{children}</View>
      <Text style={styles.shareLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  scroll: {paddingHorizontal: 20, paddingTop: 4, gap: 14},
  hero: {
    backgroundColor: colors.brand.teal,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 26,
    alignItems: 'center',
    gap: 8,
  },
  heroBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(158,211,135,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEyebrow: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1,
    color: colors.brand.pistachio,
    marginTop: 6,
  },
  heroPtsRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  heroPts: {
    fontFamily: fontFamily.displayBold,
    fontSize: 52,
    color: colors.brand.champagne,
  },
  heroPtsUnit: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    lineHeight: 18,
    color: colors.brand.champagne,
  },
  heroSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(249,240,234,0.82)',
    textAlign: 'center',
  },
  sectionLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(28,35,48,0.45)',
    marginTop: 6,
  },
  codeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    borderStyle: 'dashed',
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  codeTextWrap: {flex: 1, gap: 4},
  codeLabel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.text.tertiary,
  },
  codeValue: {
    fontFamily: fontFamily.bodyBlack,
    fontSize: 20,
    letterSpacing: 1,
    color: colors.text.primary,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 999,
    backgroundColor: colors.brand.pistachio,
  },
  copyBtnOff: {opacity: 0.4},
  copyText: {fontFamily: fontFamily.bodyBold, fontSize: 13, color: colors.brand.navy},
  shareRow: {flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4},
  shareBtn: {alignItems: 'center', gap: 8, width: 68},
  shareCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareLabel: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 11,
    color: colors.text.secondary,
  },
  pressed: {opacity: 0.7},
});
