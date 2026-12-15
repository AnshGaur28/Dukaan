import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { toast } from 'sonner';
import { Face } from '../../components/Logo';
import { Button, ConfirmModal, ErrorState, PageLoader } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import { formatDateTime, formatPrice } from '../../lib/format';
import { useTitle } from '../../lib/hooks';
import { useShopConfigQuery } from '../catalog/catalogApi';
import { openChat } from '../support/chat';
import { OrderFacts, OrderItems, OrderTimeline, StatusBadge } from './OrderParts';
import { useCancelOrderMutation, useOrderQuery, useStartPaymentMutation } from './orderApi';
import { CANCELLABLE } from './orderStatus';

const OrderPage = () => {
  const { id } = useParams();
  const { state } = useLocation();
  const { data: order, error, refetch } = useOrderQuery(id);
  const { data: config } = useShopConfigQuery();
  const [startPayment, paying] = useStartPaymentMutation();
  const [cancelOrder, cancelling] = useCancelOrderMutation();
  const [isCancelOpen, setCancelOpen] = useState(false);
  useTitle(order && `Order ${order.orderNumber}`);

  if (error && !order) return <ErrorState error={error} onRetry={error.status === 404 ? undefined : refetch} />;
  if (!order) return <PageLoader />;

  const pay = async () => {
    try {
      const { url } = await startPayment(id).unwrap();
      window.location.assign(url);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
      refetch();
    }
  };
  const cancel = async () => {
    try {
      await cancelOrder(id).unwrap();
      toast.success('Your order is cancelled');
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
    setCancelOpen(false);
  };

  return (
    <div className="page py-8 sm:py-10">
      {state?.isNew && order.status === 'PLACED' && (
        <div className="relative mb-8 overflow-hidden rounded-lg bg-marigold p-6 sm:p-8">
          <Face className="absolute -right-4 -bottom-10 h-40 text-saffron" />
          <p className="display text-2xl sm:text-3xl">Dhanyavaad, it is ordered!</p>
          <p className="relative mt-2 max-w-md">We will let you know when it ships.{order.payment.method === 'cod' && ` You pay ${formatPrice(order.total)} when it arrives.`}</p>
        </div>
      )}
      <Link to="/orders" className="text-sm text-muted hover:underline">All orders</Link>
      <div className="mt-1 mb-8 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="display text-2xl sm:text-3xl">{order.orderNumber}</h1>
        <StatusBadge status={order.status} />
      </div>
      {order.status === 'PENDING_PAYMENT' && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-ink/25 p-5">
          <p><span className="font-semibold">This order is not paid yet.</span> We keep your items until {formatDateTime(order.expiresAt)}.</p>
          <Button onClick={pay} loading={paying.isLoading}>Pay {formatPrice(order.total)}</Button>
        </div>
      )}
      <div className="grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-16">
        <div className="grid h-fit gap-10">
          <section aria-label="Progress"><OrderTimeline order={order} /></section>
          <section aria-label="Items">
            <OrderItems items={order.items}>
              {(item) => order.status === 'DELIVERED' && <Link to={`/products/${item.product}#reviews`} className="mt-1 inline-block text-sm font-semibold underline underline-offset-4">Write a review</Link>}
            </OrderItems>
          </section>
        </div>
        <div className="grid h-fit gap-4">
          <OrderFacts order={order} />
          {config?.chat && <Button look="outline" onClick={openChat}>Ask about this order</Button>}
          {CANCELLABLE.includes(order.status) && <Button look="danger" onClick={() => setCancelOpen(true)}>Cancel order</Button>}
        </div>
      </div>
      <ConfirmModal open={isCancelOpen} onClose={() => setCancelOpen(false)} onConfirm={cancel} loading={cancelling.isLoading} title="Cancel this order?" confirm="Cancel order">
        {order.payment.status === 'PAID' ? `Your ${formatPrice(order.total)} goes back to the way you paid.` : 'You have not paid anything, so there is nothing to refund.'}
      </ConfirmModal>
    </div>
  );
};

export default OrderPage;
