export const COLORS = {
  // Brand
  primary: '#434AFA',
  primaryHover: '#3138D8',
  primaryLight: '#EEF2FF',
  primaryMuted: '#E0E7FF',
  primaryBorder: '#C7D2FE',

  // Surfaces & Backgrounds
  background: '#FAFAFA',
  backgroundAlt: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceSoft: '#F4F4F5',
  surfaceMuted: '#F1F5F9',

  // Typography
  textPrimary: '#09090B',
  textSecondary: '#3F3F46',
  textMuted: '#71717A',
  textFaint: '#A1A1AA',
  textInverse: '#FFFFFF',

  // Borders & Dividers
  border: '#E4E7EC',
  borderStrong: '#D4D8E1',
  divider: '#F1F5F9',

  // Semantic Status
  success: '#10B981',
  successBg: '#ECFDF5',
  successBorder: '#D1FAE5',
  successText: '#047857',

  warning: '#F59E0B',
  warningBg: '#FFFBEB',
  warningBorder: '#FEF3C7',
  warningText: '#B45309',

  amber: '#F97316',
  amberBg: '#FFF7ED',
  amberBorder: '#FFEDD5',
  amberText: '#C2410C',

  error: '#EF4444',
  errorBg: '#FEF2F2',
  errorBorder: '#FEE2E2',
  errorText: '#B91C1C',

  info: '#2563EB',
  infoBg: '#EFF6FF',
  infoBorder: '#DBEAFE',
  infoText: '#1D4ED8',

  violet: '#8B5CF6',
  violetBg: '#F5F3FF',
  violetBorder: '#EDE9FE',
  violetText: '#6D28D9',

  // Disabled & Overlays
  disabledBg: '#F1F5F9',
  disabledText: '#94A3B8',
  disabledBorder: '#E2E8F0',
  overlay: 'rgba(15, 23, 42, 0.45)',
};

export const TYPOGRAPHY = {
  screenTitle: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
    letterSpacing: -0.4,
    color: COLORS.textPrimary,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
    letterSpacing: -0.2,
    color: COLORS.textPrimary,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
    color: COLORS.textPrimary,
  },
  body: {
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  bodyMedium: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    color: COLORS.textPrimary,
  },
  description: {
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 18,
    color: COLORS.textMuted,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    color: COLORS.textSecondary,
  },
  button: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 18,
  },
  meta: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 15,
    color: COLORS.textMuted,
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 28,
    letterSpacing: -0.5,
    color: COLORS.textPrimary,
  },
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  screenPadding: 16,
  cardPadding: 16,
  sectionGap: 20,
  itemGap: 12,
};

export const RADIUS = {
  xs: 6,
  sm: 8,
  md: 10,
  lg: 12,
  xl: 16,
  xxl: 24,
  pill: 999,
};

export const BORDER_WIDTH = {
  hairline: 1,
  medium: 1.5,
  thick: 2,
};

export const SHADOWS = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  sm: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  md: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  lg: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 8,
  },
};

export const ICON_SIZES = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 20,
  xl: 24,
  xxl: 32,
};

export const COMPONENT_HEIGHTS = {
  buttonSm: 36,
  buttonMd: 42,
  buttonLg: 48,
  input: 44,
  header: 60,
};
