import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { colors, fonts, fontSize, radius, spacing } from '@/src/theme';
import { api, Category, Destination } from '@/src/api';

const ALL_CATEGORY: Category = { id: 'all', name: 'All', image: '', count: 0 };

export default function ExploreScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [featured, setFeatured] = useState<Destination[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async (cat: string = selectedCat) => {
    setError(null);
    try {
      const [cats, feat, dests] = await Promise.all([
        api.categories(),
        api.featured(),
        api.destinations({ category: cat === 'all' ? undefined : cat }),
      ]);
      setCategories(cats);
      setFeatured(feat);
      setDestinations(dests);
    } catch (e: any) {
      setError('Unable to load destinations');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCat]);

  useEffect(() => {
    loadAll('all');
  }, []);

  const onCategoryPress = async (id: string) => {
    setSelectedCat(id);
    setLoading(true);
    try {
      const dests = await api.destinations({ category: id === 'all' ? undefined : id });
      setDestinations(dests);
    } catch {
      setError('Unable to load destinations');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadAll(selectedCat);
  };

  const hero = featured[0];

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="explore-screen">
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <Text style={styles.overline}>KERALA · GOD&apos;S OWN COUNTRY</Text>
            <Pressable
              onPress={() => router.push('/(tabs)/search')}
              hitSlop={12}
              testID="header-search-icon"
            >
              <Feather name="search" size={22} color={colors.onSurface} />
            </Pressable>
          </View>
          <Text style={styles.title}>Explore{'\n'}Kerala.</Text>
          <Text style={styles.subtitle}>
            Curated journeys through backwaters, hill stations, temples and shores.
          </Text>
          <Text style={styles.byline} testID="explore-byline">
            Curated &amp; built by Pradeep Kumar
          </Text>
        </View>

        {/* Categories chips */}
        <View style={styles.chipRowWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRowContent}
            testID="category-chip-row"
          >
            {[ALL_CATEGORY, ...categories].map((c) => {
              const active = selectedCat === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => onCategoryPress(c.id)}
                  style={[styles.chip, active && styles.chipActive]}
                  testID={`category-chip-${c.id}`}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.brand} />
            <Text style={styles.loadingText}>Curating journeys…</Text>
          </View>
        )}

        {error && !loading && (
          <View style={styles.loadingBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => loadAll(selectedCat)} testID="retry-btn">
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        )}

        {!loading && !error && (
          <>
            {/* Featured Hero (shown when All) */}
            {selectedCat === 'all' && hero && (
              <Pressable
                onPress={() => router.push(`/destination/${hero.id}`)}
                style={styles.heroCard}
                testID={`hero-card-${hero.id}`}
              >
                <Image source={{ uri: hero.hero_image }} style={styles.heroImage} contentFit="cover" transition={300} />
                <LinearGradient
                  colors={["transparent", "rgba(28,28,26,0.2)", "rgba(28,28,26,0.85)"]}
                  style={styles.heroScrim}
                />
                <View style={styles.heroTextBox}>
                  <Text style={styles.heroBadge}>FEATURED · {hero.category.replace('-', ' ').toUpperCase()}</Text>
                  <Text style={styles.heroTitle}>{hero.name}</Text>
                  <Text style={styles.heroTagline}>{hero.tagline}</Text>
                  <View style={styles.heroMetaRow}>
                    <Feather name="star" size={12} color={colors.onSurfaceInverse} />
                    <Text style={styles.heroMeta}>{hero.rating.toFixed(1)}</Text>
                    <View style={styles.heroDot} />
                    <Text style={styles.heroMeta}>{hero.duration}</Text>
                  </View>
                </View>
              </Pressable>
            )}

            {/* Section heading */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionKicker}>
                {selectedCat === 'all' ? 'MORE TO DISCOVER' : 'DESTINATIONS'}
              </Text>
              <Text style={styles.sectionTitle}>
                {selectedCat === 'all'
                  ? 'Handpicked Places'
                  : (categories.find((c) => c.id === selectedCat)?.name ?? '')}
              </Text>
            </View>

            {/* List of destinations */}
            <View style={styles.list}>
              {destinations
                .filter((d) => selectedCat !== 'all' || !hero || d.id !== hero.id)
                .map((d) => (
                  <DestinationRow key={d.id} d={d} onPress={() => router.push(`/destination/${d.id}`)} />
                ))}
              {destinations.length === 0 && !loading && (
                <Text style={styles.emptyText}>No destinations in this category yet.</Text>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DestinationRow({ d, onPress }: { d: Destination; onPress: () => void }) {
  return (
    <Pressable style={styles.row} onPress={onPress} testID={`destination-row-${d.id}`}>
      <Image source={{ uri: d.hero_image }} style={styles.rowImage} contentFit="cover" transition={200} />
      <View style={styles.rowText}>
        <Text style={styles.rowRegion}>{d.region.toUpperCase()}</Text>
        <Text style={styles.rowName}>{d.name}</Text>
        <Text style={styles.rowTagline} numberOfLines={2}>{d.tagline}</Text>
        <View style={styles.rowMeta}>
          <Feather name="star" size={11} color={colors.brandSecondary} />
          <Text style={styles.rowMetaText}>{d.rating.toFixed(1)}</Text>
          <View style={styles.rowDot} />
          <Feather name="clock" size={11} color={colors.muted} />
          <Text style={styles.rowMetaText}>{d.duration}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  container: { flex: 1 },
  content: { paddingBottom: spacing.xxxl },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  overline: {
    fontFamily: fonts.text,
    fontSize: fontSize.xs,
    letterSpacing: 2,
    color: colors.brandSecondary,
    fontWeight: '600',
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 44,
    lineHeight: 48,
    color: colors.onSurface,
    fontWeight: '400',
  },
  subtitle: {
    fontFamily: fonts.text,
    fontSize: fontSize.base,
    color: colors.onSurfaceSecondary,
    marginTop: spacing.md,
    lineHeight: 22,
    maxWidth: '90%',
  },
  byline: {
    fontFamily: fonts.display,
    fontStyle: 'italic',
    fontSize: fontSize.sm,
    color: colors.brandSecondary,
    marginTop: spacing.md,
  },
  chipRowWrapper: {
    height: 56,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  chipRowContent: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    alignItems: 'center',
  },
  chip: {
    height: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  chipActive: {
    borderColor: colors.brand,
    backgroundColor: colors.brand,
  },
  chipText: {
    fontFamily: fonts.text,
    fontSize: fontSize.sm,
    color: colors.onSurfaceSecondary,
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  chipTextActive: { color: colors.onBrandPrimary },
  loadingBox: {
    paddingVertical: spacing.xxxl,
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: { fontFamily: fonts.text, color: colors.muted, fontSize: fontSize.sm },
  errorText: { fontFamily: fonts.text, color: colors.error, fontSize: fontSize.base },
  retryText: {
    fontFamily: fonts.text,
    color: colors.brand,
    fontSize: fontSize.base,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },

  // Hero
  heroCard: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.xl,
    height: 480,
    overflow: 'hidden',
    backgroundColor: colors.surfaceSecondary,
  },
  heroImage: { ...StyleSheet.absoluteFillObject },
  heroScrim: { ...StyleSheet.absoluteFillObject },
  heroTextBox: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    bottom: spacing.xl,
  },
  heroBadge: {
    color: colors.onSurfaceInverse,
    fontFamily: fonts.text,
    fontSize: fontSize.xs,
    letterSpacing: 2,
    fontWeight: '600',
    marginBottom: spacing.sm,
    opacity: 0.9,
  },
  heroTitle: {
    fontFamily: fonts.display,
    fontSize: 44,
    lineHeight: 46,
    color: colors.onSurfaceInverse,
    fontWeight: '400',
  },
  heroTagline: {
    fontFamily: fonts.display,
    fontStyle: 'italic',
    fontSize: fontSize.lg,
    color: colors.onSurfaceInverse,
    marginTop: spacing.sm,
    opacity: 0.9,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  heroMeta: {
    color: colors.onSurfaceInverse,
    fontFamily: fonts.text,
    fontSize: fontSize.sm,
    marginRight: spacing.sm,
  },
  heroDot: {
    width: 3,
    height: 3,
    backgroundColor: colors.onSurfaceInverse,
    borderRadius: 3,
    marginRight: spacing.sm,
    opacity: 0.7,
  },

  // Section
  sectionHeader: {
    paddingHorizontal: spacing.xl,
    marginTop: spacing.xxxl,
    marginBottom: spacing.lg,
  },
  sectionKicker: {
    fontFamily: fonts.text,
    fontSize: fontSize.xs,
    letterSpacing: 2,
    color: colors.brandSecondary,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    color: colors.onSurface,
  },

  // List rows
  list: { paddingHorizontal: spacing.xl, gap: spacing.xl },
  row: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingBottom: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowImage: {
    width: 110,
    height: 140,
    backgroundColor: colors.surfaceSecondary,
  },
  rowText: { flex: 1, justifyContent: 'center' },
  rowRegion: {
    fontFamily: fonts.text,
    fontSize: fontSize.xs,
    letterSpacing: 1.5,
    color: colors.muted,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  rowName: {
    fontFamily: fonts.display,
    fontSize: fontSize['2xl'],
    color: colors.onSurface,
    marginBottom: spacing.xs,
  },
  rowTagline: {
    fontFamily: fonts.display,
    fontStyle: 'italic',
    fontSize: fontSize.base,
    color: colors.onSurfaceSecondary,
    marginBottom: spacing.md,
  },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rowMetaText: {
    fontFamily: fonts.text,
    fontSize: fontSize.sm,
    color: colors.onSurfaceSecondary,
    marginRight: spacing.sm,
  },
  rowDot: {
    width: 3,
    height: 3,
    backgroundColor: colors.muted,
    borderRadius: 3,
    marginHorizontal: spacing.xs,
  },
  emptyText: {
    fontFamily: fonts.text,
    fontSize: fontSize.base,
    color: colors.muted,
    textAlign: 'center',
    paddingVertical: spacing.xxl,
  },
});
