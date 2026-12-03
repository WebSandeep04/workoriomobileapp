import React from 'react';
import { Text } from 'react-native';
import { TYPOGRAPHY } from '../../theme';

/**
 * Consistent typography primitive backed by Nexora design tokens.
 * Variants: screenTitle, sectionHeading, cardTitle, body, bodyMedium,
 * description, label, button, meta, kpiValue.
 */
const AppText = ({
  variant = 'body',
  color,
  align,
  style,
  children,
  ...rest
}) => {
  const variantStyle = TYPOGRAPHY[variant] || TYPOGRAPHY.body;

  return (
    <Text
      style={[
        variantStyle,
        color ? { color } : null,
        align ? { textAlign: align } : null,
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
};

export default AppText;
