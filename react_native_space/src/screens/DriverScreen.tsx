import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Switch,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { TripStatus, type LatLng } from '../types/trip.types';
import { CONFIG, STOMP_DESTINATIONS } from '../config/constants';
import { useWebSocketContext } from '../contexts/WebSocketContext';
import { useTripContext } from '../contexts/TripContext';
import { useLocation } from '../hooks/useLocation';
import { formatCoordinate, calculateDistance } from '../utils/mapHelpers';
import { MapViewWrapper, MapMarker, MapPolyline } from '../components/MapViewWrapper';
import { ConnectionStatus } from '../components/ConnectionStatus';
import { StatusPill } from '../components/StatusPill';
import { AnimatedButton } from '../components/AnimatedButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export function DriverScreen() {
  const insets = useSafeAreaInsets();
  const { connected, connect, send } = useWebSocketContext();
  const {
    isOnline,
    setIsOnline,
    incomingRequest,
    activeDriverTrip,
    driverTripStatus,
    acceptTrip,
    rejectTrip,
    clearIncomingRequest,
  } = useTripContext();
  const { location, loading: locationLoading, startTracking, stopTracking } = useLocation();

  const [currentLocation, setCurrentLocation] = useState<LatLng | null>(null);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const requestSlideAnim = useRef(new Animated.Value(0)).current;
  const locationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Set initial location
  useEffect(() => {
    if (location && !currentLocation) {
      setCurrentLocation(location);
    }
  }, [location, currentLocation]);

  // Card slide animation
  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: 1,
      damping: 15,
      stiffness: 150,
      useNativeDriver: true,
    }).start();
  }, [slideAnim]);

  // Incoming request slide animation
  useEffect(() => {
    if (incomingRequest) {
      Animated.spring(requestSlideAnim, {
        toValue: 1,
        damping: 15,
        stiffness: 150,
        useNativeDriver: true,
      }).start();

      // Auto-dismiss after 30s
      autoDismissRef.current = setTimeout(() => {
        if (incomingRequest?.tripId) {
          rejectTrip(incomingRequest.tripId);
        }
      }, 30000);
    } else {
      requestSlideAnim.setValue(0);
    }

    return () => {
      if (autoDismissRef.current) {
        clearTimeout(autoDismissRef.current);
      }
    };
  }, [incomingRequest, rejectTrip, requestSlideAnim]);

  // Location broadcasting when trip active
  useEffect(() => {
    if (
      driverTripStatus === TripStatus.ACCEPTED ||
      driverTripStatus === TripStatus.IN_PROGRESS
    ) {
      startTracking((loc) => {
        setCurrentLocation(loc);
      });

      locationIntervalRef.current = setInterval(() => {
        const tripId = activeDriverTrip?.id;
        if (tripId && currentLocation) {
          send(STOMP_DESTINATIONS.SEND.LOCATION_UPDATE, {
            tripId,
            driverId: CONFIG.MOCK_DRIVER_ID,
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
          });
        }
      }, CONFIG.LOCATION_UPDATE_INTERVAL);

      return () => {
        stopTracking();
        if (locationIntervalRef.current) {
          clearInterval(locationIntervalRef.current);
          locationIntervalRef.current = null;
        }
      };
    }
  }, [driverTripStatus, activeDriverTrip?.id, currentLocation, send, startTracking, stopTracking]);

  const handleToggleOnline = useCallback(
    (value: boolean) => {
      setIsOnline(value);
    },
    [setIsOnline],
  );

  const handleAccept = useCallback(() => {
    if (incomingRequest?.tripId != null) {
      acceptTrip(incomingRequest.tripId);
    }
  }, [incomingRequest, acceptTrip]);

  const handleReject = useCallback(() => {
    if (incomingRequest?.tripId != null) {
      rejectTrip(incomingRequest.tripId);
    }
  }, [incomingRequest, rejectTrip]);

  const mapRegion = currentLocation
    ? {
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      }
    : location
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
    const translateY = slideAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [200, 0],
    });

    if (!isOnline) {
      return (
        <Animated.View
          style={[
            styles.bottomCard,
            { paddingBottom: insets.bottom + 16, transform: [{ translateY }] },
          ]}
        >
          <View style={styles.offlineRow}>
            <MaterialCommunityIcons name="power-sleep" size={24} color={COLORS.textTertiary} />
            <Text style={styles.offlineText}>You're offline</Text>
          </View>
          <Text style={styles.offlineHint}>Go online to start receiving trip requests</Text>
        </Animated.View>
      );
    }

    if (
      driverTripStatus === TripStatus.ACCEPTED ||
      driverTripStatus === TripStatus.IN_PROGRESS
    ) {
      return (
        <Animated.View
          style={[
            styles.bottomCard,
            { paddingBottom: insets.bottom + 16, transform: [{ translateY }] },
          ]}
        >
          <StatusPill
            status={driverTripStatus === TripStatus.ACCEPTED ? TripStatus.ACCEPTED : TripStatus.IN_PROGRESS}
          />
          {activeDriverTrip && (
            <>
              <View style={styles.tripDetailRow}>
                <MaterialCommunityIcons name="map-marker" size={18} color={COLORS.passengerAccent} />
                <Text style={styles.tripDetailText}>
                  Pickup: {formatCoordinate(activeDriverTrip.originLat, activeDriverTrip.originLng)}
                </Text>
              </View>
              <View style={styles.tripDetailRow}>
                <MaterialCommunityIcons name="map-marker" size={18} color={COLORS.error} />
                <Text style={styles.tripDetailText}>
                  Destination: {formatCoordinate(activeDriverTrip.destinationLat, activeDriverTrip.destinationLng)}
                </Text>
              </View>
            </>
          )}
          <Text style={styles.drivingStatus}>
            {driverTripStatus === TripStatus.ACCEPTED ? 'Heading to pickup' : 'Heading to destination'}
          </Text>
          <View style={styles.gpsBadge}>
            <MaterialCommunityIcons name="crosshairs-gps" size={16} color={COLORS.driverAccent} />
            <Text style={styles.gpsBadgeText}>Broadcasting location</Text>
          </View>
        </Animated.View>
      );
    }

    // Online idle
    return (
      <Animated.View
        style={[
          styles.bottomCard,
          { paddingBottom: insets.bottom + 16, transform: [{ translateY }] },
        ]}
      >
        <View style={styles.onlineIdleRow}>
          <View style={styles.greenDot} />
          <Text style={styles.waitingText}>Waiting for trip requests...</Text>
        </View>
      </Animated.View>
    );
  };

  const renderIncomingRequest = () => {
    if (!incomingRequest) return null;

    const translateY = requestSlideAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [400, 0],
    });

    const dist = calculateDistance(
      { latitude: incomingRequest.originLat, longitude: incomingRequest.originLng },
      { latitude: incomingRequest.destinationLat, longitude: incomingRequest.destinationLng },
    );

    return (
      <Animated.View
        style={[
          styles.requestSheet,
          { paddingBottom: insets.bottom + 16, transform: [{ translateY }] },
        ]}
      >
        <View style={styles.sheetHandle} />
        <Text style={styles.requestTitle}>New Trip Request</Text>

        <View style={styles.requestCard}>
          <View style={styles.tripDetailRow}>
            <MaterialCommunityIcons name="map-marker" size={18} color={COLORS.passengerAccent} />
            <Text style={styles.tripDetailText}>
              Pickup: {formatCoordinate(incomingRequest.originLat, incomingRequest.originLng)}
            </Text>
          </View>
          <View style={styles.tripDetailRow}>
            <MaterialCommunityIcons name="map-marker" size={18} color={COLORS.error} />
            <Text style={styles.tripDetailText}>
              Destination: {formatCoordinate(incomingRequest.destinationLat, incomingRequest.destinationLng)}
            </Text>
          </View>
          <Text style={styles.distanceText}>~{dist?.toFixed?.(1) ?? '0'} km</Text>
        </View>

        <View style={styles.buttonRow}>
          <AnimatedButton
            title="Accept"
            onPress={handleAccept}
            backgroundColor={COLORS.driverAccent}
            style={{ flex: 2, marginRight: 8 }}
            accessibilityLabel="Accept trip request"
          />
          <AnimatedButton
            title="Reject"
            onPress={handleReject}
            outline
            outlineColor={COLORS.error}
            textColor={COLORS.error}
            style={{ flex: 1 }}
            accessibilityLabel="Reject trip request"
          />
        </View>
      </Animated.View>
    );
  };

  if (locationLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.driverAccent} />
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
      >
        {/* Driver marker */}
        {currentLocation && (
          <MapMarker
            coordinate={currentLocation}
            title="You"
            pinColor={COLORS.driverAccent}
          />
        )}

        {/* Pickup and destination markers when trip active */}
        {activeDriverTrip && (
          <>
            <MapMarker
              coordinate={{
                latitude: activeDriverTrip.originLat,
                longitude: activeDriverTrip.originLng,
              }}
              title="Pickup"
              pinColor={COLORS.passengerAccent}
            />
            <MapMarker
              coordinate={{
                latitude: activeDriverTrip.destinationLat,
                longitude: activeDriverTrip.destinationLng,
              }}
              title="Destination"
              pinColor={COLORS.error}
            />
            {currentLocation && (
              <MapPolyline
                coordinates={[
                  currentLocation,
                  { latitude: activeDriverTrip.originLat, longitude: activeDriverTrip.originLng },
                  { latitude: activeDriverTrip.destinationLat, longitude: activeDriverTrip.destinationLng },
                ]}
                strokeColor={COLORS.driverAccent}
                strokeWidth={3}
              />
            )}
          </>
        )}
      </MapViewWrapper>

      {/* Top bar */}
      <View style={[styles.topBar, { top: insets.top + 16 }]}>
        <ConnectionStatus connected={connected} accent={COLORS.driverAccent} onPress={connect} />
        <View style={styles.toggleContainer}>
          <Text style={[styles.toggleLabel, { color: isOnline ? COLORS.driverAccent : COLORS.textTertiary }]}>
            {isOnline ? 'ONLINE' : 'OFFLINE'}
          </Text>
          <Switch
            value={isOnline}
            onValueChange={handleToggleOnline}
            trackColor={{ false: COLORS.elevated, true: `${COLORS.driverAccent}55` }}
            thumbColor={isOnline ? COLORS.driverAccent : COLORS.textTertiary}
            accessibilityLabel={isOnline ? 'Go offline' : 'Go online'}
          />
        </View>
      </View>

      {/* Bottom card */}
      {renderBottomCard()}

      {/* Incoming request overlay */}
      {renderIncomingRequest()}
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
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  toggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  toggleLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginRight: 8,
  },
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
  offlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  offlineText: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.textTertiary,
    marginLeft: 8,
  },
  offlineHint: { fontSize: 14, color: COLORS.textTertiary },
  onlineIdleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  greenDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.driverAccent,
    marginRight: 8,
  },
  waitingText: { fontSize: 15, color: COLORS.textSecondary },
  tripDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  tripDetailText: { fontSize: 14, color: COLORS.textPrimary, marginLeft: 8 },
  drivingStatus: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.driverAccent,
    marginTop: 8,
    marginBottom: 8,
  },
  gpsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${COLORS.driverAccent}22`,
    borderRadius: 8,
    padding: 8,
    alignSelf: 'flex-start',
  },
  gpsBadgeText: { fontSize: 12, color: COLORS.driverAccent, marginLeft: 4 },
  requestSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 15,
    zIndex: 20,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.elevated,
    alignSelf: 'center',
    marginBottom: 16,
  },
  requestTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  requestCard: {
    backgroundColor: COLORS.elevated,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  distanceText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
