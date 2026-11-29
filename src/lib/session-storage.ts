import * as SecureStore from 'expo-secure-store';

import { createChunkedStore } from './chunked-store';

/**
 * Android / iOS natif : la session est chiffrée par le système
 * (Android Keystore, iOS Keychain).
 */
export const sessionStorage = createChunkedStore({
  getItem: (k) => SecureStore.getItemAsync(k),
  setItem: (k, v) => SecureStore.setItemAsync(k, v, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK }),
  removeItem: (k) => SecureStore.deleteItemAsync(k),
});
