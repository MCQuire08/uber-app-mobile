export enum TripStatus {
  IDLE = 'IDLE',
  REQUESTED = 'REQUESTED',
  ACCEPTED = 'ACCEPTED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export interface LatLng {
  latitude: number;
  longitude: number;
}

export interface TripRequest {
  passengerId: number;
  originLat: number;
  originLng: number;
  destinationLat: number;
  destinationLng: number;
}

export interface TripAccept {
  driverId: number;
}

export interface TripReject {
  driverId: number;
}

export interface LocationUpdate {
  tripId: number | string;
  driverId: number;
  latitude: number;
  longitude: number;
}

export interface Trip {
  id: number | string;
  passengerId: number;
  driverId?: number;
  status: TripStatus;
  originLat: number;
  originLng: number;
  destinationLat: number;
  destinationLng: number;
}

export interface IncomingTripRequest {
  tripId: number | string;
  passengerId: number;
  originLat: number;
  originLng: number;
  destinationLat: number;
  destinationLng: number;
}
