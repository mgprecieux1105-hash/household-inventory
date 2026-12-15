import AsyncStorage from '@react-native-async-storage/async-storage';

/** Stockage du cache hors ligne (Android) : AsyncStorage. */
export const persistStorage = {
  getItem: (key: string) => AsyncStorage.getItem(key),
  setItem: (key: string, value: string) => AsyncStorage.setItem(key, value),
  removeItem: (key: string) => AsyncStorage.removeItem(key),
};
