export const STATUS = {
  PENDING_PAYMENT: { label: 'Waiting for payment', look: 'bg-marigold/35 text-ink' },
  PLACED: { label: 'Placed', look: 'bg-mist text-ink' },
  CONFIRMED: { label: 'Confirmed', look: 'bg-mist text-ink' },
  SHIPPED: { label: 'On its way', look: 'bg-saffron/20 text-ink' },
  DELIVERED: { label: 'Delivered', look: 'bg-leaf/12 text-leaf' },
  CANCELLED: { label: 'Cancelled', look: 'bg-brand/10 text-brand-deep' },
};

export const PAYMENT_STATUS = { PENDING: 'Not paid yet', PAID: 'Paid', REFUND_PENDING: 'Refund on its way', REFUNDED: 'Refunded' };
export const PAYMENT_METHOD = { online: 'Online', cod: 'Cash on delivery' };
export const CANCELLABLE = ['PENDING_PAYMENT', 'PLACED', 'CONFIRMED'];
