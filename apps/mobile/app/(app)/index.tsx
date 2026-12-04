import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {
  MapPin,
  Navigation,
  Fuel,
  CreditCard,
  Banknote,
  ShieldAlert,
  KeyRound,
  CheckCircle2,
} from 'lucide-react-native';
import { apiRequest, PublicConfig } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';
import { CampusMap, CampusLocationItem } from '../../src/components/CampusMap';
import { CampusLogo } from '../../src/components/CampusLogo';
import { Colors, formatPaise } from '../../src/theme/colors';

interface OrderSummary {
  id: string;
  orderCode: string;
  deliveryPin: string;
  status: string;
  paymentMethod: 'UPI' | 'CASH';
  paymentStatus: string;
  cashCollectionStatus: string;
  totalAmountPaise: number;
  deliveryLocationName: string;
  isSimulated: boolean;
}

export default function HomeScreen() {
  const { token, user } = useAuth();
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);

  const [selectedQtyId, setSelectedQtyId] = useState<string | null>(null);
  const [selectedLoc, setSelectedLoc] = useState<CampusLocationItem | null>(null);
  const [outOfBoundsTest, setOutOfBoundsTest] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CASH'>('UPI');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<OrderSummary | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => `cf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    (async () => {
      try {
        const data = await apiRequest<PublicConfig>('/public/config');
        setConfig(data);
        if (data.quantities.length > 0) setSelectedQtyId(data.quantities[1]?.id || data.quantities[0].id);
        if (data.locations.length > 0) setSelectedLoc(data.locations[0]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load campus configuration');
      } finally {
        setLoadingConfig(false);
      }
    })();
  }, []);

  const selectedQty = useMemo(
    () => config?.quantities.find((q) => q.id === selectedQtyId) || null,
    [config, selectedQtyId]
  );

  const priceBreakdown = useMemo(() => {
    if (!selectedQty || !config?.priceConfig) return null;
    const subtotal = Math.round((selectedQty.quantityMl * config.priceConfig.pricePerLitrePaise) / 1000);
    const delivery = config.deliveryCharge?.chargePaise ?? 0;
    const fees = config.priceConfig.platformFeePaise ?? 0;
    const discount = config.priceConfig.promoDiscountPaise ?? 0;
    const total = Math.max(0, subtotal + delivery + fees - discount);
    return { subtotal, delivery, fees, discount, total };
  }, [selectedQty, config]);

  const handleConfirmOrder = async () => {
    if (!selectedQty || !config?.serviceArea) return;
    setError(null);
    setSubmitting(true);
    try {
      const lat = outOfBoundsTest ? 10.15 : selectedLoc?.latitude ?? config.serviceArea.centerLat;
      const lng = outOfBoundsTest ? 76.45 : selectedLoc?.longitude ?? config.serviceArea.centerLng;
      const locName = outOfBoundsTest ? 'Outside Campus Test Pin' : selectedLoc?.name || 'CUSAT SOE';

      const res = await apiRequest<{ order: OrderSummary }>(
        '/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            idempotencyKey,
            quantityOptionId: selectedQty.id,
            deliveryLocationId: outOfBoundsTest ? undefined : selectedLoc?.id,
            deliveryLocationName: locName,
            latitude: lat,
            longitude: lng,
            deliveryInstructions: instructions || undefined,
            paymentMethod,
          }),
        },
        token
      );
      setActiveOrder(res.order);
      setIdempotencyKey(`cf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateUpi = async (outcome: 'SUCCESS' | 'FAILED') => {
    if (!activeOrder) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ order: OrderSummary }>(
        '/payments/simulate-upi',
        {
          method: 'POST',
          body: JSON.stringify({ orderId: activeOrder.id, outcome }),
        },
        token
      );
      setActiveOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'UPI simulation failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingConfig) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={Colors.cream} />
        <Text style={styles.loadingText}>Loading CUSAT SOE Campus Map…</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Compact Top Header */}
      <View style={styles.topHeader}>
        <View style={styles.headerLeft}>
          <CampusLogo size={36} variant="dark" />
          <View>
            <Text style={styles.headerTitle}>CAMPUS FUEL</Text>
            <Text style={styles.headerSub}>CUSAT · SOE · {user?.fullName || 'Rider'}</Text>
          </View>
        </View>
        <View style={styles.modePill}>
          <Text style={styles.modePillText}>
            {config?.settings?.isLiveOperationsEnabled ? 'LIVE' : 'DEMO MODE'}
          </Text>
        </View>
      </View>

      {/* Uber-style Bright White & Cream Map Area */}
      <View style={styles.mapContainer}>
        <CampusMap
          locations={config?.locations || []}
          selectedLocationId={selectedLoc?.id || null}
          centerLat={config?.serviceArea?.centerLat ?? 10.0442}
          centerLng={config?.serviceArea?.centerLng ?? 76.3282}
          onSelectLocation={(loc) => {
            setOutOfBoundsTest(false);
            setSelectedLoc(loc);
            setError(null);
          }}
          outOfBoundsTest={outOfBoundsTest}
        />

        {/* Floating Current Location / Geofence Test Controls */}
        <View style={styles.mapControls}>
          <Pressable
            style={styles.mapCtrlBtn}
            onPress={() => {
              setOutOfBoundsTest(false);
              if (config?.locations[0]) setSelectedLoc(config.locations[0]);
              setError(null);
            }}
          >
            <Navigation size={15} color={Colors.espresso} />
            <Text style={styles.mapCtrlText}>Inside SOE</Text>
          </Pressable>
          <Pressable
            style={[styles.mapCtrlBtn, outOfBoundsTest && { backgroundColor: Colors.mocha }]}
            onPress={() => {
              setOutOfBoundsTest((v) => !v);
              setError(null);
            }}
          >
            <ShieldAlert size={15} color={outOfBoundsTest ? Colors.cream : Colors.espresso} />
            <Text style={[styles.mapCtrlText, outOfBoundsTest && { color: Colors.cream }]}>
              Test Outside Boundary
            </Text>
          </Pressable>
        </View>
      </View>

      {/* One-Handed Bottom Booking Sheet */}
      <ScrollView
        style={styles.sheet}
        contentContainerStyle={styles.sheetContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sheetHandle} />

        {activeOrder ? (
          /* Active Order Tracking + 4-Digit Delivery PIN Card */
          <View style={styles.trackingCard}>
            <View style={styles.trackingRow}>
              <Text style={styles.orderCode}>{activeOrder.orderCode}</Text>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>{activeOrder.status}</Text>
              </View>
            </View>

            <View style={styles.pinBox}>
              <KeyRound size={20} color={Colors.espresso} />
              <View style={{ flex: 1 }}>
                <Text style={styles.pinLabel}>4-DIGIT DELIVERY VERIFICATION PIN</Text>
                <Text style={styles.pinHint}>Share with admin only at fuel handoff</Text>
              </View>
              <Text style={styles.pinDigits}>{activeOrder.deliveryPin}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryMeta}>Location: {activeOrder.deliveryLocationName}</Text>
              <Text style={styles.summaryMeta}>
                {activeOrder.paymentMethod} · {activeOrder.paymentMethod === 'CASH' ? activeOrder.cashCollectionStatus : activeOrder.paymentStatus}
              </Text>
            </View>

            {activeOrder.paymentMethod === 'UPI' && activeOrder.paymentStatus === 'PAYMENT_PENDING' ? (
              <View style={styles.upiActions}>
                <Pressable style={styles.primaryBtn} onPress={() => handleSimulateUpi('SUCCESS')} disabled={submitting}>
                  <Text style={styles.primaryBtnText}>Simulate UPI Payment Success</Text>
                </Pressable>
                <Pressable style={styles.outlinedBtn} onPress={() => handleSimulateUpi('FAILED')} disabled={submitting}>
                  <Text style={styles.outlinedBtnText}>Simulate UPI Failure</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.confirmedRow}>
                <CheckCircle2 size={16} color={Colors.espresso} />
                <Text style={styles.confirmedText}>
                  {activeOrder.paymentMethod === 'CASH'
                    ? 'Cash Pending — Pay administrator on delivery'
                    : `Payment ${activeOrder.paymentStatus}`}
                </Text>
              </View>
            )}

            <Pressable style={styles.secondaryBtn} onPress={() => setActiveOrder(null)}>
              <Text style={styles.secondaryBtnText}>Place Another Order</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{error}</Text>
              </View>
            ) : null}

            {/* Campus Location Chips */}
            <Text style={styles.sectionLabel}>1. Delivery Location (CUSAT SOE)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {(config?.locations || []).map((loc) => {
                const selected = loc.id === selectedLoc?.id && !outOfBoundsTest;
                return (
                  <Pressable
                    key={loc.id}
                    onPress={() => {
                      setOutOfBoundsTest(false);
                      setSelectedLoc(loc);
                      setError(null);
                    }}
                    style={[styles.locChip, selected && styles.locChipSelected]}
                  >
                    <MapPin size={13} color={selected ? Colors.espresso : Colors.mocha} />
                    <Text style={[styles.locChipText, selected && { color: Colors.espresso }]}>
                      {loc.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <TextInput
              value={instructions}
              onChangeText={setInstructions}
              placeholder="Optional instructions (e.g., near black Activa at gate)"
              placeholderTextColor={Colors.taupe}
              style={styles.instrInput}
            />

            {/* Petrol Quantity Selection (0.5L, 1L, 1.5L, 2L) */}
            <Text style={styles.sectionLabel}>2. Select Petrol Quantity</Text>
            <View style={styles.qtyGrid}>
              {(config?.quantities || []).map((q) => {
                const selected = q.id === selectedQtyId;
                const estPaise = config?.priceConfig
                  ? Math.round((q.quantityMl * config.priceConfig.pricePerLitrePaise) / 1000)
                  : 0;
                return (
                  <Pressable
                    key={q.id}
                    onPress={() => setSelectedQtyId(q.id)}
                    style={[styles.qtyCard, selected && styles.qtyCardSelected]}
                  >
                    <View style={styles.qtyTop}>
                      <Fuel size={15} color={selected ? Colors.cream : Colors.espresso} />
                      {selected ? <View style={styles.taupeDot} /> : null}
                    </View>
                    <Text style={[styles.qtyLabel, selected && { color: Colors.cream }]}>{q.label}</Text>
                    <Text style={[styles.qtyPrice, selected && { color: Colors.taupe }]}>
                      {formatPaise(estPaise)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Payment Method Selection: UPI vs CASH */}
            <Text style={styles.sectionLabel}>3. Payment Method</Text>
            <View style={styles.payRow}>
              <Pressable
                style={[styles.payCard, paymentMethod === 'UPI' && styles.payCardSelected]}
                onPress={() => setPaymentMethod('UPI')}
              >
                <CreditCard size={16} color={paymentMethod === 'UPI' ? Colors.cream : Colors.espresso} />
                <View>
                  <Text style={[styles.payTitle, paymentMethod === 'UPI' && { color: Colors.cream }]}>
                    UPI (Test Mode)
                  </Text>
                  <Text style={[styles.paySub, paymentMethod === 'UPI' && { color: Colors.taupe }]}>
                    Razorpay Verified
                  </Text>
                </View>
              </Pressable>

              <Pressable
                style={[styles.payCard, paymentMethod === 'CASH' && styles.payCardSelected]}
                onPress={() => setPaymentMethod('CASH')}
              >
                <Banknote size={16} color={paymentMethod === 'CASH' ? Colors.cream : Colors.espresso} />
                <View>
                  <Text style={[styles.payTitle, paymentMethod === 'CASH' && { color: Colors.cream }]}>
                    Cash
                  </Text>
                  <Text style={[styles.paySub, paymentMethod === 'CASH' && { color: Colors.taupe }]}>
                    Pay Admin on Delivery
                  </Text>
                </View>
              </Pressable>
            </View>

            {/* Price Breakdown & Confirm */}
            {priceBreakdown ? (
              <View style={styles.totalBox}>
                <View style={styles.totalLine}>
                  <Text style={styles.totalLabel}>Petrol Subtotal</Text>
                  <Text style={styles.totalValue}>{formatPaise(priceBreakdown.subtotal)}</Text>
                </View>
                <View style={styles.totalLine}>
                  <Text style={styles.totalLabel}>Delivery Charge</Text>
                  <Text style={styles.totalValue}>{formatPaise(priceBreakdown.delivery)}</Text>
                </View>
                <View style={[styles.totalLine, styles.totalFinal]}>
                  <Text style={styles.totalFinalLabel}>Total Payable</Text>
                  <Text style={styles.totalFinalValue}>{formatPaise(priceBreakdown.total)}</Text>
                </View>
              </View>
            ) : null}

            <Pressable
              style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.9 }]}
              onPress={handleConfirmOrder}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={Colors.cream} />
              ) : (
                <Text style={styles.primaryBtnText}>
                  Confirm Order · {priceBreakdown ? formatPaise(priceBreakdown.total) : ''}
                </Text>
              )}
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.espresso },
  loadingScreen: { flex: 1, backgroundColor: Colors.espresso, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: Colors.cream, fontSize: 13, fontWeight: '600' },
  topHeader: {
    paddingTop: 14,
    paddingBottom: 10,
    paddingHorizontal: 16,
    backgroundColor: Colors.espresso,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { color: Colors.cream, fontSize: 15, fontWeight: '800', letterSpacing: 1.4 },
  headerSub: { color: Colors.taupe, fontSize: 11, fontWeight: '600' },
  modePill: {
    backgroundColor: Colors.mocha,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.taupe,
  },
  modePillText: { color: Colors.cream, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  mapContainer: { height: 230, position: 'relative', borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' },
  mapControls: { position: 'absolute', bottom: 10, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  mapCtrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.cream,
    borderWidth: 1,
    borderColor: Colors.warmGrey,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  mapCtrlText: { fontSize: 11, fontWeight: '700', color: Colors.espresso },
  sheet: {
    flex: 1,
    backgroundColor: Colors.cream,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -12,
  },
  sheetContent: { padding: 18, paddingBottom: 110 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.warmGrey, alignSelf: 'center', marginBottom: 14 },
  sectionLabel: { fontSize: 12, fontWeight: '800', color: Colors.espresso, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, marginTop: 6 },
  chipRow: { marginBottom: 10 },
  locChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.warmGrey,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
  },
  locChipSelected: { backgroundColor: Colors.taupe, borderColor: Colors.espresso },
  locChipText: { fontSize: 12, fontWeight: '700', color: Colors.espresso },
  instrInput: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.warmGrey,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: Colors.espresso,
    marginBottom: 10,
  },
  qtyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  qtyCard: {
    width: '48.5%',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.warmGrey,
    borderRadius: 16,
    padding: 12,
  },
  qtyCardSelected: { backgroundColor: Colors.mocha, borderColor: Colors.espresso },
  qtyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  taupeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.taupe },
  qtyLabel: { fontSize: 15, fontWeight: '800', color: Colors.espresso },
  qtyPrice: { fontSize: 13, fontWeight: '700', color: Colors.mocha, marginTop: 2 },
  payRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  payCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.warmGrey,
    borderRadius: 14,
    padding: 11,
  },
  payCardSelected: { backgroundColor: Colors.espresso, borderColor: Colors.espresso },
  payTitle: { fontSize: 13, fontWeight: '800', color: Colors.espresso },
  paySub: { fontSize: 10, fontWeight: '600', color: Colors.mocha },
  totalBox: { backgroundColor: Colors.white, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: Colors.warmGrey, marginBottom: 12, gap: 4 },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between' },
  totalLabel: { fontSize: 12, color: Colors.mocha, fontWeight: '600' },
  totalValue: { fontSize: 12, color: Colors.espresso, fontWeight: '700' },
  totalFinal: { borderTopWidth: 1, borderTopColor: Colors.warmGrey, paddingTop: 6, marginTop: 4 },
  totalFinalLabel: { fontSize: 14, fontWeight: '800', color: Colors.espresso },
  totalFinalValue: { fontSize: 15, fontWeight: '800', color: Colors.espresso },
  primaryBtn: { backgroundColor: Colors.espresso, borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  primaryBtnText: { color: Colors.cream, fontSize: 14, fontWeight: '800' },
  secondaryBtn: { backgroundColor: Colors.mocha, borderRadius: 14, paddingVertical: 13, alignItems: 'center', marginTop: 10 },
  secondaryBtnText: { color: Colors.cream, fontSize: 13, fontWeight: '700' },
  outlinedBtn: { borderWidth: 1.5, borderColor: Colors.espresso, borderRadius: 14, paddingVertical: 12, alignItems: 'center', marginTop: 8 },
  outlinedBtnText: { color: Colors.espresso, fontSize: 13, fontWeight: '700' },
  errorBanner: { backgroundColor: Colors.mocha, borderRadius: 12, padding: 12, marginBottom: 12 },
  errorBannerText: { color: Colors.cream, fontSize: 12, fontWeight: '700' },
  trackingCard: { backgroundColor: Colors.white, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: Colors.warmGrey, gap: 12 },
  trackingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderCode: { fontSize: 18, fontWeight: '800', color: Colors.espresso },
  statusBadge: { backgroundColor: Colors.taupe, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  statusBadgeText: { fontSize: 11, fontWeight: '800', color: Colors.espresso },
  pinBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.cream,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.taupe,
  },
  pinLabel: { fontSize: 10, fontWeight: '800', color: Colors.espresso, letterSpacing: 0.6 },
  pinHint: { fontSize: 11, color: Colors.mocha },
  pinDigits: { fontSize: 22, fontWeight: '800', color: Colors.espresso, letterSpacing: 3 },
  summaryRow: { gap: 3 },
  summaryMeta: { fontSize: 12, color: Colors.mocha, fontWeight: '600' },
  upiActions: { gap: 4 },
  confirmedRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  confirmedText: { fontSize: 12, fontWeight: '700', color: Colors.espresso },
});
