import React from 'react';
import { View } from 'react-native';

/**
 * Clean white screen layout container.
 */
const GlassBackground = ({ children, className = '' }) => {
  return (
    <View className={`flex-1 bg-white ${className}`}>
      {children}
    </View>
  );
};

export default GlassBackground;
