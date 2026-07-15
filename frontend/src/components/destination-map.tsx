// Native map (iOS/Android) — uses react-native-maps.
import { StyleSheet, View, Platform } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { colors } from '@/src/theme';

export type MapPoint = {
  id: string;
  latitude: number;
  longitude: number;
  name: string;
  onPress?: () => void;
};

type Props = {
  points: MapPoint[];
  initialRegion?: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  };
  interactive?: boolean;
};

// Kerala center default
const DEFAULT_REGION = {
  latitude: 10.1632,
  longitude: 76.6413,
  latitudeDelta: 4.5,
  longitudeDelta: 4.5,
};

export default function DestinationMap({ points, initialRegion, interactive = true }: Props) {
  return (
    <View style={styles.container}>
      <MapView
        provider={PROVIDER_DEFAULT}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion ?? DEFAULT_REGION}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
        pitchEnabled={false}
        rotateEnabled={false}
      >
        {points.map((p) => (
          <Marker
            key={p.id}
            coordinate={{ latitude: p.latitude, longitude: p.longitude }}
            title={p.name}
            pinColor={Platform.OS === 'ios' ? colors.brand : undefined}
            onPress={p.onPress}
          />
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceSecondary },
});
