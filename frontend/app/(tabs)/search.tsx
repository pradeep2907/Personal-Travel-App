import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { colors, fonts, fontSize, radius, spacing } from '@/src/theme';
import { api, Destination } from '@/src/api';

const TRENDING = ['Munnar', 'Alleppey', 'Kochi', 'Wayanad', 'Varkala', 'Thekkady'];

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setTouched(false);
      return;
    }
    setTouched(true);
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await api.destinations({ q });
        setResults(r);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="search-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Search</Text>
        <View style={styles.searchBox}>
          <Feather name="search" size={18} color={colors.muted} />
          <TextInput
            testID="search-input"
            style={styles.input}
            placeholder="Where to? Try 'Munnar' or 'Beach'"
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={Keyboard.dismiss}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} testID="clear-search">
              <Feather name="x" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!touched && (
          <View>
            <Text style={styles.kicker}>TRENDING</Text>
            <View style={styles.chipRow}>
              {TRENDING.map((t) => (
                <Pressable key={t} style={styles.chip} onPress={() => setQuery(t)} testID={`trending-${t.toLowerCase()}`}>
                  <Text style={styles.chipText}>{t}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {touched && loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={colors.brand} />
          </View>
        )}

        {touched && !loading && results.length === 0 && (
          <Text style={styles.emptyText}>No destinations match &quot;{query}&quot;</Text>
        )}

        {touched && !loading && results.length > 0 && (
          <View style={styles.results}>
            {results.map((d) => (
              <Pressable
                key={d.id}
                style={styles.resultRow}
                onPress={() => router.push(`/destination/${d.id}`)}
                testID={`search-result-${d.id}`}
              >
                <Image source={{ uri: d.hero_image }} style={styles.resultImg} contentFit="cover" />
                <View style={styles.resultText}>
                  <Text style={styles.resultName}>{d.name}</Text>
                  <Text style={styles.resultTagline} numberOfLines={1}>{d.tagline}</Text>
                  <Text style={styles.resultRegion}>{d.region}</Text>
                </View>
                <Feather name="chevron-right" size={20} color={colors.muted} />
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
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 36,
    color: colors.onSurface,
    marginBottom: spacing.lg,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    height: 52,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
  },
  input: {
    flex: 1,
    fontFamily: fonts.text,
    fontSize: fontSize.base,
    color: colors.onSurface,
    padding: 0,
  },
  body: { flex: 1 },
  bodyContent: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  kicker: {
    fontFamily: fonts.text,
    fontSize: fontSize.xs,
    letterSpacing: 2,
    color: colors.brandSecondary,
    fontWeight: '600',
    marginBottom: spacing.lg,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    height: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  chipText: { fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.onSurface, fontWeight: '500' },
  loadingBox: { paddingVertical: spacing.xxxl, alignItems: 'center' },
  emptyText: {
    fontFamily: fonts.text,
    fontSize: fontSize.base,
    color: colors.muted,
    textAlign: 'center',
    paddingVertical: spacing.xxl,
  },
  results: { gap: spacing.lg },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  resultImg: { width: 70, height: 90, backgroundColor: colors.surfaceSecondary },
  resultText: { flex: 1 },
  resultName: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.onSurface },
  resultTagline: {
    fontFamily: fonts.display,
    fontStyle: 'italic',
    fontSize: fontSize.sm,
    color: colors.onSurfaceSecondary,
    marginTop: spacing.xs,
  },
  resultRegion: { fontFamily: fonts.text, fontSize: fontSize.xs, color: colors.muted, marginTop: spacing.xs, letterSpacing: 0.5 },
});
