import { useCallback, useEffect, useRef, useState } from 'react';
import { locationService } from '../services/LocationService';
import type { LatLng } from '../types/trip.types';

interface UseLocationReturn {
  location: LatLng | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  startTracking: (onUpdate: (loc: LatLng) => void) => void;
  stopTracking: () => void;
}

export function useLocation(): UseLocationReturn {
  const [location, setLocation] = useState<LatLng | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const fetchLocation = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await locationService.getCurrentLocation();
    if (!mountedRef.current) return;
    if (!result?.granted) {
      setError(result?.error ?? 'Permission denied');
    } else if (result?.location) {
      setLocation(result.location);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    fetchLocation();
    return () => {
      mountedRef.current = false;
    };
  }, [fetchLocation]);

  const startTracking = useCallback((onUpdate: (loc: LatLng) => void) => {
    locationService.startTracking(onUpdate);
  }, []);

  const stopTracking = useCallback(() => {
    locationService.stopTracking();
  }, []);

  return { location, loading, error, refresh: fetchLocation, startTracking, stopTracking };
}
