// Web fallback for DestinationMap — react-native-maps does not support web.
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
};

export default function DestinationMap({ points }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.bg}>
        <Feather name="map" size={40} color={colors.brand} />
        <Text style={styles.title}>Kerala Map</Text>
        <Text style={styles.subtitle}>
          Interactive map is available on iOS and Android. On web, browse the pin list below.
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {points.map((p) => (
          <Pressable key={p.id} style={styles.pin} onPress={p.onPress} testID={`web-pin-${p.id}`}>
            <Feather name="map-pin" size={16} color={colors.brandSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.pinName}>{p.name}</Text>
              <Text style={styles.pinCoords}>
                {p.latitude.toFixed(4)}°N · {p.longitude.toFixed(4)}°E
              </Text>
            </View>
            <Feather name="chevron-right" size={16} color={colors.muted} />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceSecondary },
  bg: {
    padding: spacing.xl,
    backgroundColor: colors.brandTertiary,
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.onSurface },
  subtitle: {
    fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.onSurfaceSecondary,
    textAlign: 'center', maxWidth: 300, lineHeight: 20,
  },
  list: { paddingVertical: spacing.md },
  pin: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingHorizontal: spacing.xl, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  pinName: { fontFamily: fonts.text, fontSize: fontSize.base, color: colors.onSurface, fontWeight: '600' },
  pinCoords: { fontFamily: fonts.text, fontSize: fontSize.xs, color: colors.muted, marginTop: 2 },
});
