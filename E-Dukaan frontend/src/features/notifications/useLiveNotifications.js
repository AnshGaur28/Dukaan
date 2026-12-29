import { useEffect } from 'react';
import { useStore } from 'react-redux';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { api, refreshSession } from '../../app/api';
import { notificationApi } from './notificationApi';
import { readEvents } from './readEvents';

const FIRST_DELAY = 2000;
const MAX_DELAY = 60_000;
const POLL_INTERVAL = 60_000;

/** Keeps a connection open while somebody is logged in and shows news right away. */
export const useLiveNotifications = (userId) => {
  const store = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();
    let delay = FIRST_DELAY;
    let timer;

    const show = ({ title, body, link }) =>
      toast(title, { description: body, action: link && { label: 'View', onClick: () => navigate(link) } });

    // For servers that cannot keep a connection open. Asks only while the page is visible.
    const poll = async (seen) => {
      let newest = seen;
      if (document.visibilityState === 'visible') {
        const query = notificationApi.endpoints.notifications.initiate(undefined, { forceRefetch: true, subscribe: false });
        const { data } = await store.dispatch(query);
        if (controller.signal.aborted) return;
        if (data) {
          newest = data.items[0]?.createdAt ?? '';
          const news = seen === undefined ? [] : data.items.filter((item) => item.createdAt > seen);
          if (news.length > 0) store.dispatch(api.util.invalidateTags(['Order', 'Admin']));
          news.slice(0, 3).reverse().forEach(show);
        }
      }
      timer = setTimeout(poll, POLL_INTERVAL, newest);
    };

    const connect = async () => {
      try {
        const response = await fetch('/api/v1/notifications/stream', {
          headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` },
          signal: controller.signal,
        });
        if (response.status === 401) await store.dispatch(refreshSession());
        if (response.status === 204) {
          await poll();
          return;
        }
        if (response.ok) {
          for await (const { event, data } of readEvents(response)) {
            delay = FIRST_DELAY;
            // Also after a reconnect, because news may have been missed meanwhile
            store.dispatch(api.util.invalidateTags(event === 'ready' ? ['Notification'] : ['Notification', 'Order', 'Admin']));
            if (event === 'notification') show(data);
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
