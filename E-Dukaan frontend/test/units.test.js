import { describe, expect, test } from 'vitest';
import { getTicks } from '../src/features/admin/SalesChart';
import { readEvents } from '../src/features/notifications/readEvents';

test('chart steps are round and reach the highest value', () => {
  expect(getTicks(0)).toEqual([0]);
  expect(getTicks(4718)).toEqual([0, 2000, 4000, 6000]);
  for (const max of [1, 7, 99, 1234, 98_765]) expect(getTicks(max).at(-1)).toBeGreaterThanOrEqual(max);
});

describe('live notifications', () => {
  test('messages can arrive in pieces, with pings in between', async () => {
    const parts = ['event: ready\nda', 'ta: {}\n\n: ping\n\nevent: notif', 'ication\ndata: {"title":"₹5"}\n\nevent: cut'];
    const response = new Response(new ReadableStream({
      start(controller) {
        parts.forEach((part) => controller.enqueue(new TextEncoder().encode(part)));
        controller.close();
      },
    }));
    const events = [];
    for await (const event of readEvents(response)) events.push(event);
    expect(events).toEqual([{ event: 'ready', data: {} }, { event: 'notification', data: { title: '₹5' } }]);
  });
});
