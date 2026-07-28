import {api, unwrap} from './api';

export type ApiUser = {
  id: number;
  name: string;
  first_name?: string | null;
  last_name?: string | null;
  email: string | null;
  phone: string | null;
  dob?: string | null;
  referral_code?: string | null;
  /** The code this user redeemed (someone else's), if any. */
  referred_by?: string | null;
  avatar_url?: string | null;
  marketing_opt_in?: boolean;
  loyalty_points?: number;
  is_active: boolean;
};

/** Profile fields the backend accepts on PUT /api/app/profile. */
export type ProfilePatch = {
  name?: string; // display name (backend keeps a `name` column too)
  first_name?: string;
  last_name?: string;
  email?: string;
  dob?: string; // 'YYYY-MM-DD'
  marketing_opt_in?: boolean;
  referral_code?: string;
};

export type VerifyOtpResult = {
  user: ApiUser;
  token: string;
  isNewUser: boolean;
};

/** Request an OTP for a phone number. In mock mode the code is 123456. */
export async function requestOtp(phone: string): Promise<{devCode?: string}> {
  const res = await api.post('/api/app/auth/request-otp', {phone});
  return unwrap(res);
}

export async function verifyOtp(
  phone: string,
  code: string,
): Promise<VerifyOtpResult> {
  const res = await api.post('/api/app/auth/verify-otp', {phone, code});
  return unwrap(res);
}

export async function getProfile(): Promise<ApiUser> {
  const res = await api.get('/api/app/profile');
  return unwrap(res);
}

/**
 * AsyncStorage key: set once the user taps "Skip for now" on registration, so
 * the incomplete-profile redirect stops re-forcing Profile Setup on them. Kept
 * here so Splash / OTP / Profile Setup / AuthContext all agree on the key.
 */
export const PROFILE_SKIPPED_KEY = '@dishdash/profile_skipped';

/**
 * Per-user skip key. "Skip for now" is a personal choice, so it must SURVIVE
 * sign-out (otherwise signing back in re-forces Profile Setup) while not
 * leaking to a different user signing in on the same device.
 */
export function profileSkippedKey(userId?: number | null): string {
  return userId == null
    ? PROFILE_SKIPPED_KEY
    : `${PROFILE_SKIPPED_KEY}:${userId}`;
}

/**
 * Whether the user has finished registration (Module 1 · 4.1 required fields):
 * a real name, an email, and a date of birth. Incomplete users are routed back
 * to Profile Setup after login instead of into the app.
 */
export function isProfileComplete(user: ApiUser | null | undefined): boolean {
  if (!user) {
    return false;
  }
  const hasName =
    !!user.first_name?.trim() ||
    (!!user.name?.trim() && user.name.trim().toLowerCase() !== 'guest');
  return hasName && !!user.email?.trim() && !!user.dob;
}

export async function updateProfile(patch: ProfilePatch): Promise<ApiUser> {
  const res = await api.put('/api/app/profile', patch);
  return unwrap(res);
}

/* ------------------------------------------------------------------ *
 * Social sign-in (Google / Apple)
 * ------------------------------------------------------------------ */

export type SocialProvider = 'google' | 'apple';

/** POST /auth/google | /auth/apple — verify-otp's envelope plus social flags. */
export type SocialAuthResult = {
  user: ApiUser;
  token: string;
  isNewUser: boolean;
  /** true when the provider was attached to an existing email account. */
  linked: boolean;
  provider: SocialProvider;
  /** Social signups have no phone yet — send the user to profile setup. */
  needsPhone: boolean;
  /**
   * false whenever the backend did NOT cryptographically verify the id_token.
   * In `SOCIAL_AUTH_MODE=mock` (the backend default) this is always false.
   */
  verified: boolean;
};

/** What the provider tells us about the user. Mock mode trusts this verbatim. */
export type SocialProfile = {
  provider_user_id: string;
  email?: string;
  name?: string;
};

/**
 * Sign in with Google / Apple.
 *
 * Two mutually exclusive payloads, matching the two backend modes:
 *  - `{id_token}`  → `SOCIAL_AUTH_MODE=live`. Google verifies the token against
 *    its JWKS. **Apple live verification is not implemented backend-side and
 *    returns 400.**
 *  - `{profile}`   → `SOCIAL_AUTH_MODE=mock` (the backend default). The profile
 *    is trusted as-is and the result comes back with `verified: false`.
 *    THIS IS NOT AUTHENTICATION — development only.
 *
 * Callers must check `result.verified` before treating the session as trusted.
 */
export async function socialSignIn(
  provider: SocialProvider,
  payload: {id_token: string} | {profile: SocialProfile},
): Promise<SocialAuthResult> {
  const res = await api.post(`/api/app/auth/${provider}`, payload);
  return unwrap(res);
}

/**
 * Dev-only stand-in for a native SDK's provider profile.
 *
 * The real flow needs @react-native-google-signin/google-signin (Google) or
 * @invertase/react-native-apple-authentication (Apple) to hand us a signed
 * `id_token`. Neither package is installed, so this fabricates a stable
 * per-device identity purely so the backend's mock mode has something to key
 * on. It must never ship enabled — see the TODO at the call site in
 * HandoffScreen.
 */
export function devMockSocialProfile(
  provider: SocialProvider,
  deviceId: string,
): SocialProfile {
  const short = deviceId.slice(0, 12);
  return {
    provider_user_id: `${provider}-mock-${short}`,
    email: `${provider}.mock.${short}@dishdash.dev`,
    name: 'Mock Social User',
  };
}

/** Providers currently attached to the signed-in account. */
export async function getLinkedAccounts(): Promise<
  Array<{provider?: string; [k: string]: any}>
> {
  const res = await api.get('/api/app/auth/linked-accounts');
  return unwrap(res) ?? [];
}

/* ------------------------------------------------------------------ *
 * Profile photo
 * ------------------------------------------------------------------ */

/** The bits of a react-native-image-picker `Asset` an upload needs. */
export type PickedPhoto = {
  uri: string;
  fileName?: string | null;
  type?: string | null;
};

/**
 * POST /profile/photo — multipart/form-data, field name `file`.
 * React Native's FormData takes `{uri, name, type}` rather than a Blob, and the
 * api instance defaults to `application/json`, so the header is overridden here
 * (undefined lets axios/RN set the multipart boundary itself).
 */
export async function uploadProfilePhoto(photo: PickedPhoto): Promise<ApiUser> {
  const form = new FormData();
  form.append('file', {
    uri: photo.uri,
    name: photo.fileName ?? `avatar-${Date.now()}.jpg`,
    type: photo.type ?? 'image/jpeg',
  } as any);

  const res = await api.post('/api/app/profile/photo', form, {
    headers: {'Content-Type': 'multipart/form-data'},
    // Images are much slower than a JSON round-trip.
    timeout: 60000,
    transformRequest: [d => d], // keep FormData intact — do not JSON-stringify
  });
  return unwrap(res);
}

/** DELETE /profile/photo — returns the user with `avatar_url` cleared. */
export async function deleteProfilePhoto(): Promise<ApiUser> {
  const res = await api.delete('/api/app/profile/photo');
  return unwrap(res);
}

/* ------------------------------------------------------------------ *
 * Referrals
 * ------------------------------------------------------------------ */

export type ReferralSummary = {
  /** The signed-in user's own code, to share with friends. */
  referral_code: string | null;
  /** The code they redeemed, if any — non-null means they can't apply another. */
  referred_by: string | null;
  referred_count: number;
  points_per_referral: number;
  points_for_friend: number;
};

export type ApplyReferralResult = {
  applied: boolean;
  referral_code: string;
  points_awarded: number;
  loyalty_points: number;
};

export async function getReferralSummary(): Promise<ReferralSummary> {
  const res = await api.get('/api/app/referral');
  return unwrap(res);
}

/**
 * POST /referral/apply. The backend rejects with 400 and one of these messages,
 * which screens surface verbatim:
 *   "Invalid referral code"
 *   "You have already used a referral code"
 *   "You cannot use your own referral code"
 */
export async function applyReferralCode(
  referralCode: string,
): Promise<ApplyReferralResult> {
  const res = await api.post('/api/app/referral/apply', {
    referral_code: referralCode,
  });
  return unwrap(res);
}

/* ------------------------------------------------------------------ *
 * Push notifications
 * ------------------------------------------------------------------ */

export type DevicePlatform = 'ios' | 'android' | 'web';

/**
 * POST /device-token — idempotent on the token. Call after login once the
 * notification permission has been granted and a push library has produced a
 * real FCM/APNs token.
 */
export async function registerDeviceToken(
  token: string,
  platform: DevicePlatform,
): Promise<void> {
  await api.post('/api/app/device-token', {token, platform});
}
