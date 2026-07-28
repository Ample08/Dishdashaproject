import React, {useCallback, useState} from 'react';
import {Platform, Pressable, StyleSheet, Text, View} from 'react-native';
import {PERMISSIONS, request} from 'react-native-permissions';
import {useFocusEffect} from '@react-navigation/native';
import type {RootStackScreenProps} from '../../navigation/types';
import {PermissionScaffold} from '../../components';
import FastImage from 'react-native-fast-image';
import {
  formatAddress,
  listAddresses,
  type UserAddress,
} from '../../services/addressService';
import {colors, fontFamily} from '../../theme';

// TODO(asset): swap for the real `location_anim` GIF/Lottie when provided.
const LOCATION_ANIM = require('../../../assets/animations/location_anim_v3.gif');

/**
 * Location permission primer (Figma 702:5).
 *
 * The OS permission only unlocks nearby-branch / delivery-estimate features —
 * it never yields a street address. The address an order is actually delivered
 * to is a saved record on the backend (/api/app/profile/addresses), so this
 * screen also links into the Saved Addresses manager and shows the current
 * default once one exists.
 */
type Props = RootStackScreenProps<'Location'>;

export function LocationScreen({navigation}: Props) {
  const [defaultAddress, setDefaultAddress] = useState<UserAddress | null>(null);
  const [loading, setLoading] = useState(true);

  // Re-read on focus so coming back from the manager reflects any change.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setLoading(true);
      listAddresses()
        .then(list => {
          if (alive) {
            // The API returns the default first.
            setDefaultAddress(list.find(a => a.is_default) ?? list[0] ?? null);
          }
        })
        .catch(() => {
          // Not signed in / offline — the primer still works without it.
        })
        .finally(() => {
          if (alive) {
            setLoading(false);
          }
        });
      return () => {
        alive = false;
      };
    }, []),
  );

  const next = () => navigation.navigate('Notifications');

  const grant = async () => {
    try {
      await request(
        Platform.OS === 'ios'
          ? PERMISSIONS.IOS.LOCATION_WHEN_IN_USE
          : PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
      );
    } catch {
      // proceed regardless of outcome
    }
    next();
  };

  const manageAddresses = () => navigation.navigate('SavedAddresses');

  return (
    <View style={styles.root}>
      <PermissionScaffold
        illustration={
          <FastImage
            source={LOCATION_ANIM}
            style={styles.anim}
            resizeMode={FastImage.resizeMode.contain}
          />
        }
        topOffset={88}
        title="Quick favour, my friend?"
        subtitle="I know — another permission. Promise this one's just so we can send the right flavour your way, nothing more then:"
        benefits={['Faster delivery', 'Nearest dine-in', 'Emirate-only perks']}
        primaryLabel="Sure, find me"
        onPrimary={grant}
        onSkip={next}
      />

      <Pressable
        style={styles.addressLink}
        onPress={manageAddresses}
        accessibilityRole="button">
        <Text style={styles.addressLinkText}>
          {loading
            ? 'Checking your saved addresses…'
            : defaultAddress
            ? `Delivering to ${formatAddress(defaultAddress)} · Change`
            : 'Add a delivery address'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  anim: {width: 280, height: 200},
  addressLink: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 18,
    paddingVertical: 10,
    alignItems: 'center',
  },
  addressLinkText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.text.tertiary,
    textAlign: 'center',
  },
});
