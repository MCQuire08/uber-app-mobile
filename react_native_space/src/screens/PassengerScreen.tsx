import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { TripStatus, type LatLng, type TripRequest } from '../types/trip.types';
import { CONFIG } from '../config/constants';
import { useWebSocketContext } from '../contexts/WebSocketContext';
import { useTripContext } from '../contexts/TripContext';
import { useLocation } from '../hooks/useLocation';
import { formatCoordinate, calculateDistance } from '../utils/mapHelpers';
import { MapViewWrapper, MapMarker, MapPolyline } from '../components/MapViewWrapper';
import { ConnectionStatus } from '../components/ConnectionStatus';
import { StatusPill } from '../components/StatusPill';
import { AnimatedButton } from '../components/AnimatedButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export function PassengerScreen() {
  const insets = useSafeAreaInsets();
  const { connected, connect } = useWebSocketContext();
  const {
    passengerTripStatus,
    passengerTrip,
    driverLocation,
    requestTrip,
    cancelTrip,
    resetTrip,
  } = useTripContext();
  const { location, loading: locationLoading } = useLocation();

  const [destination, setDestination] = useState<LatLng | null>(null);
  const [requesting, setRequesting] = useState(false);
  const cardSlideAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Animated driver marker position
  const driverAnimLat = useRef(new Animated.Value(0)).current;
  const driverAnimLng = useRef(new Animated.Value(0)).current;

  // Card slide animation
  useEffect(() => {
    Animated.spring(cardSlideAnim, {
      toValue: 1,
      damping: 15,
      stiffness: 150,
      useNativeDriver: true,
    }).start();
  }, [cardSlideAnim]);

  // Pulse animation for REQUESTED state
  useEffect(() => {
    if (passengerTripStatus === TripStatus.REQUESTED) {
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.9, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ]),
      );
      animation.start();
      return () => animation.stop();
    }
  }, [passengerTripStatus, pulseAnim]);

  // Animate driver marker
  useEffect(() => {
    if (driverLocation) {
      Animated.parallel([
        Animated.timing(driverAnimLat, {
          toValue: driverLocation.latitude,
          duration: CONFIG.MARKER_ANIMATION_DURATION,
          useNativeDriver: false,
        }),
        Animated.timing(driverAnimLng, {
          toValue: driverLocation.longitude,
          duration: CONFIG.MARKER_ANIMATION_DURATION,
          useNativeDriver: false,
        }),
      ]).start();
    }
  }, [driverLocation, driverAnimLat, driverAnimLng]);

  const handleMapLongPress = useCallback(
    (e: { nativeEvent: { coordinate: { latitude: number; longitude: number } } }) => {
      if (passengerTripStatus !== TripStatus.IDLE) return;
      const coord = e?.nativeEvent?.coordinate;
      if (coord) {
        setDestination({ latitude: coord.latitude, longitude: coord.longitude });
      }
    },
    [passengerTripStatus],
  );

  const handleRequestTrip = useCallback(() => {
    if (!location || !destination) return;
    setRequesting(true);
    const req: TripRequest = {
      passengerId: CONFIG.MOCK_PASSENGER_ID,
      originLat: location.latitude,
      originLng: location.longitude,
      destinationLat: destination.latitude,
      destinationLng: destination.longitude,
    };
    requestTrip(req);
    setTimeout(() => setRequesting(false), 1000);
  }, [location, destination, requestTrip]);

  const handleCancel = useCallback(() => {
    cancelTrip();
    setDestination(null);
    setRequesting(false);
  }, [cancelTrip]);

  const handleDone = useCallback(() => {
    resetTrip();
    setDestination(null);
    setRequesting(false);
  }, [resetTrip]);

  const clearDestination = useCallback(() => {
    setDestination(null);
  }, []);

  const mapRegion = location
    ? {
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      }
    : {
        latitude: 9.9281,
        longitude: -84.0907,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };

  const renderBottomCard = () => {
    const translateY = cardSlideAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [300, 0],
    });

    return (
      <Animated.View
        style={[
          styles.bottomCard,
          {
            paddingBottom: insets.bottom + 16,
            transform: [{ translateY }],
            opacity: passengerTripStatus === TripStatus.REQUESTED ? pulseAnim : 1,
          },
        ]}
      >
        {passengerTripStatus === TripStatus.IDLE && renderIdleCard()}
        {passengerTripStatus === TripStatus.REQUESTED && renderRequestedCard()}
        {passengerTripStatus === TripStatus.ACCEPTED && renderAcceptedCard()}
        {passengerTripStatus === TripStatus.IN_PROGRESS && renderInProgressCard()}
        {passengerTripStatus === TripStatus.COMPLETED && renderCompletedCard()}
      </Animated.View>
    );
  };

  const renderIdleCard = () => (
    <>
      <Text style={styles.cardTitle}>Where to?</Text>
      {destination ? (
        <View style={styles.destinationRow}>
          <MaterialCommunityIcons name="map-marker" size={20} color={COLORS.error} />
          <Text style={styles.coordText} numberOfLines={1}>
            {formatCoordinate(destination.latitude, destination.longitude)}
          </Text>
          <AnimatedButton
            title="✕"
            onPress={clearDestination}
            backgroundColor="transparent"
            textColor={COLORS.textTertiary}
            style={styles.clearBtn}
            textStyle={{ fontSize: 18 }}
          />
        </View>
      ) : (
        <Text style={styles.hintText}>Long-press on the map to set destination</Text>
      )}
      <View style={styles.originRow}>
        <View style={styles.blueDot} />
        <Text style={styles.originText}>Current Location</Text>
      </View>
      <AnimatedButton
        title="Request Trip"
        onPress={handleRequestTrip}
        backgroundColor={COLORS.passengerAccent}
        disabled={!destination || !connected}
        loading={requesting}
        style={{ marginTop: 16 }}
        accessibilityLabel="Request a trip"
      />
    </>
  );

  const renderRequestedCard = () => (
    <>
      <StatusPill status={TripStatus.REQUESTED} />
      <View style={styles.loadingRow}>
        <ActivityIndicator size="small" color={COLORS.statusRequested} />
        <Text style={styles.searchText}>Searching for nearby drivers...</Text>
      </View>
      <AnimatedButton
        title="Cancel"
        onPress={handleCancel}
        outline
        outlineColor={COLORS.error}
        textColor={COLORS.error}
        style={{ marginTop: 16 }}
        accessibilityLabel="Cancel trip request"
      />
    </>
  );

  const renderAcceptedCard = () => (
    <>
      <StatusPill status={TripStatus.ACCEPTED} />
      <View style={styles.driverInfoRow}>
        <MaterialCommunityIcons name="car" size={24} color={COLORS.passengerAccent} />
        <View style={styles.driverInfoText}>
          <Text style={styles.driverName}>Driver #{passengerTrip?.driverId ?? 'N/A'}</Text>
          <Text style={styles.driverStatus}>On the way</Text>
        </View>
      </View>
      <Text style={styles.etaText}>Driver is heading to you</Text>
    </>
  );

  const renderInProgressCard = () => {
    const dist =
      driverLocation && destination
        ? calculateDistance(driverLocation, destination)?.toFixed?.(1) ?? '0'
        : null;
    return (
      <>
        <StatusPill status={TripStatus.IN_PROGRESS} />
        <Text style={styles.tripHeading}>Heading to destination</Text>
        {dist && <Text style={styles.distText}>{dist} km remaining</Text>}
      </>
    );
  };

  const renderCompletedCard = () => (
    <>
      <StatusPill status={TripStatus.COMPLETED} />
      <View style={styles.completedRow}>
        <MaterialCommunityIcons name="check-circle" size={32} color={COLORS.statusCompleted} />
        <Text style={styles.completedText}>You've arrived!</Text>
      </View>
      <AnimatedButton
        title="Done"
        onPress={handleDone}
        backgroundColor={COLORS.passengerAccent}
        style={{ marginTop: 16 }}
        accessibilityLabel="Finish trip"
      />
    </>
  );

  if (locationLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.passengerAccent} />
        <Text style={styles.loadingText}>Getting your location...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapViewWrapper
        style={StyleSheet.absoluteFillObject}
        initialRegion={mapRegion}
        showsUserLocation
        onLongPress={handleMapLongPress}
      >
        {/* Origin marker */}
        {location && (
          <MapMarker
            coordinate={location}
            title="Your Location"
            pinColor={COLORS.passengerAccent}
          />
        )}

        {/* Destination marker */}
        {destination && (
          <MapMarker
            coordinate={destination}
            title="Destination"
            pinColor={COLORS.error}
          />
        )}

        {/* Polyline origin → destination */}
        {location && destination && (
          <MapPolyline
            coordinates={[location, destination]}
            strokeColor={COLORS.passengerAccent}
            strokeWidth={3}
            lineDashPattern={[10, 5]}
          />
        )}

        {/* Driver marker */}
        {driverLocation &&
          (passengerTripStatus === TripStatus.ACCEPTED ||
            passengerTripStatus === TripStatus.IN_PROGRESS) && (
            <MapMarker
              coordinate={driverLocation}
              title="Driver"
              pinColor={COLORS.driverAccent}
            />
          )}
      </MapViewWrapper>

      {/* Top connection status */}
      <View style={[styles.topOverlay, { top: insets.top + 16 }]}>
        <ConnectionStatus connected={connected} accent={COLORS.passengerAccent} onPress={connect} />
      </View>

      {/* Bottom card */}
      {renderBottomCard()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: { color: COLORS.textSecondary, marginTop: 12, fontSize: 15 },
  topOverlay: { position: 'absolute', left: 16, zIndex: 10 },
  bottomCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.cardBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  cardTitle: { fontSize: 20, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 16 },
  hintText: { fontSize: 15, color: COLORS.textTertiary, marginBottom: 8 },
  destinationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.elevated,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  coordText: { flex: 1, fontSize: 15, color: COLORS.textPrimary, marginLeft: 8 },
  clearBtn: { width: 32, height: 32 },
  originRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  blueDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.passengerAccent,
    marginRight: 8,
  },
  originText: { fontSize: 15, color: COLORS.textSecondary },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  searchText: { fontSize: 15, color: COLORS.textSecondary, marginLeft: 8 },
  driverInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.elevated,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  driverInfoText: { marginLeft: 12 },
  driverName: { fontSize: 16, fontWeight: '600', color: COLORS.textPrimary },
  driverStatus: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  etaText: { fontSize: 15, color: COLORS.textSecondary },
  tripHeading: { fontSize: 17, fontWeight: '600', color: COLORS.textPrimary, marginBottom: 4 },
  distText: { fontSize: 15, color: COLORS.textSecondary },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  completedText: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
});
