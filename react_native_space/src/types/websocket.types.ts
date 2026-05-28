import type { IMessage } from '@stomp/stompjs';

export interface WebSocketConfig {
  brokerURL: string;
  reconnectDelay: number;
}

export type StompCallback = (message: IMessage) => void;

export interface StompSubscription {
  id: string;
  unsubscribe: () => void;
}

export interface ConnectionState {
  connected: boolean;
  connecting: boolean;
  error: string | null;
}
