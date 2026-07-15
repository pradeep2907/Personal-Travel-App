// Web fallback for DestinationMap — react-native-maps has no web support.
// Renders a lightweight illustrative placeholder with a pin list.
import { StyleSheet, Text, View, ScrollView, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, fonts, fontSize, spacing } from '@/src/theme';

export type MapPoint = {
  id: string;
  latitude: number;
  longitude: number;
  name: string;
  onPress?: () => void;
};

type Props = {
  points: MapPoint[];
  initialRegion?: any;
  interactive?: boolean;
  selectedIds?: string[];
};

export default function DestinationMap({ points, selectedIds }: Props) {
  const selectedSet = new Set(selectedIds ?? []);

  return (
    <View style={styles.container}>
      <View style={styles.bg}>
        <Feather name="map" size={32} color={colors.brand} />
        <Text style={styles.title}>Kerala Map · Pin List</Text>
        <Text style={styles.subtitle}>
          Full interactive map with pins is available on iOS &amp; Android.
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {points.map((p) => {
          const idx = selectedIds ? selectedIds.indexOf(p.id) : -1;
          const isSelected = selectedSet.has(p.id);
          return (
            <Pressable
              key={p.id}
              style={[styles.pin, isSelected && styles.pinSelected]}
              onPress={p.onPress}
              testID={`web-pin-${p.id}`}
            >
              {isSelected ? (
                <View style={styles.pinNum}>
                  <Text style={styles.pinNumText}>{idx + 1}</Text>
                </View>
              ) : (
                <Feather name="map-pin" size={16} color={colors.brandSecondary} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.pinName}>{p.name}</Text>
                <Text style={styles.pinCoords}>
                  {p.latitude.toFixed(4)}°N · {p.longitude.toFixed(4)}°E
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.muted} />
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceSecondary },
  bg: {
    padding: spacing.lg,
    backgroundColor: colors.brandTertiary,
    alignItems: 'center',
    gap: 4,
  },
  title: { fontFamily: fonts.display, fontSize: fontSize.lg, color: colors.onSurface },
  subtitle: {
    fontFamily: fonts.text, fontSize: fontSize.xs, color: colors.onSurfaceSecondary,
    textAlign: 'center',
  },
  list: { paddingVertical: spacing.sm },
  pin: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingHorizontal: spacing.xl, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  pinSelected: { backgroundColor: colors.brandTertiary },
  pinNum: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: colors.brand,
    justifyContent: 'center', alignItems: 'center',
  },
  pinNumText: {
    fontFamily: fonts.text, fontSize: 11, fontWeight: '700',
    color: colors.onBrandPrimary,
  },
  pinName: { fontFamily: fonts.text, fontSize: fontSize.base, color: colors.onSurface, fontWeight: '600' },
  pinCoords: { fontFamily: fonts.text, fontSize: fontSize.xs, color: colors.muted, marginTop: 2 },
});
