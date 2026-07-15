import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts, fontSize, radius, spacing } from '@/src/theme';
import { api, ItineraryRequest } from '@/src/api';
import { useAuth } from '@/src/auth-context';
import { useRouter } from 'expo-router';

const INTERESTS = [
  'Backwaters', 'Beaches', 'Hill Stations', 'Wildlife',
  'Heritage', 'Ayurveda', 'Food', 'Adventure', 'Temples',
];

const STYLES = [
  { id: 'relaxed', label: 'Relaxed' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'adventurous', label: 'Adventurous' },
] as const;

const BUDGETS = [
  { id: 'budget', label: 'Budget' },
  { id: 'mid-range', label: 'Mid-range' },
  { id: 'luxury', label: 'Luxury' },
] as const;

export default function PlanScreen() {
  const { state, token } = useAuth();
  const router = useRouter();
  const [days, setDays] = useState(5);
  const [travelers, setTravelers] = useState(2);
  const [startingCity, setStartingCity] = useState('Kochi');
  const [interests, setInterests] = useState<string[]>(['Backwaters', 'Hill Stations']);
  const [travelStyle, setTravelStyle] = useState<ItineraryRequest['travel_style']>('balanced');
  const [budget, setBudget] = useState<ItineraryRequest['budget']>('mid-range');

  const [loading, setLoading] = useState(false);
  const [itinerary, setItinerary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggleInterest = (i: string) =>
    setInterests((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));

  const generate = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    setItinerary(null);
    try {
      const res = await api.itinerary({
        days,
        travelers,
        starting_city: startingCity,
        interests,
        travel_style: travelStyle,
        budget,
      }, token);
      setItinerary(res.itinerary);
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (itinerary) {
    return <ItineraryResultView itinerary={itinerary} days={days} onReset={() => { setItinerary(null); }} />;
  }

  // Gate: require sign-in for AI planner (protects LLM credits from abuse).
  if (state !== 'loading' && state !== 'authenticated') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']} testID="plan-gate">
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text style={styles.kicker}>AI TRIP PLANNER · CLAUDE SONNET 4.5</Text>
            <Text style={styles.title}>Plan your{'\n'}Kerala journey.</Text>
            <Text style={styles.subtitle}>
              Sign in to use the AI itinerary planner. This keeps our AI credits safe from
              misuse and lets us save your generated trips to your account.
            </Text>
          </View>
          <Pressable
            style={styles.cta}
            onPress={() => router.push('/(tabs)/profile')}
            testID="plan-signin-cta"
          >
            <Feather name="log-in" size={16} color={colors.onBrandPrimary} />
            <Text style={styles.ctaText}>Sign in to continue</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="plan-screen">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.kicker}>AI TRIP PLANNER · CLAUDE SONNET 4.5</Text>
            <Text style={styles.title}>Plan your{'\n'}Kerala journey.</Text>
            <Text style={styles.subtitle}>
              Tell us a little about your trip, and we&apos;ll craft a personalized multi-day itinerary in seconds.
            </Text>
          </View>

          {/* Days stepper */}
          <FieldLabel>NUMBER OF DAYS</FieldLabel>
          <Stepper value={days} setValue={setDays} min={2} max={14} testID="days-stepper" />

          <FieldLabel>TRAVELERS</FieldLabel>
          <Stepper value={travelers} setValue={setTravelers} min={1} max={12} testID="travelers-stepper" />

          <FieldLabel>STARTING CITY</FieldLabel>
          <View style={styles.inputBox}>
            <TextInput
              testID="starting-city-input"
              style={styles.input}
              value={startingCity}
              onChangeText={setStartingCity}
              placeholder="Kochi"
              placeholderTextColor={colors.muted}
              autoCorrect={false}
            />
          </View>

          <FieldLabel>TRAVEL STYLE</FieldLabel>
          <View style={styles.segmentRow}>
            {STYLES.map((s) => (
              <Pressable
                key={s.id}
                style={[styles.segment, travelStyle === s.id && styles.segmentActive]}
                onPress={() => setTravelStyle(s.id)}
                testID={`style-${s.id}`}
              >
                <Text style={[styles.segmentText, travelStyle === s.id && styles.segmentTextActive]}>
                  {s.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <FieldLabel>BUDGET</FieldLabel>
          <View style={styles.segmentRow}>
            {BUDGETS.map((b) => (
              <Pressable
                key={b.id}
                style={[styles.segment, budget === b.id && styles.segmentActive]}
                onPress={() => setBudget(b.id)}
                testID={`budget-${b.id}`}
              >
                <Text style={[styles.segmentText, budget === b.id && styles.segmentTextActive]}>
                  {b.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <FieldLabel>INTERESTS</FieldLabel>
          <View style={styles.chipWrap}>
            {INTERESTS.map((i) => {
              const active = interests.includes(i);
              return (
                <Pressable
                  key={i}
                  style={[styles.interestChip, active && styles.interestChipActive]}
                  onPress={() => toggleInterest(i)}
                  testID={`interest-${i.toLowerCase().replace(/ /g, '-')}`}
                >
                  <Text style={[styles.interestChipText, active && styles.interestChipTextActive]}>
                    {i}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}

          <Pressable
            style={[styles.cta, loading && styles.ctaDisabled]}
            onPress={generate}
            disabled={loading}
            testID="generate-btn"
          >
            {loading ? (
              <>
                <ActivityIndicator color={colors.onBrandPrimary} />
                <Text style={styles.ctaText}>Crafting your journey…</Text>
              </>
            ) : (
              <>
                <Feather name="zap" size={16} color={colors.onBrandPrimary} />
                <Text style={styles.ctaText}>Generate Itinerary</Text>
              </>
            )}
          </Pressable>

          <Text style={styles.footNote}>
            Powered by Anthropic Claude Sonnet 4.5. Itineraries are AI-generated and may be adjusted before booking.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

function Stepper({
  value, setValue, min, max, testID,
}: { value: number; setValue: (n: number) => void; min: number; max: number; testID?: string }) {
  return (
    <View style={styles.stepper} testID={testID}>
      <Pressable
        style={styles.stepperBtn}
        onPress={() => setValue(Math.max(min, value - 1))}
        disabled={value <= min}
        testID={`${testID}-dec`}
      >
        <Feather name="minus" size={16} color={colors.onSurface} />
      </Pressable>
      <Text style={styles.stepperValue}>{value}</Text>
      <Pressable
        style={styles.stepperBtn}
        onPress={() => setValue(Math.min(max, value + 1))}
        disabled={value >= max}
        testID={`${testID}-inc`}
      >
        <Feather name="plus" size={16} color={colors.onSurface} />
      </Pressable>
    </View>
  );
}

function ItineraryResultView({
  itinerary, days, onReset,
}: { itinerary: string; days: number; onReset: () => void }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="itinerary-result">
      <View style={styles.resultHeader}>
        <Pressable onPress={onReset} hitSlop={12} testID="reset-plan">
          <Feather name="chevron-left" size={24} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.resultHeaderText}>{days}-Day Itinerary</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.resultContent}
        showsVerticalScrollIndicator={false}
      >
        <MarkdownRender text={itinerary} />
        <Pressable style={styles.regenerateBtn} onPress={onReset} testID="regenerate-btn">
          <Feather name="refresh-cw" size={14} color={colors.brand} />
          <Text style={styles.regenerateText}>Adjust & Regenerate</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

// Lightweight markdown renderer — handles #, ##, **bold**, _italic_, and bullets.
function MarkdownRender({ text }: { text: string }) {
  const lines = text.split('\n');
  const out: React.ReactNode[] = [];
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) { out.push(<View key={i} style={{ height: spacing.sm }} />); return; }
    if (trimmed.startsWith('# ')) {
      out.push(<Text key={i} style={styles.mdH1}>{trimmed.slice(2)}</Text>);
    } else if (trimmed.startsWith('## ')) {
      out.push(<Text key={i} style={styles.mdH2}>{trimmed.slice(3)}</Text>);
    } else if (trimmed.startsWith('### ')) {
      out.push(<Text key={i} style={styles.mdH3}>{trimmed.slice(4)}</Text>);
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      out.push(<Text key={i} style={styles.mdBullet}>{'\u2022'}  {renderInline(trimmed.slice(2))}</Text>);
    } else if (trimmed.startsWith('_') && trimmed.endsWith('_') && trimmed.length > 2) {
      out.push(<Text key={i} style={styles.mdItalic}>{trimmed.slice(1, -1)}</Text>);
    } else {
      out.push(<Text key={i} style={styles.mdBody}>{renderInline(trimmed)}</Text>);
    }
  });
  return <View style={{ gap: 6 }}>{out}</View>;
}

function renderInline(text: string): React.ReactNode {
  // Very simple **bold** and _italic_ splitter
  const parts: React.ReactNode[] = [];
  let rest = text;
  let idx = 0;
  const regex = /(\*\*[^*]+\*\*|_[^_]+_)/;
  let match;
  while ((match = rest.match(regex))) {
    const before = rest.slice(0, match.index);
    if (before) parts.push(<Text key={idx++}>{before}</Text>);
    const tok = match[0];
    if (tok.startsWith('**')) {
      parts.push(<Text key={idx++} style={{ fontWeight: '700', color: colors.onSurface }}>{tok.slice(2, -2)}</Text>);
    } else {
      parts.push(<Text key={idx++} style={{ fontStyle: 'italic' }}>{tok.slice(1, -1)}</Text>);
    }
    rest = rest.slice((match.index ?? 0) + tok.length);
  }
  if (rest) parts.push(<Text key={idx++}>{rest}</Text>);
  return parts;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  container: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  header: { paddingTop: spacing.lg, paddingBottom: spacing.xl },
  kicker: {
    fontFamily: fonts.text, fontSize: fontSize.xs, letterSpacing: 2,
    color: colors.brandSecondary, fontWeight: '600', marginBottom: spacing.md,
  },
  title: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, color: colors.onSurface },
  subtitle: {
    fontFamily: fonts.text, fontSize: fontSize.base, color: colors.onSurfaceSecondary,
    marginTop: spacing.md, lineHeight: 22,
  },

  fieldLabel: {
    fontFamily: fonts.text, fontSize: fontSize.xs, letterSpacing: 2,
    color: colors.onSurfaceSecondary, fontWeight: '600',
    marginTop: spacing.xl, marginBottom: spacing.md,
  },

  stepper: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xl,
    justifyContent: 'flex-start',
  },
  stepperBtn: {
    width: 40, height: 40, borderRadius: radius.pill, borderWidth: 1,
    borderColor: colors.border, justifyContent: 'center', alignItems: 'center',
  },
  stepperValue: { fontFamily: fonts.display, fontSize: fontSize['2xl'], color: colors.onSurface, minWidth: 32, textAlign: 'center' },

  inputBox: {
    height: 52, paddingHorizontal: spacing.lg,
    backgroundColor: colors.surfaceSecondary,
    justifyContent: 'center',
  },
  input: { fontFamily: fonts.text, fontSize: fontSize.base, color: colors.onSurface, padding: 0 },

  segmentRow: {
    flexDirection: 'row', gap: spacing.sm,
  },
  segment: {
    flex: 1, height: 44, borderWidth: 1, borderColor: colors.border,
    justifyContent: 'center', alignItems: 'center',
  },
  segmentActive: { borderColor: colors.brand, backgroundColor: colors.brand },
  segmentText: { fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.onSurface, fontWeight: '500' },
  segmentTextActive: { color: colors.onBrandPrimary },

  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  interestChip: {
    paddingHorizontal: spacing.lg, height: 36, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, justifyContent: 'center',
  },
  interestChipActive: { borderColor: colors.brand, backgroundColor: colors.brandTertiary },
  interestChipText: { fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.onSurfaceSecondary, fontWeight: '500' },
  interestChipTextActive: { color: colors.onBrandTertiary, fontWeight: '600' },

  errorText: {
    fontFamily: fonts.text, fontSize: fontSize.sm, color: colors.error,
    marginTop: spacing.lg,
  },

  cta: {
    height: 56, marginTop: spacing.xxl,
    backgroundColor: colors.brand,
    justifyContent: 'center', alignItems: 'center',
    flexDirection: 'row', gap: spacing.sm,
  },
  ctaDisabled: { opacity: 0.7 },
  ctaText: {
    fontFamily: fonts.text, fontSize: fontSize.base, fontWeight: '600',
    color: colors.onBrandPrimary, letterSpacing: 0.5,
  },
  footNote: {
    fontFamily: fonts.text, fontSize: fontSize.xs, color: colors.muted,
    marginTop: spacing.lg, textAlign: 'center', lineHeight: 16,
  },

  // Result view
  resultHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  resultHeaderText: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.onSurface },
  resultContent: { padding: spacing.xl, paddingBottom: spacing.xxxl },

  mdH1: { fontFamily: fonts.display, fontSize: fontSize['3xl'], color: colors.onSurface, marginTop: spacing.md, marginBottom: spacing.sm, lineHeight: 36 },
  mdH2: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.brand, marginTop: spacing.xl, marginBottom: spacing.sm },
  mdH3: { fontFamily: fonts.display, fontSize: fontSize.lg, color: colors.onSurface, marginTop: spacing.lg, marginBottom: spacing.xs },
  mdBody: { fontFamily: fonts.text, fontSize: fontSize.base, color: colors.onSurfaceSecondary, lineHeight: 24 },
  mdItalic: { fontFamily: fonts.display, fontStyle: 'italic', fontSize: fontSize.lg, color: colors.onSurfaceSecondary, marginBottom: spacing.md },
  mdBullet: { fontFamily: fonts.text, fontSize: fontSize.base, color: colors.onSurfaceSecondary, lineHeight: 22, marginLeft: spacing.sm },

  regenerateBtn: {
    marginTop: spacing.xxl,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: spacing.sm,
    height: 48, borderWidth: 1, borderColor: colors.brand,
  },
  regenerateText: { fontFamily: fonts.text, fontSize: fontSize.base, color: colors.brand, fontWeight: '600' },
});
