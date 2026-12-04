import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS, SPACING, ICON_SIZES } from '../../theme';
import AppText from './AppText';

/**
 * Section header with title, optional subtitle, and optional right action.
 */
const AppSectionHeader = ({
  title,
  subtitle,
  actionLabel,
  onActionPress,
  rightElement,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.textBlock}>
        <AppText variant="sectionHeading" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="description" numberOfLines={1} style={styles.subtitle}>
            {subtitle}
          </AppText>
        ) : null}
      </View>

      {rightElement ? (
        rightElement
      ) : actionLabel && onActionPress ? (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onActionPress}
          style={styles.actionBtn}
        >
          <AppText variant="label" color={COLORS.primary}>
            {actionLabel}
          </AppText>
          <Ionicons
            name="chevron-forward"
            size={ICON_SIZES.xs}
            color={COLORS.primary}
            style={styles.actionIcon}
          />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  textBlock: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  subtitle: {
    marginTop: 2,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
    paddingLeft: SPACING.sm,
  },
  actionIcon: {
    marginLeft: 2,
  },
});

export default AppSectionHeader;
