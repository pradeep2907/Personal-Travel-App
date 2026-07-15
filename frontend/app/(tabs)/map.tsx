import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Linking, Platform, Pressable,
  ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { colors, fonts, fontSize, radius, spacing } from '@/src/theme';
import { api, Destination } from '@/src/api';
import DestinationMap from '@/src/components/destination-map';

// Google Maps Directions URL supports up to 9 waypoints in a single request.
const MAX_STOPS = 9;

function buildGoogleMapsRouteUrl(stops: Destination[]): string {
  if (stops.length === 0) return '';
  if (stops.length === 1) {
    // Directions from current location to a single destination
    const d = stops[0];
    return `https://www.google.com/maps/dir/?api=1&destination=${d.latitude},${d.longitude}&travelmode=driving`;
  }
  const origin = stops[0];
  const destination = stops[stops.length - 1];
  const waypoints = stops.slice(1, -1).map((s) => `${s.latitude},${s.longitude}`).join('|');
  const params = new URLSearchParams({
    api: '1',
    origin: `${origin.latitude},${origin.longitude}`,
    destination: `${destination.latitude},${destination.longitude}`,
    travelmode: 'driving',
  });
  if (waypoints) params.set('waypoints', waypoints);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [dests, setDests] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.destinations();
      setDests(d);
    } catch { setDests([]); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const byId = useMemo(() => Object.fromEntries(dests.map((d) => [d.id, d])), [dests]);
  const orderedStops = selected.map((id) => byId[id]).filter(Boolean) as Destination[];

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_STOPS) return prev; // cap
      return [...prev, id];
    });
  };

  const clearRoute = () => setSelected([]);

  const openInGoogleMaps = () => {
    if (orderedStops.length === 0) return;
    const url = buildGoogleMapsRouteUrl(orderedStops);
    Linking.openURL(url).catch(() => {});
  };

  const points = dests.map((d) => ({
    id: d.id,
    latitude: d.latitude,
    longitude: d.longitude,
    name: d.name,
    onPress: () => toggleSelect(d.id),
  }));

  // Sticky bottom bar height depends on visibility of the action row
  const showActionBar = orderedStops.length > 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="map-screen">
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.kicker}>ROUTE PLANNER</Text>
        <Text style={styles.title}>Build your Kerala route.</Text>
        <Text style={styles.subtitle}>
          Tap destinations to add them to your route, then open turn-by-turn directions in Google Maps.
        </Text>
      </View>

      {/* Selected order pills */}
      {orderedStops.length > 0 && (
        <View style={styles.selectedRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.selectedRowContent}
            testID="selected-route-row"
          >
            {orderedStops.map((s, i) => (
              <View key={s.id} style={styles.selectedPill}>
                <View style={styles.pillNum}>
                  <Text style={styles.pillNumText}>{i + 1}</Text>
                </View>
                <Text style={styles.pillText} numberOfLines={1}>{s.name}</Text>
                <Pressable
                  onPress={() => toggleSelect(s.id)}
                  hitSlop={8}
                  testID={`remove-stop-${s.id}`}
                >
                  <Feather name="x" size={14} color={colors.onBrandPrimary} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
          <Pressable onPress={clearRoute} style={styles.clearBtn} testID="clear-route-btn">
            <Text style={styles.clearBtnText}>Clear</Text>
          </Pressable>
        </View>
      )}

      {/* Map preview */}
      <View style={styles.mapBox}>
        {loading ? (
          <View style={styles.centerBox}><ActivityIndicator color={colors.brand} /></View>
        ) : (
          <DestinationMap points={points} selectedIds={selected} />
        )}
      </View>

      {/* Destination list — tap to add */}
      <ScrollView
        style={styles.listBox}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: (showActionBar ? 96 : 24) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.listKicker}>ALL DESTINATIONS · {dests.length}</Text>
        {dests.map((d) => {
          const idx = selected.indexOf(d.id);
          const active = idx >= 0;
          return (
            <View key={d.id} style={styles.destRow}>
              <Pressable
                onPress={() => router.push(`/destination/${d.id}`)}
                style={styles.destInfo}
                testID={`dest-info-${d.id}`}
              >
                <Image source={{ uri: d.hero_image }} style={styles.destImg} contentFit="cover" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.destName}>{d.name}</Text>
                  <Text style={styles.destRegion} numberOfLines={1}>{d.region}</Text>
                </View>
              </Pressable>
              <Pressable
                onPress={() => toggleSelect(d.id)}
                style={[styles.addBtn, active && styles.addBtnActive]}
                testID={`toggle-stop-${d.id}`}
              >
                {active ? (
                  <View style={styles.addBtnNum}>
                    <Text style={styles.addBtnNumText}>{idx + 1}</Text>
                  </View>
                ) : (
                  <Feather name="plus" size={18} color={colors.brand} />
                )}
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      {/* Sticky action bar */}
      {showActionBar && (
        <View
          style={[
            styles.actionBar,
            {
              paddingBottom: Math.max(insets.bottom, 12),
              // Sit above the tab bar
              bottom: 60 + Math.max(insets.bottom, 8),
            },
          ]}
          pointerEvents="box-none"
          testID="route-action-bar"
        >
          <Pressable
            onPress={openInGoogleMaps}
            style={styles.actionBtn}
            testID="open-google-maps-btn"
          >
            <Feather name="navigation" size={16} color={colors.onBrandPrimary} />
            <Text style={styles.actionText}>
              {orderedStops.length === 1
                ? 'Get Directions'
                : `${orderedStops.length} stops · Open in Google Maps`}
            </Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  kicker: {
    fontFamily: fonts.text, fontSize: fontSize.xs, letterSpacing: 2,
    color: colors.brandSecondary, fontWeight: '600', marginBottom: spacing.xs,
  },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.onSurface },
  subtitle: {
    fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.onSurfaceSecondary,
    marginTop: spacing.sm, lineHeight: 20,
  },

  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    height: 56,
  },
  selectedRowContent: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
    alignItems: 'center',
  },
  selectedPill: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingLeft: 4, paddingRight: spacing.md,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    maxWidth: 220,
    flexShrink: 0,
  },
  pillNum: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  pillNumText: {
    fontFamily: fonts.text, fontSize: 12, fontWeight: '700',
    color: colors.onBrandPrimary,
  },
  pillText: {
    fontFamily: fonts.text, fontSize: fontSize.sm, fontWeight: '600',
    color: colors.onBrandPrimary,
    flexShrink: 1,
  },
  clearBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  clearBtnText: {
    fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.error,
    fontWeight: '600',
  },

  mapBox: { height: 220 },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  listBox: { flex: 1 },
  listContent: { paddingHorizontal: spacing.xl },
  listKicker: {
    fontFamily: fonts.text, fontSize: fontSize.xs, letterSpacing: 2,
    color: colors.brandSecondary, fontWeight: '600',
    marginTop: spacing.lg, marginBottom: spacing.md,
  },
  destRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  destInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  destImg: { width: 52, height: 52, backgroundColor: colors.surfaceSecondary },
  destName: { fontFamily: fonts.display, fontSize: fontSize.lg, color: colors.onSurface },
  destRegion: { fontFamily: fonts.text, fontSize: fontSize.xs, color: colors.muted, marginTop: 2, letterSpacing: 0.5 },
  addBtn: {
    width: 44, height: 44, borderRadius: 22,
    borderWidth: 1, borderColor: colors.brand,
    justifyContent: 'center', alignItems: 'center',
  },
  addBtnActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  addBtnNum: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center', alignItems: 'center',
  },
  addBtnNumText: {
    fontFamily: fonts.text, fontSize: 12, fontWeight: '700',
    color: colors.onBrandPrimary,
  },

  actionBar: {
    position: 'absolute', left: 0, right: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  actionBtn: {
    height: 52, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.brand,
    shadowColor: colors.onSurface,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15, shadowRadius: 6, elevation: 6,
  },
  actionText: {
    fontFamily: fonts.text, fontSize: fontSize.base, fontWeight: '600',
    color: colors.onBrandPrimary, letterSpacing: 0.3,
  },
});
