// ============================================================
// WANILO - Design System
// Couleurs et typographie extraites du logo officiel
// ============================================================

export const Colors = {
  // Brand - extrait du logo Wanilo
  primary: '#2B2FDE',       // Bleu principal (cercle logo)
  primaryDark: '#1A1E9E',
  primaryLight: '#5558F0',
  secondary: '#1A2340',     // Bleu nuit (fond sombre logo)
  accent: '#00C896',        // Vert confirmation / succès

  // Neutrals
  white: '#FFFFFF',
  black: '#0A0A0A',
  gray50: '#F8F9FF',
  gray100: '#F0F2FF',
  gray200: '#E4E7F5',
  gray300: '#C8CEDE',
  gray400: '#9AA3B8',
  gray500: '#6B7494',
  gray600: '#4A5166',
  gray700: '#2E3450',
  gray800: '#1D2238',
  gray900: '#111827',

  // Semantic
  success: '#00C896',
  successLight: '#E6FAF5',
  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  error: '#EF4444',
  errorLight: '#FEE2E2',
  info: '#3B82F6',
  infoLight: '#EFF6FF',

  // Status Trip/Booking
  statusScheduled: '#3B82F6',
  statusInProgress: '#00C896',
  statusCompleted: '#6B7280',
  statusCancelled: '#EF4444',
  statusPending: '#F59E0B',

  // Backgrounds
  background: '#F8F9FF',
  backgroundDark: '#111827',
  surface: '#FFFFFF',
  surfaceDark: '#1D2238',

  // Text
  textPrimary: '#111827',
  textSecondary: '#6B7494',
  textDisabled: '#9AA3B8',
  textInverse: '#FFFFFF',

  // Border
  border: '#E4E7F5',
  borderFocus: '#2B2FDE' };

export const Typography = {
  fontFamily: {
    regular: 'System',
    medium: 'System',
    semiBold: 'System',
    bold: 'System' },
  fontSize: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 28,
    '4xl': 34 },
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75 },
  fontWeight: {
    regular: '400' as const,
    medium: '500' as const,
    semiBold: '600' as const,
    bold: '700' as const,
    extraBold: '800' as const } };

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64 };

export const BorderRadius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  '2xl': 24,
  full: 9999 };

export const Shadows = {
  sm: {
    shadowColor: '#2B2FDE',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2 },
  md: {
    shadowColor: '#2B2FDE',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4 },
  lg: {
    shadowColor: '#2B2FDE',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8 } };

export const Layout = {
  screenPaddingH: 20,
  screenPaddingV: 16,
  headerHeight: 60,
  tabBarHeight: 80,
  cardBorderRadius: 16 };

export const Theme = {
  colors: Colors,
  typography: Typography,
  spacing: Spacing,
  borderRadius: BorderRadius,
  shadows: Shadows,
  layout: Layout };

export type ThemeType = typeof Theme;
