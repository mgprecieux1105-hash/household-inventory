import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { persistStorage } from '@/lib/persist-storage';

import { DEFAULT_PREFS, type ReminderPrefs } from './plan';

const STORAGE_KEY = 'household-inventory:reminders';
const prefsKey = ['device', 'reminder-prefs'] as const;

export async function readPrefs(): Promise<ReminderPrefs> {
  try {
    const raw = await persistStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<ReminderPrefs>) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

/** Réglages des rappels de cet appareil (stockés localement). */
export function useReminderPrefs() {
  return useQuery({ queryKey: prefsKey, queryFn: readPrefs, staleTime: Infinity, networkMode: 'always' });
}

export function useSaveReminderPrefs() {
  const qc = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: async (prefs: ReminderPrefs) => {
      await persistStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      return prefs;
    },
    onSuccess: (prefs) => qc.setQueryData(prefsKey, prefs),
  });
}

export async function clearPrefs() {
  await persistStorage.removeItem(STORAGE_KEY);
}
