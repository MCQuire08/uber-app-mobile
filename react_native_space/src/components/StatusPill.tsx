import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TripStatus } from '../types/trip.types';
import { COLORS } from '../theme/colors';

interface Props {
  status: TripStatus;
}

const STATUS_CONFIG: Record<TripStatus, { label: string; color: string }> = {
  [TripStatus.IDLE]: { label: '', color: 'transparent' },
  [TripStatus.REQUESTED]: { label: 'LOOKING FOR DRIVER', color: COLORS.statusRequested },
  [TripStatus.ACCEPTED]: { label: 'DRIVER ACCEPTED', color: COLORS.statusAccepted },
  [TripStatus.IN_PROGRESS]: { label: 'IN PROGRESS', color: COLORS.statusInProgress },
  [TripStatus.COMPLETED]: { label: 'COMPLETED', color: COLORS.statusCompleted },
  [TripStatus.CANCELLED]: { label: 'CANCELLED', color: COLORS.error },
};

export function StatusPill({ status }: Props) {
  const config = STATUS_CONFIG[status];
  if (!config?.label) return null;

  return (
    <View style={[styles.pill, { backgroundColor: `${config.color}33` }]}>
      <Text style={[styles.text, { color: config.color }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 28,
    borderRadius: 14,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
