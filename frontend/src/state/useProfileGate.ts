import {useCallback} from 'react';
import {useNavigation} from '@react-navigation/native';
import type {RootStackNavigationProp} from '../navigation/types';
import {useAuth} from './AuthContext';

/**
 * Guests may browse freely, but anything that commits — placing an order,
 * confirming a table, spending or claiming loyalty points — needs a finished
 * profile (name + email + date of birth).
 *
 * `requireProfile(action)` runs `action` when the profile is complete, and
 * otherwise pushes the Edit-account-details screen (NOT the Profile Setup
 * onboarding form — these users are already signed in). Saving there sends them
 * straight back to the screen they were on, so they can retry immediately.
 *
 * Usage:
 *   const requireProfile = useProfileGate();
 *   const onPay = () => requireProfile(() => { ...place the order... });
 */
export function useProfileGate() {
  const {profileComplete} = useAuth();
  const navigation = useNavigation<RootStackNavigationProp>();

  return useCallback(
    (action: () => void, message = 'Add your details to continue.') => {
      if (profileComplete) {
        action();
        return;
      }
      // No toast here — EditProfile shows the same reason as a banner, and a
      // global toast lingered across screens ("Just one step first" stuck).
      navigation.navigate('EditProfile', {reason: message});
    },
    [profileComplete, navigation],
  );
}
