import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Code d'invitation mis de côté quand le lien est ouvert sans être connecté :
 * il est repris automatiquement après connexion ou création du compte.
 */
const KEY = 'household-inventory.pending-invite';

export const pendingInvite = {
  save: (code: string) => AsyncStorage.setItem(KEY, code),
  read: () => AsyncStorage.getItem(KEY),
  clear: () => AsyncStorage.removeItem(KEY),
};
