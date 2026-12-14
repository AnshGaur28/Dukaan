import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ButtonLink, EmptyState, ErrorState, PageLoader, Pagination } from '../../components/ui';
import { formatDate, formatPrice, plural } from '../../lib/format';
import { useTitle } from '../../lib/hooks';
import { imageAt } from '../catalog/ProductCard';
import { StatusBadge } from './OrderParts';
import { useOrdersQuery } from './orderApi';

const OrdersPage = () => {
  useTitle('Your orders');
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useOrdersQuery(page);
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data) return <PageLoader />;
  if (data.total === 0) return <EmptyState title="No orders yet" action={<ButtonLink to="/products">Start shopping</ButtonLink>}>Once you order something, you can follow it here.</EmptyState>;

  return (
    <div className="page max-w-4xl py-8 sm:py-10">
      <h1 className="display mb-8 text-3xl sm:text-4xl">Your orders</h1>
      <ul className="grid gap-4">
        {data.items.map((order) => (
          <li key={order._id}>
            <Link to={`/orders/${order._id}`} className="group flex items-center gap-4 rounded-lg border border-line p-4 hover:border-ink sm:p-5">
              <span className="flex -space-x-8">
                {order.items.slice(0, 2).map((item) => <img key={`${item.product}-${item.size}`} src={imageAt(item.imageUrl, 200)} alt="" className="h-20 w-15 rounded-md border-2 border-white object-cover object-top" />)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 font-semibold">{order.items[0].title}{order.items.length > 1 && ` and ${order.items.length - 1} more`}</span>
                <span className="block text-sm text-muted">{formatDate(order.createdAt)}, {plural(order.items.reduce((sum, item) => sum + item.quantity, 0), 'item')}, {formatPrice(order.total)}</span>
                <span className="mt-2 block"><StatusBadge status={order.status} /></span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Pagination page={data.page} pages={data.pages} onChange={setPage} />
    </div>
  );
};

export default OrdersPage;
