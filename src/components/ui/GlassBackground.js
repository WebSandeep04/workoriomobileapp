import React from 'react';
import { View } from 'react-native';

/**
 * Pastel Glassmorphism background mesh matching the Workorio Nexora mobile design.
 */
const GlassBackground = ({ children, className = '' }) => {
  return (
    <View className={`flex-1 bg-[#EEF4FF] ${className}`}>
      <View className="absolute inset-0 overflow-hidden" pointerEvents="none">
        <View className="absolute -top-12 -left-20 w-80 h-80 rounded-full bg-blue-400/20" />
        <View className="absolute top-16 -right-24 w-72 h-72 rounded-full bg-purple-400/20" />
        <View className="absolute top-72 left-10 w-64 h-64 rounded-full bg-cyan-300/15" />
        <View className="absolute bottom-10 -left-16 w-80 h-80 rounded-full bg-sky-300/20" />
        <View className="absolute -bottom-16 -right-16 w-72 h-72 rounded-full bg-violet-300/15" />
      </View>
      {children}
    </View>
  );
};

export default GlassBackground;
