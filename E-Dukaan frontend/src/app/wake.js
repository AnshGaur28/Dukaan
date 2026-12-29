import { toast } from 'sonner';

// The free server sleeps when nobody visits. It refuses several requests at once
// while it sleeps, so one careful request wakes it and all others wait for that.
const PAUSES = [0, 5, 10, 15, 20, 30, 30]; // Seconds before each try
const WAKE_URL = import.meta.env.VITE_WAKE_URL;
const NOTICE = 'waking-up';

const wait = (seconds) => new Promise((resolve) => { setTimeout(resolve, seconds * 1000); });

/** Whether the server in front of the API answered instead of the API, which always sends JSON. */
export const isAsleep = (error) => error?.status === 'PARSING_ERROR' && [429, 502, 503, 504].includes(error.originalStatus);

const isAwake = async () => {
  // Straight to the server: requests through the website's host are refused more easily.
  if (WAKE_URL) await fetch(WAKE_URL, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
  return fetch('/api/v1/config', { cache: 'no-store' }).then((response) => response.ok, () => false);
};

let waking = null;

/** Resolves to true when the API answers again. Calls at the same moment share one attempt. */
export const wakeApi = () => {
  waking ??= (async () => {
    toast.loading('Opening the shop. This can take a minute.', { id: NOTICE });
    try {
      for (const pause of PAUSES) {
        await wait(pause);
        if (await isAwake()) return true;
      }
      return false;
    } finally {
      toast.dismiss(NOTICE);
      waking = null;
    }
  })();
  return waking;
};
