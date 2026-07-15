import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Short-lived flag proving the user just tapped "Continue with Google" in
// this app. Guards against session-fixation via an unsolicited deep link
// or crafted URL that would otherwise silently sign the user into an
// attacker-chosen account.

const KEY = 'kerala:auth:pending';
const TTL_MS = 5 * 60 * 1000; // 5 minutes

async function _get(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try { return typeof window !== 'undefined' ? window.sessionStorage.getItem(KEY) : null; }
    catch { return null; }
  }
  try { return await AsyncStorage.getItem(KEY); } catch { return null; }
}

async function _set(value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try { window.sessionStorage.setItem(KEY, value); } catch {}
    return;
  }
  try { await AsyncStorage.setItem(KEY, value); } catch {}
}

async function _clear(): Promise<void> {
  if (Platform.OS === 'web') {
    try { window.sessionStorage.removeItem(KEY); } catch {}
    return;
  }
  try { await AsyncStorage.removeItem(KEY); } catch {}
}

export const authPending = {
  async mark(): Promise<void> {
    await _set(String(Date.now()));
  },
  async consume(): Promise<boolean> {
    const raw = await _get();
    await _clear();
    if (!raw) return false;
    const ts = parseInt(raw, 10);
    if (Number.isNaN(ts)) return false;
    return Date.now() - ts < TTL_MS;
  },
};
