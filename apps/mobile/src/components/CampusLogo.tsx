import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../theme/colors';

interface CampusLogoProps {
  size?: number;
  variant?: 'dark' | 'light';
}

export const CampusLogo: React.FC<CampusLogoProps> = ({ size = 56, variant = 'dark' }) => {
  const bg = variant === 'dark' ? Colors.espresso : Colors.cream;
  const outer = variant === 'dark' ? Colors.cream : Colors.espresso;
  const accent = Colors.mocha;
  const dot = Colors.taupe;

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          backgroundColor: bg,
          borderColor: variant === 'dark' ? Colors.mocha : Colors.warmGrey,
        },
      ]}
    >
      <View
        style={[
          styles.triangleOuter,
          {
            borderBottomColor: outer,
            borderBottomWidth: size * 0.48,
            borderLeftWidth: size * 0.28,
            borderRightWidth: size * 0.28,
          },
        ]}
      />
      <View
        style={[
          styles.triangleInner,
          {
            borderBottomColor: accent,
            borderBottomWidth: size * 0.24,
            borderLeftWidth: size * 0.14,
            borderRightWidth: size * 0.14,
            bottom: size * 0.24,
          },
        ]}
      />
      <View
        style={[
          styles.pinDot,
          {
            backgroundColor: dot,
            width: Math.max(5, size * 0.11),
            height: Math.max(5, size * 0.11),
            borderRadius: size * 0.1,
            top: size * 0.23,
          },
        ]}
      />
    </View>
  );
};

export const BrandWordmark: React.FC<{ dark?: boolean }> = ({ dark = false }) => (
  <View style={styles.wordmarkRow}>
    <Text style={[styles.wordmark, { color: dark ? Colors.cream : Colors.espresso }]}>
      CAMPUS FUEL
    </Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    position: 'relative',
    overflow: 'hidden',
  },
  triangleOuter: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  triangleInner: {
    position: 'absolute',
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  pinDot: {
    position: 'absolute',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
});
