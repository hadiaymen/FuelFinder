import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { CampusLogo } from '../src/components/CampusLogo';
import { useAuth } from '../src/context/AuthContext';
import { Colors } from '../src/theme/colors';

export default function SplashScreen() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const pulse = useRef(new Animated.Value(0.65)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.65, duration: 750, useNativeDriver: true }),
      ])
    ).start();
  }, [pulse]);

  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => {
      if (!user) {
        router.replace('/(auth)/login');
      } else if (user.role === 'STUDENT' && user.studentProfile?.verificationStatus !== 'APPROVED') {
        router.replace('/(auth)/pending');
      } else {
        router.replace('/(app)');
      }
    }, 900);
    return () => clearTimeout(timer);
  }, [loading, user, router]);

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.center, { opacity: pulse }]}>
        <CampusLogo size={84} variant="dark" />
        <Text style={styles.brand}>CAMPUS FUEL</Text>
        <Text style={styles.tagline}>Fuel when you need it.</Text>
      </Animated.View>

      <View style={styles.footer}>
        <View style={styles.loaderTrack}>
          <Animated.View style={[styles.loaderFill, { opacity: pulse }]} />
        </View>
        <Text style={styles.modeText}>SIMULATED DEMO ENVIRONMENT</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.espresso,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  center: {
    alignItems: 'center',
    gap: 14,
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 3,
    color: Colors.cream,
    marginTop: 8,
  },
  tagline: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.taupe,
    letterSpacing: 0.4,
  },
  footer: {
    position: 'absolute',
    bottom: 52,
    alignItems: 'center',
    gap: 10,
  },
  loaderTrack: {
    width: 120,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.mocha,
    overflow: 'hidden',
  },
  loaderFill: {
    width: 64,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.cream,
  },
  modeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: Colors.taupe,
  },
});
