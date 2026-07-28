import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import Icon from 'react-native-vector-icons/Ionicons';
import type {RootStackScreenProps} from '../../navigation/types';
import {
  BackButton,
  BottomSheet,
  ConfirmDialog,
  PrimaryButton,
  TextField,
} from '../../components';
import {apiErrorMessage, firstValidationMessage} from '../../services/api';
import {
  createAddress,
  deleteAddress,
  formatAddress,
  listAddresses,
  setDefaultAddress,
  updateAddress,
  type AddressPayload,
  type UserAddress,
} from '../../services/addressService';
import {colors, fontFamily} from '../../theme';

/**
 * Saved addresses — /api/app/profile/addresses.
 *
 * Backend rules this screen mirrors (it never fakes them client-side, it just
 * re-reads the list after every mutation):
 *  - the first address saved automatically becomes the default;
 *  - exactly one address is the default at a time;
 *  - deleting the default promotes the next most recent one.
 *
 * Entered from the Location step during onboarding, or as a standalone manager.
 * With `params.picking` the rows act as a picker and pop back on selection.
 */
type Props = RootStackScreenProps<'SavedAddresses'>;

type FormState = {
  label: string;
  address_line: string;
  building: string;
  apartment: string;
  area: string;
  city: string;
  directions: string;
};

const EMPTY_FORM: FormState = {
  label: '',
  address_line: '',
  building: '',
  apartment: '',
  area: '',
  city: '',
  directions: '',
};

function toForm(a: UserAddress): FormState {
  return {
    label: a.label ?? '',
    address_line: a.address_line ?? '',
    building: a.building ?? '',
    apartment: a.apartment ?? '',
    area: a.area ?? '',
    city: a.city ?? '',
    directions: a.directions ?? '',
  };
}

/** Drop blanks so we never overwrite stored values with empty strings. */
function toPayload(form: FormState): AddressPayload {
  const payload: AddressPayload = {address_line: form.address_line.trim()};
  if (form.label.trim()) payload.label = form.label.trim();
  if (form.building.trim()) payload.building = form.building.trim();
  if (form.apartment.trim()) payload.apartment = form.apartment.trim();
  if (form.area.trim()) payload.area = form.area.trim();
  if (form.city.trim()) payload.city = form.city.trim();
  if (form.directions.trim()) payload.directions = form.directions.trim();
  return payload;
}

export function SavedAddressesScreen({navigation, route}: Props) {
  const picking = route.params?.picking ?? false;

  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Add / edit sheet
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UserAddress | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [lineError, setLineError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  // Per-row in-flight id, so only the touched row shows a spinner.
  const [rowBusyId, setRowBusyId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<UserAddress | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setAddresses(await listAddresses());
    } catch (error) {
      setLoadError(apiErrorMessage(error, "Couldn't load your addresses."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setLineError(undefined);
    setFormOpen(true);
  };

  const openEdit = (address: UserAddress) => {
    setEditing(address);
    setForm(toForm(address));
    setFormError(null);
    setLineError(undefined);
    setFormOpen(true);
  };

  const save = async () => {
    if (saving) {
      return;
    }
    if (!form.address_line.trim()) {
      setLineError('Street address is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    setLineError(undefined);
    try {
      if (editing) {
        await updateAddress(editing.id, toPayload(form));
      } else {
        await createAddress(toPayload(form));
      }
      setFormOpen(false);
      await load();
      Toast.show({
        type: 'success',
        text1: editing ? 'Address updated' : 'Address saved',
        // The backend, not this screen, decides the first-address-is-default rule.
        text2:
          !editing && addresses.length === 0
            ? "It's your default address."
            : undefined,
      });
    } catch (error) {
      setFormError(
        firstValidationMessage(error) ??
          apiErrorMessage(error, "Couldn't save that address."),
      );
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async (address: UserAddress) => {
    if (address.is_default || rowBusyId !== null) {
      return;
    }
    setRowBusyId(address.id);
    try {
      await setDefaultAddress(address.id);
      await load();
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Couldn't set the default",
        text2: apiErrorMessage(error),
      });
    } finally {
      setRowBusyId(null);
    }
  };

  const confirmDelete = async () => {
    const target = pendingDelete;
    setPendingDelete(null);
    if (!target) {
      return;
    }
    setRowBusyId(target.id);
    try {
      await deleteAddress(target.id);
      await load();
      Toast.show({
        type: 'success',
        text1: 'Address removed',
        text2: target.is_default
          ? 'Your next most recent address is now the default.'
          : undefined,
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: "Couldn't remove that address",
        text2: apiErrorMessage(error),
      });
    } finally {
      setRowBusyId(null);
    }
  };

  /**
   * Picker mode: selecting a row makes it the default (that is what "the
   * address I'm using" means server-side) and returns to the caller. Cart /
   * checkout read the default from GET /profile/addresses, so nothing extra
   * needs to be passed back through navigation params.
   */
  const pick = async (address: UserAddress) => {
    if (!picking || rowBusyId !== null) {
      return;
    }
    if (!address.is_default) {
      setRowBusyId(address.id);
      try {
        await setDefaultAddress(address.id);
      } catch (error) {
        setRowBusyId(null);
        Toast.show({
          type: 'error',
          text1: "Couldn't select that address",
          text2: apiErrorMessage(error),
        });
        return;
      }
      setRowBusyId(null);
    }
    Toast.show({
      type: 'success',
      text1: 'Delivering to',
      text2: formatAddress(address),
    });
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.flex}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} />
        <Text style={styles.title}>
          {picking ? 'Choose an address' : 'Saved addresses'}
        </Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.brand.navy} />
        </View>
      ) : loadError ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{loadError}</Text>
          <PrimaryButton label="Try again" onPress={load} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {addresses.length === 0 ? (
            <View style={styles.empty}>
              <Icon
                name="location-outline"
                size={34}
                color={colors.text.tertiary}
              />
              <Text style={styles.emptyTitle}>No addresses yet</Text>
              <Text style={styles.emptySub}>
                Add your first one — it becomes your default automatically.
              </Text>
            </View>
          ) : (
            addresses.map(address => {
              const busy = rowBusyId === address.id;
              return (
                <View key={address.id} style={styles.card}>
                  <Pressable
                    onPress={() => pick(address)}
                    disabled={!picking || busy}
                    style={styles.cardMain}
                    accessibilityRole={picking ? 'button' : undefined}>
                    <View style={styles.cardTop}>
                      <Text style={styles.cardLabel}>
                        {address.label?.trim() || 'Address'}
                      </Text>
                      {address.is_default ? (
                        <View style={styles.defaultPill}>
                          <Text style={styles.defaultPillText}>Default</Text>
                        </View>
                      ) : null}
                      {busy ? (
                        <ActivityIndicator
                          size="small"
                          color={colors.brand.navy}
                        />
                      ) : null}
                    </View>
                    <Text style={styles.cardLine}>{formatAddress(address)}</Text>
                    {address.directions ? (
                      <Text style={styles.cardHint}>{address.directions}</Text>
                    ) : null}
                  </Pressable>

                  <View style={styles.actions}>
                    {!address.is_default ? (
                      <Pressable
                        onPress={() => makeDefault(address)}
                        disabled={busy}
                        accessibilityRole="button">
                        <Text style={[styles.action, busy && styles.actionOff]}>
                          Set as default
                        </Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={() => openEdit(address)}
                      disabled={busy}
                      accessibilityRole="button">
                      <Text style={[styles.action, busy && styles.actionOff]}>
                        Edit
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setPendingDelete(address)}
                      disabled={busy}
                      accessibilityRole="button">
                      <Text
                        style={[
                          styles.action,
                          styles.destructive,
                          busy && styles.actionOff,
                        ]}>
                        Delete
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}

          <PrimaryButton label="Add a new address" onPress={openAdd} />
        </ScrollView>
      )}

      <BottomSheet visible={formOpen} onClose={() => setFormOpen(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.sheet}>
            <Text style={styles.sheetTitle}>
              {editing ? 'Edit address' : 'New address'}
            </Text>
            {formError ? (
              <Text style={styles.errorText}>{formError}</Text>
            ) : null}

            <TextField
              label="Label"
              value={form.label}
              onChangeText={v => setForm(f => ({...f, label: v}))}
              placeholder="Home, Work…"
              autoCapitalize="words"
            />
            <TextField
              label="Street address"
              value={form.address_line}
              onChangeText={v => {
                setForm(f => ({...f, address_line: v}));
                if (lineError) setLineError(undefined);
              }}
              placeholder="Villa 12, Jumeirah 1"
              error={lineError}
            />
            <TextField
              label="Building"
              value={form.building}
              onChangeText={v => setForm(f => ({...f, building: v}))}
              placeholder="Optional"
            />
            <TextField
              label="Apartment"
              value={form.apartment}
              onChangeText={v => setForm(f => ({...f, apartment: v}))}
              placeholder="Optional"
            />
            <TextField
              label="Area"
              value={form.area}
              onChangeText={v => setForm(f => ({...f, area: v}))}
              placeholder="Jumeirah"
            />
            <TextField
              label="City"
              value={form.city}
              onChangeText={v => setForm(f => ({...f, city: v}))}
              placeholder="Dubai"
            />
            <TextField
              label="Directions for the rider"
              value={form.directions}
              onChangeText={v => setForm(f => ({...f, directions: v}))}
              placeholder="Optional"
            />

            <PrimaryButton
              label={editing ? 'Save changes' : 'Save address'}
              onPress={save}
              loading={saving}
              disabled={saving}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </BottomSheet>

      <ConfirmDialog
        visible={!!pendingDelete}
        title="Remove this address?"
        message={
          pendingDelete?.is_default
            ? 'It’s your default — your next most recent address will take over.'
            : 'You can always add it again later.'
        }
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1, backgroundColor: colors.brand.ivory},
  header: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 12,
  },
  title: {
    fontFamily: fontFamily.displayBold,
    fontSize: 26,
    color: colors.text.primary,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 16,
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    gap: 14,
  },
  empty: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 40,
  },
  emptyTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
  },
  emptySub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.brand.white,
    padding: 14,
    gap: 10,
  },
  cardMain: {gap: 4},
  cardTop: {flexDirection: 'row', alignItems: 'center', gap: 8},
  cardLabel: {
    flex: 1,
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  defaultPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.brand.pistachio,
  },
  defaultPillText: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 10,
    color: colors.text.onButton,
  },
  cardLine: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: colors.text.secondary,
  },
  cardHint: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 11,
    color: colors.text.tertiary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
    paddingTop: 10,
  },
  action: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.text.primary,
  },
  actionOff: {opacity: 0.4},
  destructive: {color: colors.status.error},
  errorText: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12,
    color: colors.status.error,
    textAlign: 'center',
  },
  sheet: {gap: 12, paddingBottom: 12},
  sheetTitle: {
    fontFamily: fontFamily.displayBold,
    fontSize: 22,
    color: colors.text.primary,
  },
});
