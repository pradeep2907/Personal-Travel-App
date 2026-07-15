import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';

import { colors, fonts, fontSize, spacing } from '@/src/theme';
import { api, Destination } from '@/src/api';
import { useAuth } from '@/src/auth-context';

export default function FavoritesScreen() {
  const router = useRouter();
  const { favorites, toggleFavorite, state } = useAuth();
  const [all, setAll] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.destinations();
      setAll(d);
    } catch {
      setAll([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => { load(); }, [load]);

  const saved = all.filter((d) => favorites.includes(d.id));
  const loaded = state !== 'loading';

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="favorites-screen">
      <View style={styles.header}>
        <Text style={styles.kicker}>YOUR JOURNEY</Text>
        <Text style={styles.title}>Saved{'\n'}Destinations</Text>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
      >
        {(!loaded || loading) && (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.brand} />
          </View>
        )}

        {loaded && !loading && saved.length === 0 && (
          <View style={styles.empty} testID="favorites-empty-state">
            <Image
              source={{ uri: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944' }}
              style={styles.emptyImage}
              contentFit="cover"
            />
            <Text style={styles.emptyTitle}>No saved journeys yet.</Text>
            <Text style={styles.emptyText}>
              Tap the bookmark icon on any destination to save it here for later.
            </Text>
            <Pressable style={styles.emptyBtn} onPress={() => router.push('/(tabs)')} testID="start-exploring-btn">
              <Text style={styles.emptyBtnText}>Start Exploring</Text>
            </Pressable>
          </View>
        )}

        {loaded && !loading && saved.length > 0 && (
          <View style={styles.list}>
            {saved.map((d) => (
              <Pressable
                key={d.id}
                style={styles.card}
                onPress={() => router.push(`/destination/${d.id}`)}
                testID={`saved-card-${d.id}`}
              >
                <Image source={{ uri: d.hero_image }} style={styles.cardImg} contentFit="cover" />
                <LinearGradient
                  colors={["transparent", "rgba(28,28,26,0.2)", "rgba(28,28,26,0.85)"]}
                  style={StyleSheet.absoluteFill}
                />
                <Pressable
                  hitSlop={10}
                  onPress={(e) => { e.stopPropagation(); toggleFavorite(d.id); }}
                  style={styles.cardBookmark}
                  testID={`unsave-${d.id}`}
                >
                  <Feather name="bookmark" size={18} color={colors.onSurfaceInverse} />
                </Pressable>
                <View style={styles.cardText}>
                  <Text style={styles.cardRegion}>{d.region.toUpperCase()}</Text>
                  <Text style={styles.cardName}>{d.name}</Text>
                  <Text style={styles.cardTagline}>{d.tagline}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  kicker: {
    fontFamily: fonts.text,
    fontSize: fontSize.xs,
    letterSpacing: 2,
    color: colors.brandSecondary,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 44,
    color: colors.onSurface,
  },
  body: { flex: 1 },
  bodyContent: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  loadingBox: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  empty: { alignItems: 'center', paddingVertical: spacing.xxl },
  emptyImage: { width: 220, height: 220, backgroundColor: colors.surfaceSecondary, marginBottom: spacing.xl },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: fontSize.xl,
    color: colors.onSurface,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  emptyText: {
    fontFamily: fonts.text,
    fontSize: fontSize.base,
    color: colors.onSurfaceSecondary,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 280,
    marginBottom: spacing.xl,
  },
  emptyBtn: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.brand,
  },
  emptyBtnText: {
    fontFamily: fonts.text,
    fontSize: fontSize.base,
    color: colors.onBrandPrimary,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  list: { gap: spacing.xl },
  card: {
    height: 260,
    overflow: 'hidden',
    backgroundColor: colors.surfaceSecondary,
  },
  cardImg: { ...StyleSheet.absoluteFillObject },
  cardBookmark: {
    position: 'absolute',
    top: spacing.lg,
    right: spacing.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(28,28,26,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardText: { position: 'absolute', left: spacing.xl, right: spacing.xl, bottom: spacing.xl },
  cardRegion: {
    fontFamily: fonts.text,
    fontSize: fontSize.xs,
    letterSpacing: 2,
    color: colors.onSurfaceInverse,
    fontWeight: '600',
    opacity: 0.85,
    marginBottom: spacing.sm,
  },
  cardName: { fontFamily: fonts.display, fontSize: 32, color: colors.onSurfaceInverse },
  cardTagline: {
    fontFamily: fonts.display,
    fontStyle: 'italic',
    fontSize: fontSize.base,
    color: colors.onSurfaceInverse,
    opacity: 0.9,
    marginTop: spacing.xs,
  },
});
