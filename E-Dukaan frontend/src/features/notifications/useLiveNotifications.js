import { useEffect } from 'react';
import { useStore } from 'react-redux';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { api, refreshSession } from '../../app/api';
import { readEvents } from './readEvents';

const FIRST_DELAY = 2000;
const MAX_DELAY = 60_000;

/** Keeps a connection open while somebody is logged in and shows news right away. */
export const useLiveNotifications = (userId) => {
  const store = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();
    let delay = FIRST_DELAY;
    let timer;

    const connect = async () => {
      try {
        const response = await fetch('/api/v1/notifications/stream', {
          headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
          signal: controller.signal,
        });
        if (response.status === 401) await store.dispatch(refreshSession());
        if (response.ok) {
          for await (const { event, data } of readEvents(response)) {
            delay = FIRST_DELAY;
            // Also after a reconnect, because news may have been missed meanwhile
            store.dispatch(api.util.invalidateTags(event === 'ready' ? ['Notification'] : ['Notification', 'Order', 'Admin']));
            if (event === 'notification') {
              toast(data.title, {
                description: data.body,
                action: data.link && { label: 'View', onClick: () => navigate(data.link) },
              });
            }
          }
        }
      } catch {
        // Disconnected, try again below
      }
      if (controller.signal.aborted) return;
      timer = setTimeout(connect, delay);
      delay = Math.min(delay * 2, MAX_DELAY);
    };
    connect();

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [userId, store, navigate]);
};
