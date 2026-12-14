import { Link } from 'react-router';
import { formatDateTime } from '../../lib/format';
import { STATUS } from '../orders/orderStatus';
import { useAuditQuery } from './adminApi';
import { AdminHeader, ListTable, useListParams } from './parts';

const describe = ({ action, target, details }) => {
  const product = <Link to={`/admin/products/${target}`} className="font-semibold underline underline-offset-4">{details?.title}</Link>;
  switch (action) {
    case 'product.create': return <>added {product}</>;
    case 'product.update': return <>changed {product}</>;
    case 'product.archive': return <>hid {product}</>;
    case 'product.restore': return <>put {product} back in the shop</>;
    case 'order.status': return <>set order <Link to={`/admin/orders/${target}`} className="font-semibold underline underline-offset-4">{details.orderNumber}</Link> to “{STATUS[details.status].label}”</>;
    case 'user.update':
      if (details.Role) return <>{details.Role === 'Admin' ? 'made a customer an admin' : 'removed an admin'}</>;
      return <>{details.disabled ? 'blocked a customer' : 'unblocked a customer'}</>;
    default: return action;
  }
};

const ActivityPage = () => {
  const [params, setParam] = useListParams();
  const query = useAuditQuery(params);
  return (
    <>
      <AdminHeader title="Activity" />
      <ListTable query={query} columns={['When', 'What happened']} empty="Changes by admins appear here." onPage={(page) => setParam('page', String(page))}>
        {(entry) => <tr key={entry._id}><td className="w-44 whitespace-nowrap text-muted">{formatDateTime(entry.createdAt)}</td><td><span className="font-semibold">{entry.admin?.firstName ?? 'An admin'}</span> {describe(entry)}</td></tr>}
      </ListTable>
    </>
  );
};

export default ActivityPage;
