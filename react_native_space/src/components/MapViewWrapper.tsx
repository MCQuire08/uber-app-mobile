import React, { forwardRef, useEffect, useRef, useImperativeHandle } from 'react';
import { Platform, View, Text, StyleSheet } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { COLORS } from '../theme/colors';
import { CONFIG } from '../config/constants';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export interface MapCoordinate {
  latitude: number;
  longitude: number;
}

export interface MapViewWrapperProps {
  style?: StyleProp<ViewStyle>;
  initialRegion?: MapRegion;
  region?: MapRegion;
  showsUserLocation?: boolean;
  onLongPress?: (e: { nativeEvent: { coordinate: MapCoordinate } }) => void;
  children?: React.ReactNode;
  onRegionChangeComplete?: (region: MapRegion) => void;
}

export interface MapMarkerProps {
  coordinate: MapCoordinate;
  title?: string;
  description?: string;
  pinColor?: string;
  children?: React.ReactNode;
  identifier?: string;
}

export interface MapPolylineProps {
  coordinates: MapCoordinate[];
  strokeColor?: string;
  strokeWidth?: number;
  lineDashPattern?: number[];
}

export interface MapViewRef {
  animateToRegion?: (region: MapRegion, duration?: number) => void;
}

// ─── Native: react-native-maps (works in Expo Go) ───────────────────────────

let RNMapView: React.ComponentType<any> | null = null;
let RNMarker: React.ComponentType<any> | null = null;
let RNPolyline: React.ComponentType<any> | null = null;

if (Platform.OS !== 'web') {
  try {
    const Maps = require('react-native-maps');
    RNMapView = Maps.default;
    RNMarker = Maps.Marker;
    RNPolyline = Maps.Polyline;
  } catch {
    // maps not available
  }
}

// ─── Web: mapbox-gl ──────────────────────────────────────────────────────────

let mapboxgl: any = null;

if (Platform.OS === 'web') {
  try {
    mapboxgl = require('mapbox-gl');
    mapboxgl.accessToken = CONFIG.MAPBOX_ACCESS_TOKEN;
  } catch {
    // web mapbox not available
  }
}

// ─── MapViewWrapper ──────────────────────────────────────────────────────────

export const MapViewWrapper = forwardRef<MapViewRef, MapViewWrapperProps>((props, ref) => {
  const { style, children, ...rest } = props;

  // WEB → Mapbox GL JS
  if (Platform.OS === 'web') {
    return (
      <WebMapView ref={ref} style={style} {...rest}>
        {children}
      </WebMapView>
    );
  }

  // NATIVE → react-native-maps (Apple Maps on iOS, Google Maps on Android)
  if (RNMapView) {
    return (
      <RNMapView
        ref={ref}
        style={[{ flex: 1 }, style]}
        customMapStyle={darkMapStyle}
        {...rest}
      >
        {children}
      </RNMapView>
    );
  }

  // Fallback
  return (
    <View style={[styles.fallback, style]}>
      <Text style={styles.fallbackText}>Map unavailable</Text>
    </View>
  );
});

MapViewWrapper.displayName = 'MapViewWrapper';

// ─── MapMarker ───────────────────────────────────────────────────────────────

export function MapMarker(props: MapMarkerProps): React.ReactElement | null {
  if (Platform.OS === 'web' || !RNMarker) return null;
  return <RNMarker {...props} />;
}

// ─── MapPolyline ─────────────────────────────────────────────────────────────

export function MapPolyline(props: MapPolylineProps): React.ReactElement | null {
  if (Platform.OS === 'web' || !RNPolyline) return null;
  return <RNPolyline {...props} />;
}

// ─── Web Mapbox GL Implementation ────────────────────────────────────────────

const WebMapView = forwardRef<MapViewRef, MapViewWrapperProps>((props, ref) => {
  const { style, initialRegion, showsUserLocation, onLongPress, children } = props;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [webGLOk, setWebGLOk] = React.useState(true);

  // Extract child marker/polyline data for web rendering
  const markers: MapMarkerProps[] = [];
  const polylines: MapPolylineProps[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const ct = child.type as any;
    if (ct === MapMarker) markers.push(child.props as MapMarkerProps);
    else if (ct === MapPolyline) polylines.push(child.props as MapPolylineProps);
  });

  useImperativeHandle(ref, () => ({
    animateToRegion: (region: MapRegion, duration = 500) => {
      mapRef.current?.flyTo({
        center: [region.longitude, region.latitude],
        zoom: deltaToZoom(region.latitudeDelta),
        duration,
      });
    },
  }));

  // Check WebGL
  useEffect(() => {
    try {
      const c = document.createElement('canvas');
      if (!(c.getContext('webgl') || c.getContext('experimental-webgl'))) setWebGLOk(false);
    } catch {
      setWebGLOk(false);
    }
  }, []);

  // Init map
  useEffect(() => {
    if (!webGLOk || !mapboxgl || !containerRef.current || mapRef.current) return;

    if (!document.getElementById('mapbox-gl-css')) {
      const link = document.createElement('link');
      link.id = 'mapbox-gl-css';
      link.rel = 'stylesheet';
      link.href = 'https://api.mapbox.com/mapbox-gl-js/v3.9.4/mapbox-gl.css';
      document.head.appendChild(link);
    }

    const center: [number, number] = initialRegion
      ? [initialRegion.longitude, initialRegion.latitude]
      : [-84.0907, 9.9281];
    const zoom = initialRegion ? deltaToZoom(initialRegion.latitudeDelta) : 13;

    try {
      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: 'mapbox://styles/mapbox/dark-v11',
        center,
        zoom,
        attributionControl: false,
      });

      if (showsUserLocation) {
        map.addControl(
          new mapboxgl.GeolocateControl({
            positionOptions: { enableHighAccuracy: true },
            trackUserLocation: true,
            showUserHeading: true,
          }),
        );
      }

      // Right-click = set destination
      map.on('contextmenu', (e: any) => {
        onLongPress?.({
          nativeEvent: { coordinate: { latitude: e.lngLat.lat, longitude: e.lngLat.lng } },
        });
      });

      // Long press simulation
      let lpTimer: ReturnType<typeof setTimeout> | null = null;
      map.on('mousedown', (e: any) => {
        lpTimer = setTimeout(() => {
          onLongPress?.({
            nativeEvent: { coordinate: { latitude: e.lngLat.lat, longitude: e.lngLat.lng } },
          });
        }, 600);
      });
      map.on('mouseup', () => { if (lpTimer) clearTimeout(lpTimer); });
      map.on('mousemove', () => { if (lpTimer) clearTimeout(lpTimer); });

      mapRef.current = map;
      return () => { map.remove(); mapRef.current = null; };
    } catch {
      setWebGLOk(false);
    }
  }, [webGLOk]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync markers & polylines
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapboxgl) return;

    const sync = () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      markers.forEach((m) => {
        const el = document.createElement('div');
        Object.assign(el.style, {
          width: '18px', height: '18px', borderRadius: '50%',
          backgroundColor: m.pinColor ?? COLORS.passengerAccent,
          border: '3px solid white', boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
        });
        el.title = m.title ?? '';
        const mk = new mapboxgl.Marker({ element: el })
          .setLngLat([m.coordinate.longitude, m.coordinate.latitude])
          .addTo(map);
        markersRef.current.push(mk);
      });

      polylines.forEach((pl, i) => {
        const sid = `pl-src-${i}`;
        const lid = `pl-lyr-${i}`;
        const coords = pl.coordinates.map((c) => [c.longitude, c.latitude]);
        const geoJson = { type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: {} };
        const src = map.getSource(sid);
        if (src) {
          src.setData(geoJson);
        } else if (map.isStyleLoaded()) {
          map.addSource(sid, { type: 'geojson', data: geoJson });
          map.addLayer({
            id: lid, type: 'line', source: sid,
            paint: {
              'line-color': pl.strokeColor ?? COLORS.passengerAccent,
              'line-width': pl.strokeWidth ?? 3,
            },
          });
        }
      });
    };

    if (map.isStyleLoaded()) sync();
    else map.on('load', sync);
  }, [markers, polylines]);

  // Fallback: Mapbox Static Image
  if (!webGLOk) {
    const lat = initialRegion?.latitude ?? 9.9281;
    const lng = initialRegion?.longitude ?? -84.0907;
    const z = initialRegion ? Math.round(deltaToZoom(initialRegion.latitudeDelta)) : 13;
    const src = 'https://placehold.co/1200x600/e2e8f0/1e293b?text=static_dark_themed_map_centered_at_latitude_9_9281'
      + lng + ',' + lat + ',' + z + ',0/600x600@2x?access_token=' + CONFIG.MAPBOX_ACCESS_TOKEN;

    return (
      <View style={[styles.staticFallback, style]}>
        <img src={src} alt="Map" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <View style={styles.staticOverlay}>
          <View style={styles.staticBadge}>
            <Text style={styles.staticTitle}>🗺️ Mapbox</Text>
            <Text style={styles.staticHint}>Interactive map on your device</Text>
            <Text style={styles.staticHint}>Right-click to set destination</Text>
          </View>
        </View>
        {children}
      </View>
    );
  }

  return (
    <View style={[{ flex: 1 }, style]}>
      <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 }} />
    </View>
  );
});

WebMapView.displayName = 'WebMapView';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function deltaToZoom(delta: number): number {
  return Math.max(1, Math.min(20, Math.log2(360 / delta)));
}

// Dark map style for react-native-maps (Google Maps on Android)
const darkMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#212121' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#2c2c2c' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#8a8a8a' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3c3c3c' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#3d3d3d' }] },
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

const styles = StyleSheet.create({
  fallback: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fallbackText: {
    color: COLORS.textTertiary,
    fontSize: 15,
  },
  staticFallback: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    overflow: 'hidden' as any,
  },
  staticOverlay: {
    position: 'absolute',
    bottom: 80,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  staticBadge: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  staticTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  staticHint: {
    fontSize: 12,
    color: '#ABABAB',
    marginTop: 2,
  },
});
