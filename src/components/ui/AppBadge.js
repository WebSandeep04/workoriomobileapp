import React from 'react';
import { View, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS, SPACING, RADIUS, BORDER_WIDTH } from '../../theme';
import AppText from './AppText';

const BADGE_VARIANTS = {
  primary: {
    bg: COLORS.primaryLight,
    border: COLORS.primaryBorder,
    text: COLORS.primary,
    dot: COLORS.primary,
  },
  success: {
    bg: COLORS.successBg,
    border: COLORS.successBorder,
    text: COLORS.successText,
    dot: COLORS.success,
  },
  warning: {
    bg: COLORS.warningBg,
    border: COLORS.warningBorder,
    text: COLORS.warningText,
    dot: COLORS.warning,
  },
  amber: {
    bg: COLORS.amberBg,
    border: COLORS.amberBorder,
    text: COLORS.amberText,
    dot: COLORS.amber,
  },
  error: {
    bg: COLORS.errorBg,
    border: COLORS.errorBorder,
    text: COLORS.errorText,
    dot: COLORS.error,
  },
  info: {
    bg: COLORS.infoBg,
    border: COLORS.infoBorder,
    text: COLORS.infoText,
    dot: COLORS.info,
  },
  violet: {
    bg: COLORS.violetBg,
    border: COLORS.violetBorder,
    text: COLORS.violetText,
    dot: COLORS.violet,
  },
  neutral: {
    bg: COLORS.surfaceMuted,
    border: COLORS.border,
    text: COLORS.textSecondary,
    dot: COLORS.textMuted,
  },
};

/**
 * Pastel pill status indicator matching Workorio Nexora status badges.
 */
const AppBadge = ({
  label,
  variant = 'neutral',
  size = 'sm',
  dot = false,
  icon,
  style,
  textStyle,
}) => {
  const palette = BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral;
  const isMd = size === 'md';

  return (
    <View
      style={[
        styles.base,
        isMd ? styles.md : styles.sm,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
        style,
      ]}
    >
      {dot ? (
        <View style={[styles.dot, { backgroundColor: palette.dot }]} />
      ) : null}
      {icon ? (
        <Ionicons
          name={icon}
          size={isMd ? 13 : 11}
          color={palette.text}
          style={styles.icon}
        />
      ) : null}
      <AppText
        variant="meta"
        color={palette.text}
        style={[
          styles.text,
          isMd && styles.textMd,
          textStyle,
        ]}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: RADIUS.pill,
    borderWidth: BORDER_WIDTH.hairline,
  },
  sm: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
  },
  md: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  icon: {
    marginRight: 4,
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 14,
  },
  textMd: {
    fontSize: 12,
    lineHeight: 16,
  },
});

export default AppBadge;
