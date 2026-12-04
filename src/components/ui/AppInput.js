import React, { useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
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

/**
 * Styled text input matching Nexora form controls with label, icons, and error state.
 */
const AppInput = ({
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  onRightIconPress,
  disabled = false,
  multiline = false,
  containerStyle,
  inputContainerStyle,
  inputStyle,
  onFocus,
  onBlur,
  ...rest
}) => {
  const [isFocused, setIsFocused] = useState(false);

  const handleFocus = (e) => {
    setIsFocused(true);
    if (onFocus) onFocus(e);
  };

  const handleBlur = (e) => {
    setIsFocused(false);
    if (onBlur) onBlur(e);
  };

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label ? (
        <AppText variant="label" style={styles.label}>
          {label}
        </AppText>
      ) : null}

      <View
        style={[
          styles.inputRow,
          multiline && styles.multilineRow,
          isFocused && styles.focusedRow,
          error && styles.errorRow,
          disabled && styles.disabledRow,
          inputContainerStyle,
        ]}
      >
        {leftIcon ? (
          <Ionicons
            name={leftIcon}
            size={ICON_SIZES.md}
            color={isFocused ? COLORS.primary : COLORS.textMuted}
            style={styles.leftIcon}
          />
        ) : null}

        <TextInput
          editable={!disabled}
          multiline={multiline}
          placeholderTextColor={COLORS.textFaint}
          onFocus={handleFocus}
          onBlur={handleBlur}
          style={[
            styles.input,
            multiline && styles.multilineInput,
            disabled && styles.disabledText,
            inputStyle,
          ]}
          {...rest}
        />

        {rightIcon ? (
          onRightIconPress ? (
            <TouchableOpacity
              onPress={onRightIconPress}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.rightIconBtn}
            >
              <Ionicons
                name={rightIcon}
                size={ICON_SIZES.md}
                color={COLORS.textMuted}
              />
            </TouchableOpacity>
          ) : (
            <Ionicons
              name={rightIcon}
              size={ICON_SIZES.md}
              color={COLORS.textMuted}
              style={styles.rightIcon}
            />
          )
        ) : null}
      </View>

      {error ? (
        <AppText variant="meta" color={COLORS.errorText} style={styles.message}>
          {error}
        </AppText>
      ) : helperText ? (
        <AppText variant="meta" color={COLORS.textMuted} style={styles.message}>
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: SPACING.md,
  },
  label: {
    marginBottom: SPACING.xs + 2,
    color: COLORS.textPrimary,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: COMPONENT_HEIGHTS.input,
    backgroundColor: COLORS.surface,
    borderWidth: BORDER_WIDTH.hairline,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
  },
  multilineRow: {
    alignItems: 'flex-start',
    paddingVertical: SPACING.sm,
    minHeight: 88,
  },
  focusedRow: {
    borderColor: COLORS.primary,
  },
  errorRow: {
    borderColor: COLORS.error,
  },
  disabledRow: {
    backgroundColor: COLORS.disabledBg,
    borderColor: COLORS.disabledBorder,
  },
  leftIcon: {
    marginRight: SPACING.sm,
  },
  rightIconBtn: {
    marginLeft: SPACING.sm,
    padding: 2,
  },
  rightIcon: {
    marginLeft: SPACING.sm,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  multilineInput: {
    textAlignVertical: 'top',
    paddingTop: 2,
  },
  disabledText: {
    color: COLORS.disabledText,
  },
  message: {
    marginTop: SPACING.xs,
  },
});

export default AppInput;
