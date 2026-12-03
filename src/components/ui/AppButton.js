import React from 'react';
import {
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {
  COLORS,
  SPACING,
  RADIUS,
  BORDER_WIDTH,
  COMPONENT_HEIGHTS,
  ICON_SIZES,
} from '../../theme';
import AppText from './AppText';

const VARIANT_STYLES = {
  primary: {
    container: {
      backgroundColor: COLORS.primary,
      borderColor: COLORS.primary,
      borderWidth: BORDER_WIDTH.hairline,
    },
    textColor: COLORS.textInverse,
    loaderColor: COLORS.textInverse,
  },
  secondary: {
    container: {
      backgroundColor: COLORS.primaryLight,
      borderColor: COLORS.primaryBorder,
      borderWidth: BORDER_WIDTH.hairline,
    },
    textColor: COLORS.primary,
    loaderColor: COLORS.primary,
  },
  outline: {
    container: {
      backgroundColor: COLORS.surface,
      borderColor: COLORS.border,
      borderWidth: BORDER_WIDTH.hairline,
    },
    textColor: COLORS.textSecondary,
    loaderColor: COLORS.primary,
  },
  text: {
    container: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      paddingHorizontal: SPACING.sm,
    },
    textColor: COLORS.primary,
    loaderColor: COLORS.primary,
  },
  danger: {
    container: {
      backgroundColor: COLORS.error,
      borderColor: COLORS.error,
      borderWidth: BORDER_WIDTH.hairline,
    },
    textColor: COLORS.textInverse,
    loaderColor: COLORS.textInverse,
  },
};

const SIZE_STYLES = {
  sm: {
    minHeight: COMPONENT_HEIGHTS.buttonSm,
    paddingHorizontal: SPACING.md,
    fontSize: 13,
    iconSize: ICON_SIZES.xs,
  },
  md: {
    minHeight: COMPONENT_HEIGHTS.buttonMd,
    paddingHorizontal: SPACING.lg,
    fontSize: 14,
    iconSize: ICON_SIZES.sm,
  },
  lg: {
    minHeight: COMPONENT_HEIGHTS.buttonLg,
    paddingHorizontal: SPACING.xl,
    fontSize: 15,
    iconSize: ICON_SIZES.md,
  },
};

/**
 * Reusable button supporting primary, secondary, outline, text, and danger variants.
 */
const AppButton = ({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  onPress,
  style,
  textStyle,
  activeOpacity = 0.78,
  ...rest
}) => {
  const vStyle = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;
  const sStyle = SIZE_STYLES[size] || SIZE_STYLES.md;
  const isDisabled = disabled || loading;

  const resolvedTextColor = isDisabled && variant !== 'text'
    ? COLORS.disabledText
    : vStyle.textColor;

  return (
    <TouchableOpacity
      activeOpacity={activeOpacity}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.base,
        {
          minHeight: sStyle.minHeight,
          paddingHorizontal: sStyle.paddingHorizontal,
        },
        vStyle.container,
        fullWidth && styles.fullWidth,
        isDisabled && variant !== 'text' && styles.disabled,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={vStyle.loaderColor} />
      ) : (
        <View style={styles.content}>
          {leftIcon ? (
            <Ionicons
              name={leftIcon}
              size={sStyle.iconSize}
              color={resolvedTextColor}
              style={styles.leftIcon}
            />
          ) : null}
          <AppText
            variant="button"
            color={resolvedTextColor}
            style={[{ fontSize: sStyle.fontSize }, textStyle]}
            numberOfLines={1}
          >
            {title}
          </AppText>
          {rightIcon ? (
            <Ionicons
              name={rightIcon}
              size={sStyle.iconSize}
              color={resolvedTextColor}
              style={styles.rightIcon}
            />
          ) : null}
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    backgroundColor: COLORS.disabledBg,
    borderColor: COLORS.disabledBorder,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftIcon: {
    marginRight: SPACING.xs + 2,
  },
  rightIcon: {
    marginLeft: SPACING.xs + 2,
  },
});

export default AppButton;
