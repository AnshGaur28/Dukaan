import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { Button, ConfirmModal, ErrorState, Field, Modal, PageLoader } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import { formatDateTime } from '../../lib/format';
import { OrderFacts, OrderItems, OrderTimeline, StatusBadge } from '../orders/OrderParts';
import { CANCELLABLE } from '../orders/orderStatus';
import { useAdminOrderQuery, useSetOrderStatusMutation } from './adminApi';
import { AdminHeader, Panel } from './parts';

const NEXT = {
  PLACED: { status: 'CONFIRMED', label: 'Confirm order' },
  CONFIRMED: { status: 'SHIPPED', label: 'Mark as shipped' },
  SHIPPED: { status: 'DELIVERED', label: 'Mark as delivered' },
};

const OrderPage = () => {
  const { id } = useParams();
  const { data: order, error, refetch } = useAdminOrderQuery(id);
  const [setStatus, { isLoading }] = useSetOrderStatusMutation();
  const [dialog, setDialog] = useState(null);
  if (error && !order) return <ErrorState error={error} onRetry={refetch} />;
  if (!order) return <PageLoader />;
  const next = NEXT[order.status];

  const change = async (status, tracking) => {
    try {
      await setStatus({ id, status, tracking }).unwrap();
      toast.success('Saved. The customer was told about it.');
    } catch (failure) {
      toast.error(getErrorMessage(failure));
      refetch();
    }
    setDialog(null);
  };
  const ship = (event) => {
    event.preventDefault();
    const { carrier, number } = Object.fromEntries(new FormData(event.currentTarget));
    change('SHIPPED', carrier && number ? { carrier, number } : undefined);
  };

  return (
    <>
      <Link to="/admin/orders" className="text-sm text-muted hover:underline">All orders</Link>
      <AdminHeader title={order.orderNumber}>
        {CANCELLABLE.includes(order.status) && <Button look="danger" size="sm" onClick={() => setDialog('cancel')}>Cancel order</Button>}
        {next && <Button size="sm" loading={isLoading} onClick={() => (next.status === 'SHIPPED' ? setDialog('ship') : change(next.status))}>{next.label}</Button>}
      </AdminHeader>
      <div className="grid gap-4 xl:grid-cols-[1fr_22rem]">
        <div className="grid h-fit gap-4">
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p><span className="font-semibold">{order.user ? `${order.user.firstName} ${order.user.lastName}` : 'Deleted account'}</span><br /><span className="text-muted">{order.user?.email}</span></p>
              <p className="text-sm text-muted">{formatDateTime(order.createdAt)}</p>
              <StatusBadge status={order.status} />
            </div>
          </Panel>
          <Panel title="Items"><OrderItems items={order.items} /></Panel>
        </div>
        <div className="grid h-fit gap-4">
          <Panel title="Progress"><OrderTimeline order={order} /></Panel>
          <div className="rounded-lg border border-line bg-white *:bg-white"><OrderFacts order={order} /></div>
        </div>
      </div>
      <Modal open={dialog === 'ship'} onClose={() => setDialog(null)} title="Ship this order">
        <form onSubmit={ship} className="grid gap-5">
          <Field label="Courier" name="carrier" optional maxLength={60} placeholder="Delhivery" />
          <Field label="Tracking number" name="number" optional maxLength={60} />
          <Button type="submit" loading={isLoading}>Mark as shipped</Button>
        </form>
      </Modal>
      <ConfirmModal open={dialog === 'cancel'} onClose={() => setDialog(null)} onConfirm={() => change('CANCELLED')} loading={isLoading} title="Cancel this order?" confirm="Cancel order">
        The items go back into stock and the customer is told.{order.payment.status === 'PAID' && ' The payment is refunded.'}
      </ConfirmModal>
    </>
  );
};

export default OrderPage;
