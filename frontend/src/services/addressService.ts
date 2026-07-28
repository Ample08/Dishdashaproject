import {api, unwrap} from './api';

/**
 * Saved delivery addresses — /api/app/profile/addresses.
 *
 * Server-side rules the UI mirrors:
 *  - the first address a user saves automatically becomes the default;
 *  - exactly one address is the default at any time (setting a new one clears
 *    the old one — no need to unset it client-side);
 *  - deleting the default promotes the next most recent address;
 *  - the list comes back with the default first.
 */
export type UserAddress = {
  id: number;
  label: string | null;
  address_line: string;
  building: string | null;
  apartment: string | null;
  area: string | null;
  city: string | null;
  country: string | null;
  /** Decimal columns — the backend serialises these as strings. */
  latitude: string | null;
  longitude: string | null;
  directions: string | null;
  is_default: boolean;
};

/** Fields accepted on create / update. Only `address_line` is required. */
export type AddressPayload = {
  label?: string;
  address_line: string;
  building?: string;
  apartment?: string;
  area?: string;
  city?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  directions?: string;
  is_default?: boolean;
};

/** GET — default address first. */
export async function listAddresses(): Promise<UserAddress[]> {
  const res = await api.get('/api/app/profile/addresses');
  return unwrap(res) ?? [];
}

export async function getAddress(id: number): Promise<UserAddress> {
  const res = await api.get(`/api/app/profile/addresses/${id}`);
  return unwrap(res);
}

/** POST — the first address saved becomes the default automatically. */
export async function createAddress(
  payload: AddressPayload,
): Promise<UserAddress> {
  const res = await api.post('/api/app/profile/addresses', payload);
  return unwrap(res);
}

export async function updateAddress(
  id: number,
  payload: Partial<AddressPayload>,
): Promise<UserAddress> {
  const res = await api.put(`/api/app/profile/addresses/${id}`, payload);
  return unwrap(res);
}

/** DELETE — deleting the default promotes the next most recent address. */
export async function deleteAddress(id: number): Promise<void> {
  await api.delete(`/api/app/profile/addresses/${id}`);
}

/** PATCH — makes this the one default; the previous default is cleared. */
export async function setDefaultAddress(id: number): Promise<UserAddress> {
  const res = await api.patch(`/api/app/profile/addresses/${id}/default`);
  return unwrap(res);
}

/** One-line summary for list rows / order summaries. */
export function formatAddress(a: UserAddress): string {
  return [a.apartment, a.building, a.address_line, a.area, a.city]
    .map(p => p?.trim())
    .filter(Boolean)
    .join(', ');
}
