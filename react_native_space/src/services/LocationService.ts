import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { Logger } from '../utils/logger';
import type { LatLng } from '../types/trip.types';

const TAG = 'LocationService';

export interface LocationServiceResult {
  granted: boolean;
  location?: LatLng;
  error?: string;
}

class LocationService {
  private watchSubscription: Location.LocationSubscription | null = null;

  async requestPermissions(): Promise<boolean> {
    try {
      if (Platform.OS === 'web') {
        return true;
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      const granted = status === 'granted';
      Logger.info(TAG, `Permission ${granted ? 'granted' : 'denied'}`);
      return granted;
    } catch (err) {
      Logger.error(TAG, 'Permission request failed', err);
      return false;
    }
  }

  async getCurrentLocation(): Promise<LocationServiceResult> {
    try {
      const granted = await this.requestPermissions();
      if (!granted) {
        return { granted: false, error: 'Location permission denied' };
      }

      if (Platform.OS === 'web') {
        return new Promise((resolve) => {
          if (navigator?.geolocation) {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                resolve({
                  granted: true,
                  location: {
                    latitude: pos?.coords?.latitude ?? 9.9281,
                    longitude: pos?.coords?.longitude ?? -84.0907,
                  },
                });
              },
              () => {
                resolve({
                  granted: true,
                  location: { latitude: 9.9281, longitude: -84.0907 },
                });
              },
            );
          } else {
            resolve({
              granted: true,
              location: { latitude: 9.9281, longitude: -84.0907 },
            });
          }
        });
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      return {
        granted: true,
        location: {
          latitude: loc?.coords?.latitude ?? 9.9281,
          longitude: loc?.coords?.longitude ?? -84.0907,
        },
      };
    } catch (err) {
      Logger.error(TAG, 'getCurrentLocation failed', err);
      return {
        granted: true,
        location: { latitude: 9.9281, longitude: -84.0907 },
      };
    }
  }

  startTracking(
    onLocation: (location: LatLng) => void,
    interval = 3000,
  ): void {
    this.stopTracking();

    if (Platform.OS === 'web') {
      if (navigator?.geolocation) {
        const watchId = navigator.geolocation.watchPosition(
          (pos) => {
            onLocation({
              latitude: pos?.coords?.latitude ?? 0,
              longitude: pos?.coords?.longitude ?? 0,
            });
          },
          () => {},
          { enableHighAccuracy: true },
        );
        this.watchSubscription = { remove: () => navigator.geolocation.clearWatch(watchId) } as unknown as Location.LocationSubscription;
      }
      return;
    }

    Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        timeInterval: interval,
        distanceInterval: 5,
      },
      (loc) => {
        onLocation({
          latitude: loc?.coords?.latitude ?? 0,
          longitude: loc?.coords?.longitude ?? 0,
        });
      },
    )
      .then((sub) => {
        this.watchSubscription = sub;
      })
      .catch((err) => {
        Logger.error(TAG, 'startTracking failed', err);
      });
  }

  stopTracking(): void {
    if (this.watchSubscription) {
      this.watchSubscription.remove();
      this.watchSubscription = null;
    }
  }
}

export const locationService = new LocationService();
