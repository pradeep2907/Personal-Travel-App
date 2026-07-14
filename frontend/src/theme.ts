import { Platform } from 'react-native';

export const colors = {
  surface: '#FAF9F6',
  onSurface: '#1C1C1A',
  surfaceSecondary: '#F2EFE9',
  onSurfaceSecondary: '#3A3A38',
  surfaceTertiary: '#E8E4DB',
  onSurfaceTertiary: '#4F4F4D',
  surfaceInverse: '#1C1C1A',
  onSurfaceInverse: '#FAF9F6',
  brand: '#325240',
  brandPrimary: '#325240',
  onBrandPrimary: '#FFFFFF',
  brandSecondary: '#B26A42',
  onBrandSecondary: '#FFFFFF',
  brandTertiary: '#DCE5E0',
  onBrandTertiary: '#1B3326',
  success: '#4A7856',
  warning: '#D49A44',
  error: '#A34D41',
  border: '#E8E4DB',
  borderStrong: '#1C1C1A',
  divider: '#E8E4DB',
  muted: '#8A8A87',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = {
  sm: 0,
  md: 4,
  lg: 8,
  pill: 999,
};

// Platform-native fonts for reliability. Serif for display (editorial magazine vibe),
// system sans-serif for body text.
export const fonts = {
  display: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }) as string,
  text: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }) as string,
};

export const fontSize = {
  xs: 11,
  sm: 12,
  base: 14,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
};
