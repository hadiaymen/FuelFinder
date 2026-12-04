import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/theme/colors';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Student Profile</Text>

      <View style={styles.card}>
        <Text style={styles.name}>{user?.fullName || 'Student'}</Text>
        <Text style={styles.meta}>Mobile: {user?.phone}</Text>
        <Text style={styles.meta}>Institution: CUSAT — School of Engineering (SOE)</Text>
        <Text style={styles.meta}>Vehicle: {user?.studentProfile?.vehicleNumber || 'Not added'}</Text>

        <View style={styles.statusPill}>
          <Text style={styles.statusText}>
            Verification: {user?.studentProfile?.verificationStatus || 'APPROVED'}
          </Text>
        </View>
      </View>

      <Pressable
        style={styles.secondaryBtn}
        onPress={async () => {
          await logout();
          router.replace('/(auth)/login');
        }}
      >
        <Text style={styles.secondaryBtnText}>Sign Out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.espresso, padding: 20, gap: 14 },
  title: { fontSize: 24, fontWeight: '800', color: Colors.cream, marginTop: 8 },
  card: { backgroundColor: Colors.cream, borderRadius: 22, padding: 20, gap: 8 },
  name: { fontSize: 20, fontWeight: '800', color: Colors.espresso },
  meta: { fontSize: 13, color: Colors.mocha, fontWeight: '600' },
  statusPill: { alignSelf: 'flex-start', backgroundColor: Colors.taupe, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginTop: 6 },
  statusText: { fontSize: 11, fontWeight: '800', color: Colors.espresso },
  secondaryBtn: { backgroundColor: Colors.mocha, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  secondaryBtnText: { color: Colors.cream, fontSize: 14, fontWeight: '800' },
});
