import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Linking,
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
import { useLocalSearchParams, useRouter } from 'expo-router';

import { colors, fonts, fontSize, spacing } from '@/src/theme';
import { api, Destination } from '@/src/api';
import { useAuth } from '@/src/auth-context';
import DestinationMap from '@/src/components/destination-map';

const { width: SCREEN_W } = Dimensions.get('window');

export default function DestinationDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { isFavorite, toggleFavorite } = useAuth();

  const [dest, setDest] = useState<Destination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const d = await api.destination(id);
        if (mounted) setDest(d);
      } catch {
        if (mounted) setError('Failed to load details');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [id]);

  const openLink = async (url?: string) => {
    if (!url) return;
    try {
      // Try openURL first (works for https universally on both platforms).
      await Linking.openURL(url);
    } catch (e) {
      // Fall back: try canOpenURL first, then attempt again. This provides better
      // diagnostics on Android/iOS when a URL scheme fails.
      try {
        const ok = await Linking.canOpenURL(url);
        if (ok) await Linking.openURL(url);
      } catch {
        // Swallow — user will simply see nothing happen. Better than a hard crash.
      }
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}><ActivityIndicator color={colors.brand} /></View>
      </SafeAreaView>
    );
  }

  if (error || !dest) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Text style={styles.errorText}>{error ?? 'Destination not found'}</Text>
          <Pressable onPress={() => router.back()} testID="back-btn">
            <Text style={styles.retryText}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const saved = isFavorite(dest.id);

  return (
    <View style={styles.container} testID="destination-detail">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Hero image */}
        <View style={styles.heroWrap}>
          <Image source={{ uri: dest.hero_image }} style={styles.hero} contentFit="cover" transition={200} />
          <LinearGradient
            colors={["rgba(28,28,26,0.55)", "transparent", "rgba(28,28,26,0.85)"]}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView edges={['top']} style={styles.heroSafe}>
            <View style={styles.topBar}>
              <Pressable onPress={() => router.back()} style={styles.iconBtn} testID="detail-back">
                <Feather name="chevron-left" size={22} color={colors.onSurfaceInverse} />
              </Pressable>
              <Pressable onPress={() => toggleFavorite(dest.id)} style={styles.iconBtn} testID="detail-bookmark">
                <Feather name="bookmark" size={20} color={saved ? colors.brandSecondary : colors.onSurfaceInverse} />
              </Pressable>
            </View>
          </SafeAreaView>

          <View style={styles.heroText}>
            <Text style={styles.heroKicker}>{dest.region.toUpperCase()}</Text>
            <Text style={styles.heroTitle}>{dest.name}</Text>
            <Text style={styles.heroTagline}>{dest.tagline}</Text>
          </View>
        </View>

        {/* Meta row */}
        <View style={styles.metaRow}>
          <MetaItem icon="star" label="Rating" value={dest.rating.toFixed(1)} />
          <View style={styles.metaDivider} />
          <MetaItem icon="calendar" label="Best time" value={dest.best_time.split(' ')[0]} />
          <View style={styles.metaDivider} />
          <MetaItem icon="clock" label="Duration" value={dest.duration} />
        </View>

        <Section kicker="ABOUT">
          <Text style={styles.body}>{dest.description}</Text>
        </Section>

        <Section kicker="HIGHLIGHTS">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.highlightRow}>
            {dest.highlights.map((h, i) => (
              <View key={i} style={styles.highlightChip}>
                <Text style={styles.highlightText}>{h}</Text>
              </View>
            ))}
          </ScrollView>
        </Section>

        {dest.gallery.length > 0 && (
          <Section kicker="GALLERY">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
              {dest.gallery.map((g, i) => (
                <Image key={i} source={{ uri: g }} style={styles.galleryImg} contentFit="cover" />
              ))}
            </ScrollView>
          </Section>
        )}

        <Section kicker="THINGS TO DO">
          <View style={styles.thingsList}>
            {dest.things_to_do.map((t, i) => (
              <View key={i} style={styles.thingRow}>
                <Text style={styles.thingNum}>{String(i + 1).padStart(2, '0')}</Text>
                <Text style={styles.thingText}>{t}</Text>
              </View>
            ))}
          </View>
        </Section>

        {/* Mini-map */}
        <Section kicker="ON THE MAP">
          <View style={styles.mapWrap}>
            <DestinationMap
              points={[{ id: dest.id, latitude: dest.latitude, longitude: dest.longitude, name: dest.name }]}
              initialRegion={{
                latitude: dest.latitude,
                longitude: dest.longitude,
                latitudeDelta: 0.15,
                longitudeDelta: 0.15,
              }}
              interactive
            />
          </View>
          <View style={styles.mapActionRow}>
            <Pressable
              style={styles.mapAction}
              onPress={() =>
                openLink(
                  `https://www.google.com/maps/search/?api=1&query=${dest.latitude},${dest.longitude}`
                )
              }
              testID="open-in-maps"
            >
              <Feather name="map-pin" size={14} color={colors.brand} />
              <Text style={styles.mapActionText}>Open in Maps</Text>
            </Pressable>
            <Pressable
              style={[styles.mapAction, styles.mapActionPrimary]}
              onPress={() =>
                openLink(
                  `https://www.google.com/maps/dir/?api=1&destination=${dest.latitude},${dest.longitude}&travelmode=driving`
                )
              }
              testID="get-directions"
            >
              <Feather name="navigation" size={14} color={colors.onBrandPrimary} />
              <Text style={[styles.mapActionText, styles.mapActionTextPrimary]}>Get Directions</Text>
            </Pressable>
          </View>
        </Section>

        {/* Book a stay */}
        <Section kicker="BOOK A STAY">
          <Text style={styles.bodySmall}>Popular platforms for hotels, resorts and houseboats in {dest.name}.</Text>
          <View style={styles.bookingCol}>
            <BookingRow
              icon="home"
              title="Booking.com"
              subtitle="Hotels & resorts"
              onPress={() => openLink(dest.booking_links?.booking)}
              testID="book-booking"
            />
            <BookingRow
              icon="anchor"
              title="Houseboats"
              subtitle="Kettuvallam cruises"
              onPress={() => openLink(dest.booking_links?.houseboat)}
              testID="book-houseboat"
            />
            <BookingRow
              icon="map-pin"
              title="Airbnb"
              subtitle="Homestays & villas"
              onPress={() => openLink(dest.booking_links?.airbnb)}
              testID="book-airbnb"
            />
            <BookingRow
              icon="briefcase"
              title="MakeMyTrip"
              subtitle="Packages & deals"
              onPress={() => openLink(dest.booking_links?.makemytrip)}
              testID="book-makemytrip"
            />
          </View>
        </Section>

        <Section kicker="HOW TO REACH">
          <Text style={styles.body}>{dest.how_to_reach}</Text>
        </Section>

        <Section kicker="BEST TIME TO VISIT">
          <Text style={styles.body}>{dest.best_time}</Text>
        </Section>
      </ScrollView>

      {/* Sticky action bar */}
      <SafeAreaView edges={['bottom']} style={styles.actionBarWrap}>
        <View style={styles.actionBar}>
          <Pressable
            onPress={() => toggleFavorite(dest.id)}
            style={[styles.actionBtn, saved ? styles.actionBtnSecondary : styles.actionBtnPrimary]}
            testID="save-action-btn"
          >
            <Feather
              name="bookmark"
              size={16}
              color={saved ? colors.brand : colors.onBrandPrimary}
            />
            <Text style={[styles.actionText, saved ? styles.actionTextSecondary : styles.actionTextPrimary]}>
              {saved ? 'Saved to Journey' : 'Save to Journey'}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Section({ kicker, children }: { kicker: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionKicker}>{kicker}</Text>
      {children}
    </View>
  );
}

function MetaItem({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={styles.metaItem}>
      <Feather name={icon} size={14} color={colors.brandSecondary} />
      <Text style={styles.metaValue}>{value}</Text>
      <Text style={styles.metaLabel}>{label}</Text>
    </View>
  );
}

function BookingRow({
  icon, title, subtitle, onPress, testID,
}: { icon: any; title: string; subtitle: string; onPress: () => void; testID: string }) {
  return (
    <Pressable style={styles.bookingRow} onPress={onPress} testID={testID}>
      <View style={styles.bookingIcon}>
        <Feather name={icon} size={16} color={colors.brand} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.bookingTitle}>{title}</Text>
        <Text style={styles.bookingSubtitle}>{subtitle}</Text>
      </View>
      <Feather name="external-link" size={16} color={colors.muted} />
    </Pressable>
  );
}

const HERO_H = 460;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  container: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md },
  errorText: { fontFamily: fonts.text, color: colors.error, fontSize: fontSize.base },
  retryText: { fontFamily: fonts.text, color: colors.brand, fontSize: fontSize.base, fontWeight: '600' },

  scrollContent: { paddingBottom: 130 },
  heroWrap: { width: SCREEN_W, height: HERO_H, backgroundColor: colors.surfaceInverse },
  hero: { ...StyleSheet.absoluteFillObject },
  heroSafe: { position: 'absolute', top: 0, left: 0, right: 0 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  iconBtn: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(28,28,26,0.45)',
    justifyContent: 'center', alignItems: 'center',
  },
  heroText: { position: 'absolute', left: spacing.xl, right: spacing.xl, bottom: spacing.xl },
  heroKicker: {
    fontFamily: fonts.text, fontSize: fontSize.xs, letterSpacing: 2,
    color: colors.onSurfaceInverse, opacity: 0.9, fontWeight: '600', marginBottom: spacing.sm,
  },
  heroTitle: {
    fontFamily: fonts.display, fontSize: 44, lineHeight: 46, color: colors.onSurfaceInverse,
  },
  heroTagline: {
    fontFamily: fonts.display, fontStyle: 'italic', fontSize: fontSize.lg,
    color: colors.onSurfaceInverse, opacity: 0.9, marginTop: spacing.sm,
  },

  metaRow: {
    flexDirection: 'row', marginHorizontal: spacing.xl, marginTop: spacing.xl,
    paddingVertical: spacing.lg, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border,
  },
  metaItem: { flex: 1, alignItems: 'center', gap: spacing.xs },
  metaValue: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.onSurface },
  metaLabel: { fontFamily: fonts.text, fontSize: fontSize.xs, color: colors.muted, letterSpacing: 1 },
  metaDivider: { width: 1, backgroundColor: colors.border },

  section: { paddingHorizontal: spacing.xl, marginTop: spacing.xxxl },
  sectionKicker: {
    fontFamily: fonts.text, fontSize: fontSize.xs, letterSpacing: 2,
    color: colors.brandSecondary, fontWeight: '600', marginBottom: spacing.lg,
  },
  body: { fontFamily: fonts.text, fontSize: fontSize.lg, color: colors.onSurfaceSecondary, lineHeight: 26 },
  bodySmall: {
    fontFamily: fonts.text, fontSize: fontSize.base, color: colors.onSurfaceSecondary,
    marginBottom: spacing.lg, lineHeight: 22,
  },

  highlightRow: { gap: spacing.sm, paddingRight: spacing.xl },
  highlightChip: {
    paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
    borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.brandTertiary,
  },
  highlightText: { fontFamily: fonts.text, color: colors.onBrandTertiary, fontSize: fontSize.sm, fontWeight: '500' },

  gallery: { gap: spacing.md, paddingRight: spacing.xl },
  galleryImg: { width: 240, height: 300, backgroundColor: colors.surfaceSecondary },

  thingsList: { gap: spacing.lg },
  thingRow: { flexDirection: 'row', gap: spacing.lg },
  thingNum: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.brandSecondary, width: 32 },
  thingText: { flex: 1, fontFamily: fonts.text, fontSize: fontSize.base, color: colors.onSurface, lineHeight: 22 },

  mapWrap: { height: 220, backgroundColor: colors.surfaceSecondary, overflow: 'hidden' },
  mapActionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  mapAction: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1, borderColor: colors.brand,
  },
  mapActionPrimary: { backgroundColor: colors.brand, borderColor: colors.brand },
  mapActionText: {
    fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.brand, fontWeight: '600',
  },
  mapActionTextPrimary: { color: colors.onBrandPrimary },

  bookingCol: { gap: spacing.md },
  bookingRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.surfaceSecondary,
  },
  bookingIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.brandTertiary,
    justifyContent: 'center', alignItems: 'center',
  },
  bookingTitle: { fontFamily: fonts.text, fontSize: fontSize.base, color: colors.onSurface, fontWeight: '600' },
  bookingSubtitle: { fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },

  actionBarWrap: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
  },
  actionBar: { paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  actionBtn: {
    height: 52, flexDirection: 'row',
    justifyContent: 'center', alignItems: 'center', gap: spacing.sm,
  },
  actionBtnPrimary: { backgroundColor: colors.brand },
  actionBtnSecondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand },
  actionText: { fontFamily: fonts.text, fontSize: fontSize.base, fontWeight: '600', letterSpacing: 0.5 },
  actionTextPrimary: { color: colors.onBrandPrimary },
  actionTextSecondary: { color: colors.brand },
});
