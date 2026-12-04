import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  Image,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Download, ExternalLink, Copy, Check, FileText, Smartphone } from 'lucide-react-native';
import { API_BASE_URL } from '../src/api/client';
import { CampusLogo } from '../src/components/CampusLogo';
import { Colors, PRODUCTION_URL } from '../src/theme/colors';

export default function DownloadLandingPage() {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<{ prompt: () => Promise<void> } | null>(null);
  const [installMessage, setInstallMessage] = useState<string | null>(null);

  const qrPngUrl = `${API_BASE_URL}/public/qr/png`;
  const qrSvgUrl = `${API_BASE_URL}/public/qr/svg`;
  const qrPdfUrl = `${API_BASE_URL}/public/qr/pdf`;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallAndroid = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      setDeferredPrompt(null);
      setInstallMessage('Installation prompt opened.');
      return;
    }
    setInstallMessage(
      'In Chrome on Android: tap the 3-dot menu (⋮) → "Add to Home screen" / "Install app". To build a standalone signed APK, run: npx eas build -p android --profile preview'
    );
  };

  const handleCopyUrl = async () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(PRODUCTION_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <CampusLogo size={42} variant="dark" />
        <View>
          <Text style={styles.brand}>CAMPUS FUEL</Text>
          <Text style={styles.subBrand}>CUSAT · School of Engineering</Text>
        </View>
      </View>

      {/* Main Hero */}
      <View style={styles.hero}>
        <Text style={styles.headline}>Fuel when you need it.</Text>
        <Text style={styles.supporting}>
          Order petrol directly to authorised locations within CUSAT School of Engineering.
        </Text>
      </View>

      {/* Centre Cream QR Card */}
      <View style={styles.qrCard}>
        <CampusLogo size={48} variant="light" />
        <Text style={styles.scanHeading}>SCAN TO GET FUEL</Text>
        <Text style={styles.scanSub}>Your campus fuel, just a scan away.</Text>

        <View style={styles.qrFrame}>
          <Image
            source={{ uri: qrPngUrl }}
            style={styles.qrImage}
            resizeMode="contain"
            accessibilityLabel="QR code to open CAMPUS FUEL"
          />
        </View>

        <Text style={styles.scanCaption}>Scan using your phone camera.</Text>
        <Text style={styles.urlBadge}>{PRODUCTION_URL}</Text>
      </View>

      {/* Primary Action Buttons */}
      <View style={styles.actions}>
        <Pressable style={styles.primaryBtn} onPress={handleInstallAndroid}>
          <Smartphone size={18} color={Colors.espresso} />
          <Text style={styles.primaryBtnText}>Download Android App</Text>
        </Pressable>

        <Pressable style={styles.secondaryBtn} onPress={() => router.replace('/')}>
          <ExternalLink size={18} color={Colors.cream} />
          <Text style={styles.secondaryBtnText}>Open CAMPUS FUEL</Text>
        </Pressable>
      </View>

      {installMessage ? (
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>{installMessage}</Text>
        </View>
      ) : null}

      {/* Installation Guide */}
      <View style={styles.guideCard}>
        <Text style={styles.guideTitle}>Android Installation Guide</Text>
        {[
          '1. Scan the QR code.',
          '2. Open the CAMPUS FUEL page.',
          '3. Install the application.',
          '4. Sign in using your verified student account.',
        ].map((step) => (
          <Text key={step} style={styles.guideStep}>
            {step}
          </Text>
        ))}
      </View>

      {/* Admin QR Download Options */}
      <View style={styles.adminCard}>
        <Text style={styles.adminTitle}>Notice Board & Print Distribution</Text>
        <View style={styles.adminGrid}>
          <Pressable style={styles.adminBtn} onPress={() => Linking.openURL(qrPngUrl)}>
            <Download size={14} color={Colors.cream} />
            <Text style={styles.adminBtnText}>QR PNG</Text>
          </Pressable>
          <Pressable style={styles.adminBtn} onPress={() => Linking.openURL(qrSvgUrl)}>
            <Download size={14} color={Colors.cream} />
            <Text style={styles.adminBtnText}>QR SVG</Text>
          </Pressable>
          <Pressable style={styles.adminBtn} onPress={() => Linking.openURL(qrPdfUrl)}>
            <FileText size={14} color={Colors.cream} />
            <Text style={styles.adminBtnText}>Poster PDF</Text>
          </Pressable>
          <Pressable style={styles.adminBtn} onPress={handleCopyUrl}>
            {copied ? <Check size={14} color={Colors.cream} /> : <Copy size={14} color={Colors.cream} />}
            <Text style={styles.adminBtnText}>{copied ? 'Copied' : 'Copy URL'}</Text>
          </Pressable>
        </View>
      </View>

      {/* Footer */}
      <Text style={styles.footer}>Exclusively for verified CUSAT SOE students.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.espresso },
  container: { alignItems: 'center', padding: 24, paddingBottom: 48, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  brand: { fontSize: 18, fontWeight: '800', letterSpacing: 1.6, color: Colors.cream },
  subBrand: { fontSize: 11, fontWeight: '600', color: Colors.taupe },
  hero: { alignItems: 'center', gap: 6, maxWidth: 420 },
  headline: { fontSize: 28, fontWeight: '800', color: Colors.cream, textAlign: 'center' },
  supporting: { fontSize: 14, color: Colors.taupe, textAlign: 'center', lineHeight: 20 },
  qrCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.cream,
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    shadowColor: Colors.darkSurfaceContainerLow,
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
  },
  scanHeading: { fontSize: 16, fontWeight: '800', letterSpacing: 1.4, color: Colors.espresso, marginTop: 4 },
  scanSub: { fontSize: 12, fontWeight: '600', color: Colors.mocha },
  qrFrame: {
    width: 224,
    height: 224,
    borderRadius: 16,
    backgroundColor: Colors.cream,
    padding: 6,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: Colors.warmGrey,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: { width: 210, height: 210 },
  scanCaption: { fontSize: 13, fontWeight: '700', color: Colors.espresso },
  urlBadge: { fontSize: 11, fontWeight: '700', color: Colors.mocha, letterSpacing: 0.3 },
  actions: { width: '100%', maxWidth: 360, gap: 10 },
  primaryBtn: {
    backgroundColor: Colors.cream,
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800', color: Colors.espresso },
  secondaryBtn: {
    backgroundColor: Colors.mocha,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700', color: Colors.cream },
  noticeBox: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.darkSurfaceContainer,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.taupe,
    padding: 14,
  },
  noticeText: { fontSize: 12, color: Colors.cream, lineHeight: 18 },
  guideCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.darkSurfaceContainer,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(110, 71, 59, 0.45)',
    padding: 16,
    gap: 6,
  },
  guideTitle: { fontSize: 14, fontWeight: '800', color: Colors.cream, marginBottom: 4 },
  guideStep: { fontSize: 13, color: Colors.taupe, fontWeight: '500' },
  adminCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.darkSurfaceContainer,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(167, 141, 120, 0.3)',
    padding: 16,
    gap: 10,
  },
  adminTitle: { fontSize: 13, fontWeight: '800', color: Colors.cream },
  adminGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  adminBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.mocha,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  adminBtnText: { fontSize: 12, fontWeight: '700', color: Colors.cream },
  footer: { fontSize: 12, fontWeight: '600', color: Colors.taupe, textAlign: 'center', marginTop: 4 },
});
