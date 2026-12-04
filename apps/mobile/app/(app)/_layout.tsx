import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Animated, Platform } from 'react-native';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { Fuel, Clock, User } from 'lucide-react-native';
import { Colors } from '../../src/theme/colors';

const TAB_ITEMS = [
  { name: 'index', route: '/(app)', label: 'Order', Icon: Fuel },
  { name: 'history', route: '/(app)/history', label: 'Orders', Icon: Clock },
  { name: 'profile', route: '/(app)/profile', label: 'Profile', Icon: User },
] as const;

function LiquidGlassTabBar() {
  const pathname = usePathname();
  const router = useRouter();

  const activeIndex = pathname.includes('history') ? 1 : pathname.includes('profile') ? 2 : 0;
  const capsuleX = useRef(new Animated.Value(activeIndex)).current;
  const stretch = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(capsuleX, {
        toValue: activeIndex,
        useNativeDriver: false,
        damping: 16,
        stiffness: 180,
        mass: 0.85,
      }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: 1.08, duration: 110, useNativeDriver: false }),
        Animated.spring(stretch, { toValue: 1, useNativeDriver: false, damping: 14, stiffness: 200 }),
      ]),
    ]).start();
  }, [activeIndex, capsuleX, stretch]);

  const translatePercent = capsuleX.interpolate({
    inputRange: [0, 1, 2],
    outputRange: ['0%', '100%', '200%'],
  });

  return (
    <View style={styles.pillOuter} pointerEvents="box-none">
      <View style={styles.glassPill}>
        {/* Top subtle white/cream glass reflection */}
        <View style={styles.glassReflection} pointerEvents="none" />

        {/* Sliding Taupe liquid capsule */}
        <View style={styles.track}>
          <Animated.View
            style={[
              styles.activeCapsule,
              {
                left: translatePercent,
                transform: [{ scaleX: stretch }],
              },
            ]}
          />
        </View>

        {TAB_ITEMS.map((item, idx) => {
          const isActive = idx === activeIndex;
          const Icon = item.Icon;
          return (
            <Pressable
              key={item.name}
              style={styles.tabBtn}
              onPress={() => router.replace(item.route)}
            >
              <Icon size={19} color={isActive ? Colors.espresso : Colors.cream} strokeWidth={2.3} />
              <Text style={[styles.tabLabel, { color: isActive ? Colors.espresso : Colors.cream }]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function AppTabLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={() => <LiquidGlassTabBar />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  pillOuter: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  glassPill: {
    width: '100%',
    maxWidth: 400,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.glassDark,
    borderWidth: 1,
    borderColor: Colors.glassBorderCream,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    position: 'relative',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' } as object)
      : {}),
    shadowColor: Colors.espresso,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  glassReflection: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 1,
    backgroundColor: Colors.glassBorderLight,
  },
  track: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    left: 5,
    right: 5,
    flexDirection: 'row',
  },
  activeCapsule: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '33.333%',
    borderRadius: 27,
    backgroundColor: Colors.taupe,
    borderWidth: 1,
    borderColor: Colors.glassBorderLight,
  },
  tabBtn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    zIndex: 2,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
