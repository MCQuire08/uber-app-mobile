import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { Logger } from '../utils/logger';
import { CONFIG } from '../config/constants';

const TAG = 'WebSocketService';

type MessageCallback = (message: IMessage) => void;
type ConnectionCallback = (connected: boolean) => void;

class WebSocketService {
  private client: Client | null = null;
  private connectionListeners: Set<ConnectionCallback> = new Set();
  private _connected = false;

  get connected(): boolean {
    return this._connected;
  }

  connect(): void {
    if (this.client?.active) {
      Logger.warn(TAG, 'Already connected');
      return;
    }

    // Use HTTP(S) URL for SockJS (it handles transport negotiation internally)
    const sockJsUrl = `${CONFIG.BACKEND_HTTP_URL}${CONFIG.WS_ENDPOINT}`;
    Logger.info(TAG, `Connecting via SockJS to ${sockJsUrl}`);

    // Tear down any previous client
    if (this.client) {
      try { this.client.deactivate(); } catch { /* ignore */ }
      this.client = null;
    }

    this.client = new Client({
      // Use SockJS with xhr-polling forced (proxy blocks raw WebSocket upgrade)
      webSocketFactory: () => new SockJS(sockJsUrl, null, {
        transports: ['xhr-polling', 'xhr-streaming'],
      }) as any,
      reconnectDelay: CONFIG.RECONNECT_DELAY,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      debug: (str) => {
        Logger.debug(TAG, str);
      },
      onConnect: () => {
        Logger.info(TAG, 'Connected to STOMP broker via SockJS');
        this._connected = true;
        this.notifyConnectionListeners(true);
      },
      onDisconnect: () => {
        Logger.info(TAG, 'Disconnected from STOMP broker');
        this._connected = false;
        this.notifyConnectionListeners(false);
      },
      onStompError: (frame) => {
        Logger.warn(TAG, 'STOMP error: ' + (frame?.headers?.message ?? 'Unknown'));
        this._connected = false;
        this.notifyConnectionListeners(false);
      },
      onWebSocketError: () => {
        Logger.warn(TAG, 'SockJS connection failed — backend may be offline');
        this._connected = false;
        this.notifyConnectionListeners(false);
      },
    });

    this.client.activate();
  }

  disconnect(): void {
    if (this.client) {
      Logger.info(TAG, 'Disconnecting...');
      try { this.client.deactivate(); } catch { /* ignore */ }
      this.client = null;
    }
    this._connected = false;
    this.notifyConnectionListeners(false);
  }

  subscribe(destination: string, callback: MessageCallback): { unsubscribe: () => void } | null {
    if (!this.client?.active) {
      Logger.warn(TAG, `Cannot subscribe to ${destination} - not connected`);
      return null;
    }

    Logger.info(TAG, `Subscribing to ${destination}`);
    const subscription = this.client.subscribe(destination, callback);
    return {
      unsubscribe: () => {
        Logger.info(TAG, `Unsubscribing from ${destination}`);
        subscription?.unsubscribe?.();
      },
    };
  }

  send(destination: string, body: Record<string, unknown>): void {
    if (!this.client?.active) {
      Logger.warn(TAG, `Cannot send to ${destination} - not connected`);
      return;
    }

    Logger.info(TAG, `Sending to ${destination}`, body);
    this.client.publish({
      destination,
      body: JSON.stringify(body),
    });
  }

  onConnectionChange(callback: ConnectionCallback): () => void {
    this.connectionListeners.add(callback);
    return () => {
      this.connectionListeners.delete(callback);
    };
  }

  private notifyConnectionListeners(connected: boolean): void {
    this.connectionListeners.forEach((cb) => cb(connected));
  }
}

export const webSocketService = new WebSocketService();
