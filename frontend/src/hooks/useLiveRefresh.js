import { useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';

/**
 * Calls `refresh` when any of the given socket events fire, coalescing bursts
 * (e.g. a bulk slot update) into one refetch.
 */
export function useLiveRefresh(events, refresh, { delay = 400, enabled = true } = {}) {
  const { socket } = useAuth();
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const key = events.join('|');

  // Safety net when the live connection is down or an event was missed: refresh on
  // returning to the page, and every minute while it's on screen.
  useEffect(() => {
    if (!enabled) return undefined;
    const refreshIfVisible = () => document.visibilityState === 'visible' && refreshRef.current?.();
    document.addEventListener('visibilitychange', refreshIfVisible);
    const poll = setInterval(refreshIfVisible, 60000);
    return () => {
      document.removeEventListener('visibilitychange', refreshIfVisible);
      clearInterval(poll);
    };
  }, [enabled]);

  useEffect(() => {
    if (!socket || !enabled) return undefined;
    let timer = null;
    const handler = () => {
      clearTimeout(timer);
      timer = setTimeout(() => refreshRef.current?.(), delay);
    };
    const names = key.split('|');
    names.forEach((e) => socket.on(e, handler));
    // Events sent while disconnected are lost: refetch once the socket reconnects.
    socket.on('connect', handler);
    return () => {
      clearTimeout(timer);
      names.forEach((e) => socket.off(e, handler));
      socket.off('connect', handler);
    };
  }, [socket, key, delay, enabled]);
}
