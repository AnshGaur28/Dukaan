import { Check, X } from 'lucide-react';
import { Link } from 'react-router';
import { formatDateTime, formatPrice } from '../../lib/format';
import { imageAt } from '../catalog/ProductCard';
import { PriceSummary } from '../cart/CartPage';
import { PAYMENT_METHOD, PAYMENT_STATUS, STATUS } from './orderStatus';

const STEPS = ['PLACED', 'CONFIRMED', 'SHIPPED', 'DELIVERED'];

export const StatusBadge = ({ status }) => (
  <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap ${STATUS[status].look}`}>{STATUS[status].label}</span>
);

/** What happened so far, followed by the steps that are still to come. */
export const OrderTimeline = ({ order }) => {
  const isCancelled = order.status === 'CANCELLED';
  const reached = order.history.map((step) => ({ ...step, done: true }));
  const open = isCancelled ? [] : STEPS.filter((status) => !order.history.some((step) => step.status === status)).map((status) => ({ status }));
  const steps = [...reached, ...open];

  return (
    <ol>
      {steps.map(({ status, at, note, done }, index) => (
        <li key={status} className="relative flex gap-4 pb-6 last:pb-0">
          {index < steps.length - 1 && <span className={`absolute top-7 bottom-0 left-3.5 w-0.5 -translate-x-1/2 ${steps[index + 1].done ? 'bg-leaf' : 'bg-line'}`} />}
          <span className={`grid size-7 shrink-0 place-items-center rounded-full ${status === 'CANCELLED' ? 'bg-brand-deep text-white' : done ? 'bg-leaf text-white' : 'border-2 border-line bg-white'}`}>
            {status === 'CANCELLED' ? <X className="size-4" aria-hidden="true" /> : done && <Check className="size-4" aria-hidden="true" />}
          </span>
          <div className={done ? '' : 'text-muted'}>
            <p className="font-semibold">{status === 'PENDING_PAYMENT' && index < order.history.length - 1 ? 'Order started' : STATUS[status].label}{!done && <span className="sr-only"> (not yet)</span>}</p>
            {at && <p className="text-sm text-muted">{formatDateTime(at)}</p>}
            {note && <p className="text-sm">{note}</p>}
            {status === 'SHIPPED' && order.tracking?.number && <p className="text-sm">{order.tracking.carrier}, tracking number <span className="font-semibold">{order.tracking.number}</span></p>}
          </div>
        </li>
      ))}
    </ol>
  );
};

export const OrderItems = ({ items, children }) => (
  <ul className="divide-y divide-line">
    {items.map((item) => (
      <li key={`${item.product}-${item.size}`} className="flex gap-4 py-4 first:pt-0">
        <Link to={`/products/${item.product}`} className="h-24 w-18 shrink-0 overflow-hidden rounded-md bg-mist"><img src={imageAt(item.imageUrl, 300)} alt="" className="size-full object-cover object-top" /></Link>
        <div className="min-w-0 flex-1">
          <Link to={`/products/${item.product}`} className="font-semibold hover:underline">{item.title}</Link>
          <p className="text-sm text-muted">Size {item.size}, quantity {item.quantity}</p>
          {children?.(item)}
        </div>
        <p className="font-semibold tabular-nums">{formatPrice(item.discountedPrice * item.quantity)}</p>
      </li>
    ))}
  </ul>
);

export const AddressText = ({ address }) => (
  <address className="not-italic">
    <span className="font-semibold">{address.firstname} {address.lastname}</span><br />
    {address.address}<br />
    {address.city}, {address.state} {address.postalcode}<br />
    Phone {address.phone_no}
  </address>
);

export const OrderFacts = ({ order }) => (
  <div className="grid h-fit gap-6 rounded-lg bg-mist p-6">
    <section><h2 className="mb-2 font-bold">Deliver to</h2><AddressText address={order.shippingAddress} /></section>
    <section>
      <h2 className="mb-2 font-bold">Payment</h2>
      <p>{PAYMENT_METHOD[order.payment.method]}</p>
      {!(order.status === 'CANCELLED' && order.payment.status === 'PENDING') && <p className="text-muted">{PAYMENT_STATUS[order.payment.status]}</p>}
    </section>
    <section className="border-t border-line pt-5"><PriceSummary {...order} /></section>
  </div>
);
