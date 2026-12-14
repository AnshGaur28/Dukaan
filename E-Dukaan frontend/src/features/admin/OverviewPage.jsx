import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, ErrorState, PageLoader, Select } from '../../components/ui';
import { formatAgo, formatPrice, plural } from '../../lib/format';
import { imageAt } from '../catalog/ProductCard';
import { StatusBadge } from '../orders/OrderParts';
import { STATUS } from '../orders/orderStatus';
import { SalesChart, SalesTable } from './SalesChart';
import { useStatsQuery } from './adminApi';
import { AdminHeader, Panel } from './parts';

const Stat = ({ label, value, current, previous, days }) => {
  const change = previous > 0 ? Math.round((current / previous - 1) * 100) : null;
  const Icon = change < 0 ? ArrowDown : ArrowUp;
  return (
    <Panel>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      <p className="mt-1 flex min-h-5 items-center gap-1 text-sm text-muted">
        {change !== null && (
          <>
            <Icon className={`size-4 ${change < 0 ? 'text-brand-deep' : 'text-leaf'}`} aria-hidden="true" />
            <span>{Math.abs(change)}% {change < 0 ? 'less' : 'more'} than the {days} days before</span>
          </>
        )}
      </p>
    </Panel>
  );
};

const moreLink = 'rounded-sm text-sm font-semibold underline underline-offset-4';

const OverviewPage = () => {
  const [days, setDays] = useState(30);
  const [showTable, setShowTable] = useState(false);
  const { data, currentData, error, refetch } = useStatsQuery(days);
  if (error && !data) return <ErrorState error={error} onRetry={refetch} />;
  if (!data) return <PageLoader />;

  const { current, previous, series, byStatus, topProducts, lowStock, recentOrders } = data;
  const average = ({ revenue, orders }) => (orders ? Math.round(revenue / orders) : 0);
  const shown = series.length; // Keeps the labels right while another range loads
  const waiting = (byStatus.PLACED ?? 0) + (byStatus.CONFIRMED ?? 0);

  return (
    <>
      <AdminHeader title="Overview">
        <Select label="Days" value={days} onChange={(event) => setDays(Number(event.target.value))}>
          {[7, 30, 90].map((count) => <option key={count} value={count}>Last {count} days</option>)}
        </Select>
      </AdminHeader>
      <div className={`grid gap-4 transition-opacity xl:grid-cols-3 ${currentData ? '' : 'opacity-60'}`}>
        <div className="grid gap-4 sm:grid-cols-2 xl:col-span-3 xl:grid-cols-4">
          <Stat label="Sales" value={formatPrice(current.revenue)} current={current.revenue} previous={previous.revenue} days={shown} />
          <Stat label="Orders" value={current.orders.toLocaleString('en-IN')} current={current.orders} previous={previous.orders} days={shown} />
          <Stat label="Average order" value={formatPrice(average(current))} current={average(current)} previous={average(previous)} days={shown} />
          <Stat label="New customers" value={current.customers.toLocaleString('en-IN')} />
        </div>
        <Panel
          title="Sales per day"
          className="min-w-0 xl:col-span-2"
          action={<Button look="quiet" size="sm" aria-pressed={showTable} onClick={() => setShowTable(!showTable)}>{showTable ? 'Show chart' : 'Show table'}</Button>}
        >
          {showTable ? <SalesTable series={series} /> : <SalesChart series={series} />}
        </Panel>
        <Panel title="Orders by status" action={waiting > 0 && <Link to="/admin/orders?status=PLACED" className={moreLink}>{waiting} to prepare</Link>}>
          <ul className="divide-y divide-line">
            {Object.keys(STATUS).map((status) => (
              <li key={status}>
                <Link to={`/admin/orders?status=${status}`} className="flex items-center justify-between rounded-sm py-2 hover:bg-mist">
                  <StatusBadge status={status} /> <span className="pr-2 font-semibold tabular-nums">{byStatus[status] ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Best sellers">
          {topProducts.length === 0 && <p className="text-muted">No sales in this time.</p>}
          <ol className="grid gap-3">
            {topProducts.map((product) => (
              <li key={product._id} className="flex items-center gap-3">
                <img src={imageAt(product.imageUrl, 200)} alt="" className="h-14 w-11 rounded-sm object-cover object-top" />
                <div className="min-w-0 flex-1"><Link to={`/admin/products/${product._id}`} className="line-clamp-1 font-semibold hover:underline">{product.title}</Link><p className="text-sm text-muted">{product.quantity} sold</p></div>
                <span className="tabular-nums">{formatPrice(product.revenue)}</span>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="Running low" action={lowStock.length > 0 && <Link to="/admin/products?stock=low" className={moreLink}>See all</Link>}>
          {lowStock.length === 0 && <p className="text-muted">Everything is well stocked.</p>}
          <ul className="grid gap-3">
            {lowStock.map((product) => (
              <li key={product._id} className="flex items-center gap-3">
                <img src={imageAt(product.imageUrl, 200)} alt="" className="h-14 w-11 rounded-sm object-cover object-top" />
                <div className="min-w-0"><Link to={`/admin/products/${product._id}`} className="line-clamp-1 font-semibold hover:underline">{product.title}</Link>
                  <p className="text-sm text-muted">{product.sizes.filter((size) => size.quantity <= 5).map((size) => `${size.name}: ${size.quantity}`).join(', ')}</p></div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Latest orders" action={<Link to="/admin/orders" className={moreLink}>See all</Link>}>
          {recentOrders.length === 0 && <p className="text-muted">No orders yet.</p>}
          <ul className="grid gap-3">
            {recentOrders.map((order) => (
              <li key={order._id} className="flex items-center justify-between gap-3">
                <div className="min-w-0"><Link to={`/admin/orders/${order._id}`} className="font-semibold hover:underline">{order.orderNumber}</Link><p className="truncate text-sm text-muted">{order.user?.firstName}, {plural(order.items.length, 'product')}, {formatAgo(order.createdAt)}</p></div>
                <span className="tabular-nums">{formatPrice(order.total)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
};

export default OverviewPage;
