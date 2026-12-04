import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SPACING, RADIUS, BORDER_WIDTH, SHADOWS } from '../../theme';

const PADDING_MAP = {
  none: 0,
  sm: SPACING.md,
  md: SPACING.cardPadding,
  lg: SPACING.xl,
};

const VARIANT_MAP = {
  default: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: BORDER_WIDTH.hairline,
    ...SHADOWS.sm,
  },
  elevated: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: BORDER_WIDTH.hairline,
    ...SHADOWS.md,
  },
  soft: {
    backgroundColor: COLORS.backgroundAlt,
    borderColor: COLORS.border,
    borderWidth: BORDER_WIDTH.hairline,
    ...SHADOWS.none,
  },
  outlined: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderStrong,
    borderWidth: BORDER_WIDTH.hairline,
    ...SHADOWS.none,
  },
};

/**
 * Consistent card surface with optional press handler.
 */
const AppCard = ({
  children,
  variant = 'default',
  padding = 'md',
  onPress,
  style,
  activeOpacity = 0.85,
  ...rest
}) => {
  const cardStyle = [
    styles.base,
    VARIANT_MAP[variant] || VARIANT_MAP.default,
    { padding: PADDING_MAP[padding] ?? SPACING.cardPadding },
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={activeOpacity}
        onPress={onPress}
        style={cardStyle}
        {...rest}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return (
    <View style={cardStyle} {...rest}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: RADIUS.xl,
  },
});

export default AppCard;
