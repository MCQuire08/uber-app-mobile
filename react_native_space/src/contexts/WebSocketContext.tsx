import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { IMessage } from '@stomp/stompjs';
import { webSocketService } from '../services/WebSocketService';
import { Logger } from '../utils/logger';

interface WebSocketContextValue {
  connected: boolean;
  connecting: boolean;
  connect: () => void;
  disconnect: () => void;
  subscribe: (destination: string, callback: (msg: IMessage) => void) => (() => void) | null;
  send: (destination: string, body: Record<string, unknown>) => void;
}

const WebSocketContext = createContext<WebSocketContextValue | null>(null);

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const unsub = webSocketService.onConnectionChange((isConn) => {
      if (mountedRef.current) {
        setConnected(isConn);
        setConnecting(false);
      }
    });
    return () => {
      mountedRef.current = false;
      unsub();
    };
  }, []);

  const connect = useCallback(() => {
    setConnecting(true);
    webSocketService.connect();
  }, []);

  const disconnect = useCallback(() => {
    webSocketService.disconnect();
  }, []);

  const subscribe = useCallback(
    (destination: string, callback: (msg: IMessage) => void): (() => void) | null => {
      const sub = webSocketService.subscribe(destination, callback);
      if (!sub) return null;
      return sub.unsubscribe;
    },
    [],
  );

  const send = useCallback((destination: string, body: Record<string, unknown>) => {
    webSocketService.send(destination, body);
  }, []);

  return (
    <WebSocketContext.Provider value={{ connected, connecting, connect, disconnect, subscribe, send }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocketContext(): WebSocketContextValue {
  const ctx = useContext(WebSocketContext);
  if (!ctx) {
    throw new Error('useWebSocketContext must be used within WebSocketProvider');
  }
  return ctx;
}
