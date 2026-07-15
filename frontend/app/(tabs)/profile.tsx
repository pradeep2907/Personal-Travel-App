import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Platform, Pressable,
  ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import * as ExpoLinking from 'expo-linking';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts, fontSize, spacing } from '@/src/theme';
import { useAuth } from '@/src/auth-context';
import { authPending } from '@/src/auth-pending';

function parseSessionIdFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  // Look for #session_id=... or ?session_id=...
  const match = url.match(/[#?&]session_id=([^&#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function ProfileScreen() {
  const { state, user, favorites, signInWithSessionId, signOut } = useAuth();
  const [signing, setSigning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Handle web-mode redirect: on mount, look at URL for session_id
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (typeof window === 'undefined') return;
    const id = parseSessionIdFromUrl(window.location.hash) || parseSessionIdFromUrl(window.location.search);
    if (id) {
      // Clean URL first
      try { window.history.replaceState(null, '', window.location.pathname); } catch {}
      // Only accept the session_id if we recently initiated auth from this app.
      // Guards against session-fixation via an unsolicited link.
      (async () => {
        const ok = await authPending.consume();
        if (!ok) {
          setMessage('Sign-in link was not initiated from this app. Please tap "Continue with Google" again.');
          return;
        }
        setSigning(true);
        try { await signInWithSessionId(id); }
        catch (e: any) { setMessage(`Sign-in failed: ${e?.message ?? 'unknown'}`); }
        finally { setSigning(false); }
      })();
    }
  }, [signInWithSessionId]);

  // Handle mobile cold-start deep link
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: any;
    (async () => {
      const initial = await ExpoLinking.getInitialURL();
      const id = parseSessionIdFromUrl(initial);
      if (id) {
        const ok = await authPending.consume();
        if (!ok) {
          setMessage('Sign-in link was not initiated from this app. Please tap "Continue with Google" again.');
          return;
        }
        setSigning(true);
        try { await signInWithSessionId(id); }
        catch (e: any) { setMessage(`Sign-in failed: ${e?.message ?? 'unknown'}`); }
        finally { setSigning(false); }
      }
      sub = ExpoLinking.addEventListener('url', async ({ url }) => {
        const sid = parseSessionIdFromUrl(url);
        if (sid) {
          const ok = await authPending.consume();
          if (!ok) {
            setMessage('Sign-in link was not initiated from this app.');
            return;
          }
          setSigning(true);
          try { await signInWithSessionId(sid); }
          catch (e: any) { setMessage(`Sign-in failed: ${e?.message ?? 'unknown'}`); }
          finally { setSigning(false); }
        }
      });
    })();
    return () => { if (sub?.remove) sub.remove(); };
  }, [signInWithSessionId]);

  const handleSignIn = async () => {
    setMessage(null);
    setSigning(true);
    try {
      const redirectUrl =
        Platform.OS === 'web'
          ? (typeof window !== 'undefined' ? window.location.origin + '/' : '')
          : ExpoLinking.createURL('');
      const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;

      // Mark that WE initiated this auth attempt — only session_id returns
      // matched to this flag are accepted (guards against session fixation).
      await authPending.mark();

      if (Platform.OS === 'web') {
        // Full-page redirect on web
        if (typeof window !== 'undefined') window.location.href = authUrl;
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
      if (result.type === 'success' && result.url) {
        const id = parseSessionIdFromUrl(result.url);
        if (id) {
          // openAuthSessionAsync result is a trusted first-party return; consume the flag.
          await authPending.consume();
          await signInWithSessionId(id);
        } else {
          setMessage('No session id returned. Please try again.');
        }
      } else if (result.type === 'cancel' || result.type === 'dismiss') {
        await authPending.consume(); // clear the pending flag
      }
    } catch (e: any) {
      setMessage(`Sign-in failed: ${e?.message ?? 'unknown'}`);
    } finally {
      setSigning(false);
    }
  };

  const handleSignOut = () => {
    if (Platform.OS === 'web') {
      signOut();
      return;
    }
    Alert.alert('Sign out', 'Sign out of your Kerala Journeys account?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="profile-screen">
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>ACCOUNT</Text>
        <Text style={styles.title}>Profile</Text>

        {state === 'loading' && (
          <View style={styles.centerBox}><ActivityIndicator color={colors.brand} /></View>
        )}

        {state === 'unauthenticated' && (
          <View style={styles.signInCard} testID="signin-card">
            <View style={styles.avatarPlaceholder}>
              <Feather name="user" size={36} color={colors.brand} />
            </View>
            <Text style={styles.signInTitle}>Sign in to sync your journey</Text>
            <Text style={styles.signInSubtitle}>
              Save destinations across devices, build itineraries with our AI planner, and keep
              your travel wishlist forever.
            </Text>
            <Pressable
              style={[styles.googleBtn, signing && { opacity: 0.7 }]}
              onPress={handleSignIn}
              disabled={signing}
              testID="google-signin-btn"
            >
              {signing ? (
                <ActivityIndicator color={colors.onBrandPrimary} />
              ) : (
                <>
                  <Feather name="log-in" size={16} color={colors.onBrandPrimary} />
                  <Text style={styles.googleBtnText}>Continue with Google</Text>
                </>
              )}
            </Pressable>
            {message && <Text style={styles.errorText}>{message}</Text>}
            <Text style={styles.privacyText}>
              By signing in you agree to have your saved destinations synced securely to your account.
            </Text>
          </View>
        )}

        {state === 'authenticated' && user && (
          <View style={styles.userCard} testID="user-card">
            <View style={styles.userRow}>
              {user.picture ? (
                <Image source={{ uri: user.picture }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarInitial}>
                  <Text style={styles.avatarInitialText}>
                    {(user.name || user.email)[0].toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.userName}>{user.name}</Text>
                <Text style={styles.userEmail}>{user.email}</Text>
              </View>
            </View>

            <View style={styles.statsRow}>
              <StatCell value={String(favorites.length)} label="Saved" />
              <View style={styles.statDivider} />
              <StatCell value="12" label="Places" />
              <View style={styles.statDivider} />
              <StatCell value="6" label="Categories" />
            </View>

            <Pressable
              style={styles.signOutBtn}
              onPress={handleSignOut}
              testID="signout-btn"
            >
              <Feather name="log-out" size={16} color={colors.error} />
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          </View>
        )}

        {/* About */}
        <View style={styles.aboutBox}>
          <Text style={styles.aboutKicker}>ABOUT</Text>
          <Text style={styles.aboutText}>
            Kerala Best Places is a curated travel guide with 12 handpicked destinations across
            God&apos;s Own Country — from Munnar&apos;s tea gardens to Bekal&apos;s coastal fort. Craft
            AI itineraries, save your favorites, and explore the map.
          </Text>

          <View style={styles.creditsBox} testID="credits-block">
            <Text style={styles.creditsLabel}>DESIGNED &amp; BUILT BY</Text>
            <Text style={styles.creditsName}>Pradeep Kumar</Text>
            <Text style={styles.creditsSub}>© {new Date().getFullYear()} · All rights reserved</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCell({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statCell}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  kicker: {
    fontFamily: fonts.text, fontSize: fontSize.xs, letterSpacing: 2,
    color: colors.brandSecondary, fontWeight: '600', marginBottom: spacing.sm,
  },
  title: { fontFamily: fonts.display, fontSize: 36, color: colors.onSurface, marginBottom: spacing.xl },
  centerBox: { paddingVertical: spacing.xxxl, alignItems: 'center' },

  signInCard: {
    padding: spacing.xl,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarPlaceholder: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: colors.brandTertiary,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: spacing.sm,
  },
  signInTitle: {
    fontFamily: fonts.display, fontSize: fontSize.xl,
    color: colors.onSurface, textAlign: 'center',
  },
  signInSubtitle: {
    fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.onSurfaceSecondary,
    textAlign: 'center', lineHeight: 20, maxWidth: 300, marginBottom: spacing.md,
  },
  googleBtn: {
    height: 52, alignSelf: 'stretch',
    backgroundColor: colors.brand,
    justifyContent: 'center', alignItems: 'center',
    flexDirection: 'row', gap: spacing.sm,
  },
  googleBtnText: {
    fontFamily: fonts.text, fontSize: fontSize.base, fontWeight: '600',
    color: colors.onBrandPrimary, letterSpacing: 0.5,
  },
  errorText: { fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.error, textAlign: 'center' },
  privacyText: {
    fontFamily: fonts.text, fontSize: fontSize.xs, color: colors.muted,
    textAlign: 'center', lineHeight: 16, marginTop: spacing.sm,
  },

  userCard: {
    backgroundColor: colors.surfaceSecondary,
    padding: spacing.xl, gap: spacing.xl,
  },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brandTertiary },
  avatarInitial: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brand,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarInitialText: { fontFamily: fonts.display, fontSize: fontSize['2xl'], color: colors.onBrandPrimary },
  userName: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.onSurface },
  userEmail: { fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },

  statsRow: {
    flexDirection: 'row',
    paddingVertical: spacing.lg,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border,
  },
  statCell: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.onSurface },
  statLabel: { fontFamily: fonts.text, fontSize: fontSize.xs, color: colors.muted, letterSpacing: 1, marginTop: 4 },
  statDivider: { width: 1, backgroundColor: colors.border },

  signOutBtn: {
    height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: spacing.sm, borderWidth: 1, borderColor: colors.border,
  },
  signOutText: { fontFamily: fonts.text, fontSize: fontSize.base, color: colors.error, fontWeight: '600' },

  aboutBox: { marginTop: spacing.xxl },
  aboutKicker: {
    fontFamily: fonts.text, fontSize: fontSize.xs, letterSpacing: 2,
    color: colors.brandSecondary, fontWeight: '600', marginBottom: spacing.md,
  },
  aboutText: {
    fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.onSurfaceSecondary,
    lineHeight: 20,
  },
  creditsBox: {
    marginTop: spacing.xxl,
    paddingTop: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
  creditsLabel: {
    fontFamily: fonts.text, fontSize: fontSize.xs, letterSpacing: 2,
    color: colors.brandSecondary, fontWeight: '600', marginBottom: spacing.sm,
  },
  creditsName: {
    fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.onSurface,
  },
  creditsSub: {
    fontFamily: fonts.text, fontSize: fontSize.xs, color: colors.muted, marginTop: spacing.xs,
  },
});
