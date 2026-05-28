import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Trip, LatLng, IncomingTripRequest, TripRequest } from '../types/trip.types';
import { TripStatus } from '../types/trip.types';
import { useWebSocketContext } from './WebSocketContext';
import { STOMP_DESTINATIONS, CONFIG } from '../config/constants';
import { Logger } from '../utils/logger';

const TAG = 'TripContext';

interface TripContextValue {
  // Passenger state
  passengerTrip: Trip | null;
  passengerTripStatus: TripStatus;
  driverLocation: LatLng | null;
  requestTrip: (req: TripRequest) => void;
  cancelTrip: () => void;
  resetTrip: () => void;

  // Driver state
  isOnline: boolean;
  setIsOnline: (online: boolean) => void;
  incomingRequest: IncomingTripRequest | null;
  activeDriverTrip: Trip | null;
  driverTripStatus: TripStatus;
  acceptTrip: (tripId: string | number) => void;
  rejectTrip: (tripId: string | number) => void;
  clearIncomingRequest: () => void;
}

const TripContext = createContext<TripContextValue | null>(null);

export function TripProvider({ children }: { children: React.ReactNode }) {
  const { connected, subscribe, send } = useWebSocketContext();

  // Passenger
  const [passengerTrip, setPassengerTrip] = useState<Trip | null>(null);
  const [passengerTripStatus, setPassengerTripStatus] = useState<TripStatus>(TripStatus.IDLE);
  const [driverLocation, setDriverLocation] = useState<LatLng | null>(null);

  // Driver
  const [isOnline, setIsOnline] = useState(false);
  const [incomingRequest, setIncomingRequest] = useState<IncomingTripRequest | null>(null);
  const [activeDriverTrip, setActiveDriverTrip] = useState<Trip | null>(null);
  const [driverTripStatus, setDriverTripStatus] = useState<TripStatus>(TripStatus.IDLE);

  const driverNotifUnsubRef = useRef<(() => void) | null>(null);
  const tripStatusUnsubRef = useRef<(() => void) | null>(null);
  const tripLocationUnsubRef = useRef<(() => void) | null>(null);
  const driverTripStatusUnsubRef = useRef<(() => void) | null>(null);

  // Driver notifications subscription
  useEffect(() => {
    if (connected && isOnline) {
      const unsub = subscribe(STOMP_DESTINATIONS.SUBSCRIBE.DRIVER_NOTIFICATIONS, (msg) => {
        try {
          const data = JSON.parse(msg?.body ?? '{}');
          Logger.info(TAG, 'Incoming trip request', data);
          setIncomingRequest({
            tripId: data?.tripId ?? data?.id ?? 0,
            passengerId: data?.passengerId ?? 0,
            originLat: data?.originLat ?? 0,
            originLng: data?.originLng ?? 0,
            destinationLat: data?.destinationLat ?? 0,
            destinationLng: data?.destinationLng ?? 0,
          });
        } catch (e) {
          Logger.error(TAG, 'Failed to parse notification', e);
        }
      });
      driverNotifUnsubRef.current = unsub;
    } else {
      driverNotifUnsubRef.current?.();
      driverNotifUnsubRef.current = null;
    }
    return () => {
      driverNotifUnsubRef.current?.();
      driverNotifUnsubRef.current = null;
    };
  }, [connected, isOnline, subscribe]);

  const subscribeToTripUpdates = useCallback(
    (tripId: string | number, isDriver: boolean) => {
      if (!connected) return;

      const statusUnsub = subscribe(
        STOMP_DESTINATIONS.SUBSCRIBE.TRIP_STATUS(tripId),
        (msg) => {
          try {
            const data = JSON.parse(msg?.body ?? '{}');
            Logger.info(TAG, 'Trip status update', data);
            const status = (data?.status as TripStatus) ?? TripStatus.IDLE;
            const tripData: Trip = {
              id: data?.id ?? tripId,
              passengerId: data?.passengerId ?? CONFIG.MOCK_PASSENGER_ID,
              driverId: data?.driverId,
              status,
              originLat: data?.originLat ?? 0,
              originLng: data?.originLng ?? 0,
              destinationLat: data?.destinationLat ?? 0,
              destinationLng: data?.destinationLng ?? 0,
            };

            if (isDriver) {
              setActiveDriverTrip(tripData);
              setDriverTripStatus(status);
            } else {
              setPassengerTrip(tripData);
              setPassengerTripStatus(status);
            }
          } catch (e) {
            Logger.error(TAG, 'Failed to parse trip status', e);
          }
        },
      );

      if (isDriver) {
        driverTripStatusUnsubRef.current?.();
        driverTripStatusUnsubRef.current = statusUnsub;
      } else {
        tripStatusUnsubRef.current?.();
        tripStatusUnsubRef.current = statusUnsub;

        // Subscribe to driver location for passenger
        const locUnsub = subscribe(
          STOMP_DESTINATIONS.SUBSCRIBE.TRIP_LOCATION(tripId),
          (msg) => {
            try {
              const data = JSON.parse(msg?.body ?? '{}');
              setDriverLocation({
                latitude: data?.latitude ?? 0,
                longitude: data?.longitude ?? 0,
              });
            } catch (e) {
              Logger.error(TAG, 'Failed to parse location', e);
            }
          },
        );
        tripLocationUnsubRef.current?.();
        tripLocationUnsubRef.current = locUnsub;
      }
    },
    [connected, subscribe],
  );

  const requestTrip = useCallback(
    (req: TripRequest) => {
      if (!connected) return;
      Logger.info(TAG, 'Requesting trip', req);
      send(STOMP_DESTINATIONS.SEND.TRIP_REQUEST, req as unknown as Record<string, unknown>);
      setPassengerTripStatus(TripStatus.REQUESTED);

      // We'll get the tripId from subscription response, for now listen broadly
      // The backend should notify us through the trip status topic
    },
    [connected, send],
  );

  const cancelTrip = useCallback(() => {
    setPassengerTripStatus(TripStatus.IDLE);
    setPassengerTrip(null);
    setDriverLocation(null);
    tripStatusUnsubRef.current?.();
    tripLocationUnsubRef.current?.();
  }, []);

  const resetTrip = useCallback(() => {
    cancelTrip();
  }, [cancelTrip]);

  const acceptTrip = useCallback(
    (tripId: string | number) => {
      if (!connected) return;
      Logger.info(TAG, `Accepting trip ${tripId}`);
      send(STOMP_DESTINATIONS.SEND.TRIP_ACCEPT(tripId), { driverId: CONFIG.MOCK_DRIVER_ID });
      setIncomingRequest(null);
      setDriverTripStatus(TripStatus.ACCEPTED);
      subscribeToTripUpdates(tripId, true);
    },
    [connected, send, subscribeToTripUpdates],
  );

  const rejectTrip = useCallback(
    (tripId: string | number) => {
      if (!connected) return;
      Logger.info(TAG, `Rejecting trip ${tripId}`);
      send(STOMP_DESTINATIONS.SEND.TRIP_REJECT(tripId), { driverId: CONFIG.MOCK_DRIVER_ID });
      setIncomingRequest(null);
    },
    [connected, send],
  );

  const clearIncomingRequest = useCallback(() => {
    setIncomingRequest(null);
  }, []);

  return (
    <TripContext.Provider
      value={{
        passengerTrip,
        passengerTripStatus,
        driverLocation,
        requestTrip,
        cancelTrip,
        resetTrip,
        isOnline,
        setIsOnline,
        incomingRequest,
        activeDriverTrip,
        driverTripStatus,
        acceptTrip,
        rejectTrip,
        clearIncomingRequest,
      }}
    >
      {children}
    </TripContext.Provider>
  );
}

export function useTripContext(): TripContextValue {
  const ctx = useContext(TripContext);
  if (!ctx) {
    throw new Error('useTripContext must be used within TripProvider');
  }
  return ctx;
}
