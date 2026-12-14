import { Link } from 'react-router';
import { formatDateTime, formatPrice } from '../../lib/format';
import { StatusBadge } from '../orders/OrderParts';
import { PAYMENT_METHOD, PAYMENT_STATUS, STATUS } from '../orders/orderStatus';
import { useAdminOrdersQuery } from './adminApi';
import { AdminHeader, ListTable, SearchBox, useListParams } from './parts';

const OrdersPage = () => {
  const [params, setParam] = useListParams();
  const query = useAdminOrdersQuery(params);
  return (
    <>
      <AdminHeader title="Orders"><SearchBox value={params.search} onChange={(value) => setParam('search', value)} placeholder="Search order, name or email" /></AdminHeader>
      <div className="mb-4 flex gap-1 overflow-x-auto" role="group" aria-label="Status">
        {[['', { label: 'All' }], ...Object.entries(STATUS)].map(([status, { label }]) => (
          <button key={status} type="button" aria-pressed={(params.status ?? '') === status} onClick={() => setParam('status', status)} className="rounded-full px-4 py-1.5 text-sm font-semibold whitespace-nowrap text-muted hover:bg-white aria-pressed:bg-ink aria-pressed:text-white">{label}</button>
        ))}
      </div>
      <ListTable query={query} columns={['Order', 'Customer', 'Date', 'Payment', 'Total', 'Status']} empty="No orders found." onPage={(page) => setParam('page', String(page))}>
        {(order) => (
          <tr key={order._id} className="hover:bg-mist/60">
            <td><Link to={`/admin/orders/${order._id}`} className="font-semibold whitespace-nowrap underline underline-offset-4">{order.orderNumber}</Link></td>
            <td>{order.user ? <><span className="whitespace-nowrap">{order.user.firstName} {order.user.lastName}</span><br /><span className="text-muted">{order.user.email}</span></> : 'Deleted account'}</td>
            <td className="whitespace-nowrap">{formatDateTime(order.createdAt)}</td>
            <td className="whitespace-nowrap">{PAYMENT_METHOD[order.payment.method]}<br /><span className="text-muted">{PAYMENT_STATUS[order.payment.status]}</span></td>
            <td className="tabular-nums">{formatPrice(order.total)}</td>
            <td><StatusBadge status={order.status} /></td>
          </tr>
        )}
      </ListTable>
    </>
  );
};

export default OrdersPage;
