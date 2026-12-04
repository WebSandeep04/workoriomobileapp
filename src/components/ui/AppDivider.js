import React from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS, BORDER_WIDTH } from '../../theme';

/**
 * Consistent horizontal separator.
 */
const AppDivider = ({
  spacing = 0,
  color = COLORS.divider,
  thickness = BORDER_WIDTH.hairline,
  style,
}) => {
  return (
    <View
      style={[
        styles.base,
        {
          backgroundColor: color,
          height: thickness,
          marginVertical: spacing,
        },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  base: {
    width: '100%',
  },
});

export default AppDivider;
