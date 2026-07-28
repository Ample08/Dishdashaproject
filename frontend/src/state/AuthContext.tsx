import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {setAuthToken} from '../services/api';
import {
  requestOtp as apiRequestOtp,
  verifyOtp as apiVerifyOtp,
  updateProfile as apiUpdateProfile,
  getProfile as apiGetProfile,
  socialSignIn as apiSocialSignIn,
  uploadProfilePhoto as apiUploadProfilePhoto,
  deleteProfilePhoto as apiDeleteProfilePhoto,
  isProfileComplete,
  profileSkippedKey,
  type ApiUser,
  type ProfilePatch,
  type PickedPhoto,
  type SocialAuthResult,
  type SocialProfile,
  type SocialProvider,
} from '../services/authService';
import {hydrateMenu} from '../services/menuService';
import {hydrateBranches} from '../services/reservationService';
import {hydrateExperiences} from '../services/loyaltyService';

const TOKEN_KEY = '@dishdash/token';
const USER_KEY = '@dishdash/user';

type AuthValue = {
  ready: boolean;
  token: string | null;
  user: ApiUser | null;
  isAuthed: boolean;
  requestOtp: (phone: string) => Promise<{devCode?: string}>;
  verifyOtp: (
    phone: string,
    code: string,
  ) => Promise<{isNewUser: boolean; user: ApiUser; profileSkipped: boolean}>;
  /**
   * Google / Apple sign-in. Stores the token exactly like {@link verifyOtp}.
   * The caller gets the full result back so it can honour `needsPhone` (social
   * signups have no phone yet) and warn on `verified === false` (the backend's
   * mock mode did not verify anything).
   */
  socialSignIn: (
    provider: SocialProvider,
    payload: {id_token: string} | {profile: SocialProfile},
  ) => Promise<SocialAuthResult>;
  updateProfile: (patch: ProfilePatch) => Promise<ApiUser>;
  /** Upload a picked image as the avatar; returns the refreshed user. */
  uploadPhoto: (photo: PickedPhoto) => Promise<ApiUser>;
  /** Remove the avatar; returns the refreshed user. */
  removePhoto: () => Promise<ApiUser>;
  /** Re-fetch the signed-in user's profile from the backend. */
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  /**
   * Registration finished (name + email + date of birth on file). Screens gate
   * ordering / booking / loyalty on this — browsing stays open to everyone.
   */
  profileComplete: boolean;
  /** The user tapped "Skip for now", so don't force Profile Setup on launch. */
  profileSkipped: boolean;
  /** Remember the skip so Splash / OTP stop re-routing into Profile Setup. */
  markProfileSkipped: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<ApiUser | null>(null);
  const [profileSkipped, setProfileSkipped] = useState(false);

  // Restore a persisted session + hydrate the menu catalog on startup.
  useEffect(() => {
    (async () => {
      try {
        const [savedToken, savedUser] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(USER_KEY),
        ]);
        if (savedToken) {
          setAuthToken(savedToken);
          setToken(savedToken);
        }
        const parsedUser: ApiUser | null = savedUser
          ? JSON.parse(savedUser)
          : null;
        const skipped = await AsyncStorage.getItem(
          profileSkippedKey(parsedUser?.id),
        );
        setProfileSkipped(skipped === '1');
        if (parsedUser) {
          setUser(parsedUser);
        }
        // With a restored session, pull the latest profile so the Home
        // greeting / details reflect the server (name, email, points, etc.).
        if (savedToken) {
          apiGetProfile()
            .then(fresh => {
              setUser(fresh);
              AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));
            })
            .catch(() => {});
        }
      } catch {
        // ignore — start unauthenticated
      } finally {
        setReady(true);
      }
      // Public catalog; runs regardless of auth. Silently falls back to mock.
      hydrateMenu();
      hydrateBranches();
      hydrateExperiences();
    })();
  }, []);

  const requestOtp = useCallback((phone: string) => apiRequestOtp(phone), []);

  const verifyOtp = useCallback(async (phone: string, code: string) => {
    const result = await apiVerifyOtp(phone, code);
    setAuthToken(result.token);
    setToken(result.token);
    setUser(result.user);
    await AsyncStorage.setItem(TOKEN_KEY, result.token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(result.user));
    // Load THIS user's earlier "Skip for now" choice and hand it back, so the
    // caller routes on a fresh value instead of the stale render-time one.
    const stored = await AsyncStorage.getItem(
      profileSkippedKey(result.user.id),
    );
    const skipped = stored === '1';
    setProfileSkipped(skipped);
    return {
      isNewUser: result.isNewUser,
      user: result.user,
      profileSkipped: skipped,
    };
  }, []);

  const socialSignIn = useCallback(
    async (
      provider: SocialProvider,
      payload: {id_token: string} | {profile: SocialProfile},
    ) => {
      const result = await apiSocialSignIn(provider, payload);
      // Same persistence path as verify-otp, so a social session survives a
      // restart identically to a phone session.
      setAuthToken(result.token);
      setToken(result.token);
      setUser(result.user);
      await AsyncStorage.setItem(TOKEN_KEY, result.token);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(result.user));
      return result;
    },
    [],
  );

  const uploadPhoto = useCallback(async (photo: PickedPhoto) => {
    const updated = await apiUploadProfilePhoto(photo);
    setUser(updated);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(updated));
    return updated;
  }, []);

  const removePhoto = useCallback(async () => {
    const updated = await apiDeleteProfilePhoto();
    setUser(updated);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(updated));
    return updated;
  }, []);

  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      const updated = await apiUpdateProfile(patch);
      setUser(updated);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(updated));
      return updated;
    },
    [],
  );

  const refreshProfile = useCallback(async () => {
    try {
      const fresh = await apiGetProfile();
      setUser(fresh);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));
    } catch {
      // keep the cached user on failure
    }
  }, []);

  const markProfileSkipped = useCallback(async () => {
    setProfileSkipped(true);
    await AsyncStorage.setItem(profileSkippedKey(user?.id), '1');
  }, [user]);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setProfileSkipped(false);
    await AsyncStorage.removeItem(TOKEN_KEY);
    await AsyncStorage.removeItem(USER_KEY);
    // NOTE: the per-user skip flag is deliberately NOT removed — signing back
    // in must not re-force Profile Setup on someone who already skipped it.
  }, []);

  const profileComplete = isProfileComplete(user);

  const value = useMemo<AuthValue>(
    () => ({
      ready,
      token,
      user,
      isAuthed: !!token,
      requestOtp,
      verifyOtp,
      socialSignIn,
      updateProfile,
      uploadPhoto,
      removePhoto,
      refreshProfile,
      signOut,
      profileComplete,
      profileSkipped,
      markProfileSkipped,
    }),
    [
      ready,
      token,
      user,
      requestOtp,
      verifyOtp,
      socialSignIn,
      updateProfile,
      uploadPhoto,
      removePhoto,
      refreshProfile,
      signOut,
      profileComplete,
      profileSkipped,
      markProfileSkipped,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
