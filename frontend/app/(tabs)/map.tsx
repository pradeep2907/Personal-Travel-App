import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { colors, fonts, fontSize, spacing } from '@/src/theme';
import { api, Destination } from '@/src/api';
import DestinationMap from '@/src/components/destination-map';

export default function MapScreen() {
  const router = useRouter();
  const [dests, setDests] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.destinations();
      setDests(d);
    } catch {
      setDests([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const points = dests.map((d) => ({
    id: d.id,
    latitude: d.latitude,
    longitude: d.longitude,
    name: d.name,
    onPress: () => router.push(`/destination/${d.id}`),
  }));

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="map-screen">
      <View style={styles.header}>
        <Text style={styles.kicker}>KERALA · 12 DESTINATIONS</Text>
        <Text style={styles.title}>Map View</Text>
      </View>
      <View style={styles.mapBox}>
        {loading ? (
          <View style={styles.center}><ActivityIndicator color={colors.brand} /></View>
        ) : (
          <DestinationMap points={points} />
        )}
      </View>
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
  kicker: {
    fontFamily: fonts.text, fontSize: fontSize.xs, letterSpacing: 2,
    color: colors.brandSecondary, fontWeight: '600', marginBottom: spacing.sm,
  },
  title: { fontFamily: fonts.display, fontSize: 32, color: colors.onSurface },
  mapBox: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
