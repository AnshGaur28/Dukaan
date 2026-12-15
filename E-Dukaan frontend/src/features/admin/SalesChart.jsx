import { useState } from 'react';
import { formatCompactPrice, formatPrice, plural } from '../../lib/format';
import { useWidth } from '../../lib/hooks';

const HEIGHT = 240;
const MARGIN = { top: 12, right: 4, bottom: 26, left: 52 };
const MAX_BAR = 24;

const toDate = (day) => new Date(`${day}T00:00:00`);
const shortDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const longDay = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** About four round steps from zero to above the highest value. */
export const getTicks = (max) => {
  if (max <= 0) return [0];
  const power = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((size) => size * 4 >= max);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, index) => index * step);
};

const roundedBar = (x, y, width, height) => {
  const radius = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + radius}Q${x},${y} ${x + radius},${y}H${x + width - radius}Q${x + width},${y} ${x + width},${y + radius}V${y + height}Z`;
};

export const SalesChart = ({ series }) => {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const ticks = getTicks(Math.max(...series.map((day) => day.revenue)));
  const top = ticks.at(-1) || 1;
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const slot = plotWidth / series.length;
  const barWidth = Math.max(1, Math.min(MAX_BAR, slot - 2));
  const toY = (value) => MARGIN.top + plotHeight * (1 - value / top);
  const labelEvery = Math.ceil(series.length / Math.max(2, Math.floor(plotWidth / 70)));
  const day = active === null ? null : series[active];
  const center = (index) => MARGIN.left + slot * (index + 0.5);

  const move = (event) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - MARGIN.left;
    setActive(Math.max(0, Math.min(series.length - 1, Math.floor(x / slot))));
  };
  const press = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setActive((current) => Math.max(0, Math.min(series.length - 1, (current ?? series.length) + step)));
  };

  return (
    <div ref={ref} className="relative" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          tabIndex={0}
          role="img"
          aria-label="Sales per day. Use the arrow keys to read single days, or open the table."
          onPointerMove={move}
          onPointerLeave={() => setActive(null)}
          onKeyDown={press}
          onBlur={() => setActive(null)}
          className="rounded-md"
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={toY(tick)} y2={toY(tick)} className="stroke-line" />
              <text x={MARGIN.left - 8} y={toY(tick)} dy="0.32em" textAnchor="end" className="fill-muted text-xs tabular-nums">{formatCompactPrice(tick)}</text>
            </g>
          ))}
          {series.map(({ date, revenue }, index) => (
            <g key={date}>
              {revenue > 0 && <path d={roundedBar(center(index) - barWidth / 2, toY(revenue), barWidth, toY(0) - toY(revenue))} fill="#0d8a72" opacity={active === null || active === index ? 1 : 0.45} />}
              {(series.length - 1 - index) % labelEvery === 0 && index * slot > 16 && (
                <text x={Math.min(center(index), width - 20)} y={HEIGHT - 8} textAnchor="middle" className="fill-muted text-xs">{shortDay.format(toDate(date))}</text>
              )}
            </g>
          ))}
        </svg>
      )}
      {day && (
        <div role="status" className="pointer-events-none absolute top-0 z-10 w-36 -translate-x-1/2 rounded-md bg-ink px-3 py-2 text-sm text-white" style={{ left: Math.max(72, Math.min(width - 72, center(active))) }}>
          <p className="font-bold tabular-nums">{formatPrice(day.revenue)}</p>
          <p className="text-white/75">{plural(day.orders, 'order')}</p>
          <p className="text-white/75">{longDay.format(toDate(day.date))}</p>
        </div>
      )}
    </div>
  );
};

export const SalesTable = ({ series }) => (
  <div className="max-h-60 overflow-y-auto" tabIndex={0} role="region" aria-label="Sales per day">
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-white text-left text-muted"><tr><th scope="col" className="py-2">Day</th><th scope="col" className="text-right">Orders</th><th scope="col" className="pr-3 text-right">Sales</th></tr></thead>
      <tbody className="divide-y divide-line tabular-nums">
        {[...series].reverse().map((day) => <tr key={day.date}><td className="py-1.5">{longDay.format(toDate(day.date))}</td><td className="text-right">{day.orders}</td><td className="pr-3 text-right">{formatPrice(day.revenue)}</td></tr>)}
      </tbody>
    </table>
  </div>
);
