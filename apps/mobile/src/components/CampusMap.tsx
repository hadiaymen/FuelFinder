import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { Colors } from '../theme/colors';

export interface CampusLocationItem {
  id: string;
  name: string;
  description: string | null;
  latitude: number;
  longitude: number;
}

interface CampusMapProps {
  locations: CampusLocationItem[];
  selectedLocationId: string | null;
  centerLat: number;
  centerLng: number;
  onSelectLocation: (loc: CampusLocationItem) => void;
  outOfBoundsTest: boolean;
}

/**
 * Clean, bright White + Cream campus map following the strict Earthy Luxury Map Design:
 * - Background: #FFFFFF / #E1D4C2
 * - Primary Roads: #E1D4C2, Secondary Roads: #BEB5A9
 * - Map labels & pins: #291C0E with #FFFFFF outline
 * - Selected pin & route: #6E473B
 * - Current location indicator: Espresso center with Taupe outer halo
 */
export const CampusMap: React.FC<CampusMapProps> = ({
  locations,
  selectedLocationId,
  centerLat,
  centerLng,
  onSelectLocation,
  outOfBoundsTest,
}) => {
  // Project lat/lng around CUSAT SOE center onto clean percentage coordinates
  const project = (lat: number, lng: number) => {
    const dx = (lng - centerLng) / 0.0045;
    const dy = (centerLat - lat) / 0.0045;
    const leftPct = Math.max(12, Math.min(86, 50 + dx * 42));
    const topPct = Math.max(16, Math.min(72, 42 + dy * 42));
    return { leftPct, topPct };
  };

  return (
    <View style={styles.mapCanvas}>
      {/* Cream Campus Park / SOE Zone Blocks */}
      <View style={styles.campusZoneA} />
      <View style={styles.campusZoneB} />

      {/* Main Roads (#E1D4C2) */}
      <View style={[styles.mainRoadH, { top: '38%' }]} />
      <View style={[styles.mainRoadV, { left: '48%' }]} />

      {/* Secondary Roads (#BEB5A9) */}
      <View style={[styles.secRoadH, { top: '22%' }]} />
      <View style={[styles.secRoadH, { top: '58%' }]} />
      <View style={[styles.secRoadV, { left: '26%' }]} />
      <View style={[styles.secRoadV, { left: '72%' }]} />

      {/* Campus Geofence Ring */}
      <View style={styles.geofenceRing} />

      {/* Map Watermark Label */}
      <Text style={styles.zoneLabel}>CUSAT · SCHOOL OF ENGINEERING</Text>

      {/* Current Location Indicator (Espresso centre + Taupe outer halo) */}
      <View style={[styles.currentHalo, { left: '48%', top: '42%' }]}>
        <View style={styles.currentCore} />
      </View>

      {/* Campus Delivery Pins */}
      {locations.map((loc) => {
        const { leftPct, topPct } = project(loc.latitude, loc.longitude);
        const isSelected = loc.id === selectedLocationId && !outOfBoundsTest;

        return (
          <Pressable
            key={loc.id}
            onPress={() => onSelectLocation(loc)}
            style={[
              styles.pinWrap,
              {
                left: `${leftPct}%`,
                top: `${topPct}%`,
                zIndex: isSelected ? 20 : 10,
              },
            ]}
          >
            <View
              style={[
                styles.pinCircle,
                {
                  backgroundColor: isSelected ? Colors.mocha : Colors.espresso,
                  transform: [{ scale: isSelected ? 1.15 : 1 }],
                },
              ]}
            >
              <MapPin size={14} color={Colors.cream} />
            </View>
            <View style={[styles.pinLabelPill, isSelected && styles.pinLabelSelected]}>
              <Text
                style={[styles.pinLabelText, isSelected && { color: Colors.cream }]}
                numberOfLines={1}
              >
                {loc.name}
              </Text>
            </View>
          </Pressable>
        );
      })}

      {/* Out-of-boundary marker when testing geofence rejection */}
      {outOfBoundsTest ? (
        <View style={[styles.pinWrap, { left: '84%', top: '14%', zIndex: 25 }]}>
          <View style={[styles.pinCircle, { backgroundColor: Colors.mocha }]}>
            <MapPin size={14} color={Colors.cream} />
          </View>
          <View style={[styles.pinLabelPill, { backgroundColor: Colors.mocha }]}>
            <Text style={[styles.pinLabelText, { color: Colors.cream }]}>Outside CUSAT</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  mapCanvas: {
    flex: 1,
    backgroundColor: Colors.white,
    position: 'relative',
    overflow: 'hidden',
  },
  campusZoneA: {
    position: 'absolute',
    left: '14%',
    top: '18%',
    width: '32%',
    height: '24%',
    borderRadius: 20,
    backgroundColor: 'rgba(225, 212, 194, 0.35)',
  },
  campusZoneB: {
    position: 'absolute',
    right: '12%',
    top: '42%',
    width: '30%',
    height: '22%',
    borderRadius: 20,
    backgroundColor: 'rgba(225, 212, 194, 0.28)',
  },
  mainRoadH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 12,
    backgroundColor: Colors.cream,
  },
  mainRoadV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 12,
    backgroundColor: Colors.cream,
  },
  secRoadH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: Colors.warmGrey,
    opacity: 0.45,
  },
  secRoadV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 5,
    backgroundColor: Colors.warmGrey,
    opacity: 0.45,
  },
  geofenceRing: {
    position: 'absolute',
    left: '10%',
    top: '12%',
    width: '80%',
    height: '62%',
    borderRadius: 999,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.taupe,
    opacity: 0.55,
  },
  zoneLabel: {
    position: 'absolute',
    top: '46%',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.8,
    color: Colors.espresso,
    opacity: 0.35,
  },
  currentHalo: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(167, 141, 120, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -14,
    marginTop: -14,
    zIndex: 15,
  },
  currentCore: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.espresso,
    borderWidth: 2,
    borderColor: Colors.white,
  },
  pinWrap: {
    position: 'absolute',
    alignItems: 'center',
    marginLeft: -40,
    marginTop: -22,
    width: 84,
  },
  pinCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2.5,
    borderColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.espresso,
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 4,
  },
  pinLabelPill: {
    marginTop: 3,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.warmGrey,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  pinLabelSelected: {
    backgroundColor: Colors.mocha,
    borderColor: Colors.mocha,
  },
  pinLabelText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.espresso,
  },
});
