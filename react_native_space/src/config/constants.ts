// Backend URLs — the deployed WSS endpoint is used by default.
// To test on an Android emulator against a local backend, set USE_LOCAL_BACKEND = true.
const USE_LOCAL_BACKEND = false;

const LOCAL_WS  = 'ws://10.0.2.2:8080';
const LOCAL_HTTP = 'http://10.0.2.2:8080';
const REMOTE_WS  = 'wss://a61a6af5d-8080.na113.preview.abacusai.app';
const REMOTE_HTTP = 'https://a61a6af5d-8080.na113.preview.abacusai.app';

export const CONFIG = {
  BACKEND_URL: USE_LOCAL_BACKEND ? LOCAL_WS : REMOTE_WS,
  BACKEND_HTTP_URL: USE_LOCAL_BACKEND ? LOCAL_HTTP : REMOTE_HTTP,
  WS_ENDPOINT: '/ws-uber',
  MOCK_PASSENGER_ID: 1,
  MOCK_DRIVER_ID: 2,
  LOCATION_UPDATE_INTERVAL: 3000,
  RECONNECT_DELAY: 5000,
  MAX_RECONNECT_ATTEMPTS: 10,
  MARKER_ANIMATION_DURATION: 2000,
  // Set via EXPO_PUBLIC_MAPBOX_TOKEN env variable or replace with your token
  MAPBOX_ACCESS_TOKEN: process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '',
} as const;

export const STOMP_DESTINATIONS = {
  SEND: {
    TRIP_REQUEST: '/app/trip.request',
    TRIP_ACCEPT: (tripId: string | number) => `/app/trip.accept/${tripId}`,
    TRIP_REJECT: (tripId: string | number) => `/app/trip.reject/${tripId}`,
    LOCATION_UPDATE: '/app/location.update',
  },
  SUBSCRIBE: {
    DRIVER_NOTIFICATIONS: '/topic/driver/notifications',
    TRIP_STATUS: (tripId: string | number) => `/topic/trips/${tripId}`,
    TRIP_LOCATION: (tripId: string | number) => `/topic/trips/${tripId}/location`,
  },
} as const;
