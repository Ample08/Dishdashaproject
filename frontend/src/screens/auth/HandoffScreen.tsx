import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {RootStackScreenProps} from '../../navigation/types';
import {
  AppleLogo,
  CreamBackground,
  GoogleLogo,
  MascotLoader,
  PrimaryButton,
} from '../../components';
import {apiErrorMessage, classifyError} from '../../services/api';
import {
  devMockSocialProfile,
  isProfileComplete,
} from '../../services/authService';
import {useAuth} from '../../state/AuthContext';
import {colors, fontFamily} from '../../theme';

/**
 * Google / Apple Handoff (Figma 784:71 / 784:95)
 *
 * Calls POST /api/app/auth/{google|apple} and stores the session exactly like
 * the OTP path does, then routes on `needsPhone` / profile completeness.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * ⚠️  THIS IS NOT REAL AUTHENTICATION YET.
 * The backend defaults to `SOCIAL_AUTH_MODE=mock`, where it trusts whatever
 * `profile` the client sends and answers `verified: false`. Nothing is checked
 * against Google or Apple. See the TODO on `startSignIn` below.
 * ─────────────────────────────────────────────────────────────────────────────
 */
type Props = RootStackScreenProps<'Handoff'>;

/**
 * Stable per-install id so mock sign-ins land on the same backend account
 * across app restarts instead of creating a new user every time.
 */
const DEVICE_ID_KEY = '@dishdash/mock_social_device_id';

async function mockDeviceId(): Promise<string> {
  const existing = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (existing) {
    return existing;
  }
  const fresh = `${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 10)}`;
  await AsyncStorage.setItem(DEVICE_ID_KEY, fresh);
  return fresh;
}

export function HandoffScreen({navigation, route}: Props) {
  const {width, height} = useWindowDimensions();
  const provider = route.params?.provider ?? 'google';
  const isGoogle = provider === 'google';
  const {socialSignIn, profileSkipped} = useAuth();

  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);
  const cancelled = useRef(false);

  const startSignIn = useCallback(async () => {
    cancelled.current = false;
    setBusy(true);
    setError(null);
    setUnverified(false);

    try {
      // ─────────────────────────────────────────────────────────────────────
      // TODO(auth): BLOCKING BEFORE RELEASE — replace this mock profile with a
      // real `id_token` from a native SDK:
      //   Google → @react-native-google-signin/google-signin
      //            const {idToken} = await GoogleSignin.signIn();
      //            socialSignIn('google', {id_token: idToken})
      //   Apple  → @invertase/react-native-apple-authentication
      //            (and the backend's live Apple JWKS verification, which is
      //             NOT implemented yet and currently answers 400)
      // Neither package is installed. Until then this hits the backend's
      // mock mode, which TRUSTS the profile below without verifying anything.
      // Shipping this path would let anyone sign in as anyone.
      // ─────────────────────────────────────────────────────────────────────
      const deviceId = await mockDeviceId();
      const profile = devMockSocialProfile(provider, deviceId);

      const result = await socialSignIn(provider, {profile});
      if (cancelled.current) {
        return;
      }

      // `verified: false` means the backend did not check the token — surface
      // it rather than pretending the sign-in was authenticated.
      if (!result.verified) {
        setUnverified(true);
      }

      if (result.needsPhone) {
        // Social signups have no phone number yet — collect it before letting
        // them into the app (orders / bookings need a reachable number).
        navigation.replace('PhoneVerify', {provider});
        return;
      }

      const needsProfile = !isProfileComplete(result.user) && !profileSkipped;
      if (result.isNewUser || needsProfile) {
        navigation.reset({
          index: 0,
          routes: [
            {
              name: 'ProfileSetup',
              params: {
                sso: true,
                prefill: {
                  firstName: result.user.first_name ?? undefined,
                  lastName: result.user.last_name ?? undefined,
                  email: result.user.email ?? undefined,
                },
              },
            },
          ],
        });
        return;
      }

      // TODO(push): no push library is wired up in this app yet, so there is no
      // FCM/APNs token to send. Once one is added, call
      // `registerDeviceToken(token, Platform.OS)` from services/authService
      // here (and after OTP login) instead of inventing a token.
      navigation.reset({index: 0, routes: [{name: 'MainTabs'}]});
    } catch (e: any) {
      if (cancelled.current) {
        return;
      }
      const kind = classifyError(e);
      setError(
        kind === 'offline'
          ? "You're offline. Check your connection and try again."
          : apiErrorMessage(e, `Couldn't sign you in with ${isGoogle ? 'Google' : 'Apple'}.`),
      );
    } finally {
      if (!cancelled.current) {
        setBusy(false);
      }
    }
  }, [isGoogle, navigation, profileSkipped, provider, socialSignIn]);

  useEffect(() => {
    startSignIn();
    return () => {
      cancelled.current = true;
    };
  }, [startSignIn]);

  const cancel = () => {
    cancelled.current = true;
    navigation.goBack();
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />
      <CreamBackground width={width} height={height} cx={width} rx={width} ry={height} />

      <View style={styles.center}>
        {busy ? <MascotLoader size={142} /> : null}

        <View style={styles.logoCard}>
          {isGoogle ? <GoogleLogo size={44} /> : <AppleLogo size={44} />}
        </View>

        <Text style={styles.title}>
          {error
            ? "That didn't work"
            : `Continuing with ${isGoogle ? 'Google' : 'Apple'}…`}
        </Text>
        <Text style={styles.subtitle}>
          {error ?? 'Talking to the provider. This usually takes a few seconds.'}
        </Text>

        {unverified ? (
          <Text style={styles.devWarning}>
            DEV MODE · this sign-in was not verified with{' '}
            {isGoogle ? 'Google' : 'Apple'}. Not for production use.
          </Text>
        ) : null}

        {error ? (
          <PrimaryButton label="Try again" onPress={startSignIn} disabled={busy} />
        ) : null}

        <Pressable onPress={cancel} accessibilityRole="button" disabled={false}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.brand.ivory},
  center: {
    position: 'absolute',
    top: 300,
    left: 0,
    width: '100%',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 28,
  },
  logoCard: {
    width: 80,
    height: 80,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.brand.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: {width: 0, height: 6},
    elevation: 3,
  },
  title: {
    width: '100%',
    fontFamily: fontFamily.displayBold,
    fontSize: 26,
    color: colors.text.primary,
    textAlign: 'center',
  },
  subtitle: {
    width: '100%',
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  devWarning: {
    width: '100%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(190,45,45,0.22)',
    backgroundColor: 'rgba(190,45,45,0.08)',
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12,
    color: colors.status.error,
    textAlign: 'center',
  },
  cancel: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.text.tertiary,
    textAlign: 'center',
  },
});
