import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, User } from '@/src/api';
import { secureStorage } from '@/src/secure-storage';

type AuthState = 'loading' | 'authenticated' | 'unauthenticated';

type Ctx = {
  state: AuthState;
  user: User | null;
  token: string | null;
  favorites: string[];
  signInWithSessionId: (session_id: string) => Promise<void>;
  signOut: () => Promise<void>;
  toggleFavorite: (destination_id: string) => Promise<void>;
  isFavorite: (destination_id: string) => boolean;
};

const AuthCtx = createContext<Ctx | null>(null);

const LOCAL_FAV_KEY = 'kerala:favorites:v1';

async function loadLocalFavs(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_FAV_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

async function saveLocalFavs(list: string[]): Promise<void> {
  try { await AsyncStorage.setItem(LOCAL_FAV_KEY, JSON.stringify(list)); } catch {}
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);

  // Bootstrap
  useEffect(() => {
    (async () => {
      const stored = await secureStorage.get();
      if (!stored) {
        const local = await loadLocalFavs();
        setFavorites(local);
        setState('unauthenticated');
        return;
      }
      try {
        const u = await api.me(stored);
        // Merge local into server on cold-start too (once)
        const local = await loadLocalFavs();
        let favs: string[];
        if (local.length > 0) {
          const merged = await api.syncFavorites(stored, local);
          favs = merged.favorites;
          await saveLocalFavs([]); // clear local after merge
        } else {
          const f = await api.favorites(stored);
          favs = f.favorites;
        }
        setUser(u);
        setToken(stored);
        setFavorites(favs);
        setState('authenticated');
      } catch {
        await secureStorage.clear();
        const local = await loadLocalFavs();
        setFavorites(local);
        setState('unauthenticated');
      }
    })();
  }, []);

  const signInWithSessionId = useCallback(async (session_id: string) => {
    const { session_token, user: u } = await api.authSession(session_id);
    await secureStorage.set(session_token);

    // Merge local -> server
    const local = await loadLocalFavs();
    let favs: string[];
    if (local.length > 0) {
      const merged = await api.syncFavorites(session_token, local);
      favs = merged.favorites;
      await saveLocalFavs([]);
    } else {
      const f = await api.favorites(session_token);
      favs = f.favorites;
    }
    setUser(u);
    setToken(session_token);
    setFavorites(favs);
    setState('authenticated');
  }, []);

  const signOut = useCallback(async () => {
    if (token) {
      try { await api.logout(token); } catch {}
    }
    await secureStorage.clear();
    const local = await loadLocalFavs();
    setUser(null);
    setToken(null);
    setFavorites(local);
    setState('unauthenticated');
  }, [token]);

  const toggleFavorite = useCallback(
    async (destination_id: string) => {
      const has = favorites.includes(destination_id);
      const next = has ? favorites.filter((x) => x !== destination_id) : [...favorites, destination_id];
      setFavorites(next);
      if (token) {
        try {
          if (has) await api.removeFavorite(token, destination_id);
          else await api.addFavorite(token, destination_id);
        } catch {
          // revert on failure
          setFavorites(favorites);
        }
      } else {
        await saveLocalFavs(next);
      }
    },
    [favorites, token]
  );

  const isFavorite = useCallback((id: string) => favorites.includes(id), [favorites]);

  const value = useMemo(
    () => ({ state, user, token, favorites, signInWithSessionId, signOut, toggleFavorite, isFavorite }),
    [state, user, token, favorites, signInWithSessionId, signOut, toggleFavorite, isFavorite]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): Ctx {
  const c = useContext(AuthCtx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}
