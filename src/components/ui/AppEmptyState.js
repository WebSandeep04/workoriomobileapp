import React from 'react';
import { View, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS, SPACING, RADIUS, BORDER_WIDTH } from '../../theme';
import AppText from './AppText';
import AppButton from './AppButton';

/**
 * Consistent empty-state presentation for lists and search results.
 */
const AppEmptyState = ({
  icon = 'folder-open-outline',
  title = 'No data found',
  description,
  actionLabel,
  onAction,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={28} color={COLORS.primary} />
      </View>
      <AppText variant="cardTitle" align="center" style={styles.title}>
        {title}
      </AppText>
      {description ? (
        <AppText variant="description" align="center" style={styles.description}>
          {description}
        </AppText>
      ) : null}
      {actionLabel && onAction ? (
        <AppButton
          title={actionLabel}
          variant="secondary"
          size="sm"
          onPress={onAction}
          style={styles.actionBtn}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: BORDER_WIDTH.hairline,
    borderColor: COLORS.border,
    padding: SPACING.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.primaryLight,
    borderWidth: BORDER_WIDTH.hairline,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    marginBottom: SPACING.xs,
  },
  description: {
    maxWidth: 260,
  },
  actionBtn: {
    marginTop: SPACING.lg,
  },
});

export default AppEmptyState;
