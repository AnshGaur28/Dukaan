import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { Bell } from 'lucide-react';
import { Link } from 'react-router';
import { formatAgo, plural } from '../../lib/format';
import { useMarkAllReadMutation, useNotificationsQuery } from './notificationApi';

export const NotificationBell = () => {
  const { data } = useNotificationsQuery();
  const [markAllRead] = useMarkAllReadMutation();
  const unread = data?.unread ?? 0;

  return (
    <Popover>
      <PopoverButton className="relative grid size-11 place-items-center rounded-md hover:bg-mist" aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}>
        <Bell className="size-5" aria-hidden="true" />
        {unread > 0 && <span className="absolute top-1 right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-marigold px-1 text-xs font-bold text-ink tabular-nums">{unread > 99 ? '99+' : unread}</span>}
      </PopoverButton>
      <PopoverPanel anchor={{ to: 'bottom end', gap: 4, padding: 12 }} className="z-40 max-h-[70vh] w-[min(24rem,calc(100vw-1.5rem))] rounded-lg border border-line bg-white shadow-lg focus:outline-none">
        {({ close }) => (
          <>
            <div className="sticky top-0 flex min-h-12 items-center justify-between border-b border-line bg-white px-4">
              <h2 className="font-bold">Notifications</h2>
              {unread > 0 && (
                <button type="button" onClick={() => markAllRead()} className="rounded-sm text-sm font-semibold underline underline-offset-4">
                  Mark {plural(unread, 'message')} as read
                </button>
              )}
            </div>
            {data?.items.length === 0 && <p className="px-4 py-10 text-center text-muted">News about your orders appears here.</p>}
            <ul className="divide-y divide-line">
              {data?.items.map((item) => (
                <li key={item._id}>
                  <Link to={item.link || '#'} onClick={() => close()} className="flex gap-3 px-4 py-3 hover:bg-mist">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${item.readAt ? 'bg-transparent' : 'bg-brand'}`} />
                    <span className="min-w-0">
                      <span className="block font-semibold">{item.title}</span>
                      <span className="block text-sm text-muted">{item.body}</span>
                      <span className="mt-1 block text-xs text-muted">{formatAgo(item.createdAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </PopoverPanel>
    </Popover>
  );
};
