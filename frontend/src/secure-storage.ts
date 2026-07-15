import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'kerala.auth.token';

export const secureStorage = {
  async get(): Promise<string | null> {
    if (Platform.OS === 'web') {
      try {
        return typeof window !== 'undefined' ? window.localStorage.getItem(KEY) : null;
      } catch { return null; }
    }
    try { return await SecureStore.getItemAsync(KEY); } catch { return null; }
  },
  async set(value: string): Promise<void> {
    if (Platform.OS === 'web') {
      try { window.localStorage.setItem(KEY, value); } catch {}
      return;
    }
    try { await SecureStore.setItemAsync(KEY, value); } catch {}
  },
  async clear(): Promise<void> {
    if (Platform.OS === 'web') {
      try { window.localStorage.removeItem(KEY); } catch {}
      return;
    }
    try { await SecureStore.deleteItemAsync(KEY); } catch {}
  },
};
