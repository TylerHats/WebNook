import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';

type EventHandler = (data: any) => void;

interface RealtimeContextType {
  isConnected: boolean;
  subscribe: (eventName: string, handler: EventHandler) => () => void;
}

const RealtimeContext = createContext<RealtimeContextType>({
  isConnected: false,
  subscribe: () => () => {}
});

const SERVER_EVENTS = [
  'connected',
  'message:new',
  'message:reaction',
  'conversation:updated',
  'notification:new',
  'bulletin:new',
  'activity:new',
  'session:revoked'
];

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, refreshUser } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const listenersRef = useRef<Map<string, Set<EventHandler>>>(new Map());
  const hasConnectedOnceRef = useRef(false);
  const refreshUserRef = useRef(refreshUser);

  useEffect(() => {
    refreshUserRef.current = refreshUser;
  }, [refreshUser]);

  const dispatch = useCallback((eventName: string, data: any) => {
    const handlers = listenersRef.current.get(eventName);
    if (!handlers) return;
    for (const fn of handlers) {
      try {
        fn(data);
      } catch (e) {
        console.error(`[Realtime] Error in listener for ${eventName}:`, e);
      }
    }
  }, []);

  const subscribe = useCallback((eventName: string, handler: EventHandler) => {
    let set = listenersRef.current.get(eventName);
    if (!set) {
      set = new Set();
      listenersRef.current.set(eventName, set);
    }
    set.add(handler);
    return () => {
      const current = listenersRef.current.get(eventName);
      if (current) {
        current.delete(handler);
        if (current.size === 0) {
          listenersRef.current.delete(eventName);
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!user || user.requires_terms_acceptance) {
      setIsConnected(false);
      hasConnectedOnceRef.current = false;
      return;
    }

    const es = new EventSource('/api/events', { withCredentials: true });

    const handlersByEvent = new Map<string, (ev: MessageEvent) => void>();

    for (const eventName of SERVER_EVENTS) {
      const listener = (ev: MessageEvent) => {
        let parsed: any = null;
        try {
          parsed = ev.data ? JSON.parse(ev.data) : null;
        } catch {
          parsed = ev.data;
        }

        if (eventName === 'connected') {
          setIsConnected(true);
          if (hasConnectedOnceRef.current) {
            dispatch('reconnect', parsed);
          }
          hasConnectedOnceRef.current = true;
        }

        if (eventName === 'session:revoked') {
          refreshUserRef.current();
          es.close();
          setIsConnected(false);
          return;
        }

        dispatch(eventName, parsed);
      };
      handlersByEvent.set(eventName, listener);
      es.addEventListener(eventName, listener);
    }

    es.onerror = () => {
      setIsConnected(false);
    };

    return () => {
      for (const [eventName, listener] of handlersByEvent.entries()) {
        es.removeEventListener(eventName, listener);
      }
      es.close();
      setIsConnected(false);
      hasConnectedOnceRef.current = false;
    };
  }, [user?.id, user?.requires_terms_acceptance, dispatch]);

  return (
    <RealtimeContext.Provider value={{ isConnected, subscribe }}>
      {children}
    </RealtimeContext.Provider>
  );
};

export const useRealtime = () => useContext(RealtimeContext);
