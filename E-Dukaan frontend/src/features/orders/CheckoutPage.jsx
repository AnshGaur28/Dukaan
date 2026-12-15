import { Banknote, CreditCard, Plus } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button, ErrorState, PageLoader } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import { formatPrice, plural } from '../../lib/format';
import { useTitle } from '../../lib/hooks';
import { AddressForm } from '../account/AddressForm';
import { useAddressesQuery } from '../auth/authApi';
import { PriceSummary } from '../cart/CartPage';
import { useCart } from '../cart/useCart';
import { imageAt } from '../catalog/ProductCard';
import { useShopConfigQuery } from '../catalog/catalogApi';
import { AddressText } from './OrderParts';
import { usePlaceOrderMutation, useStartPaymentMutation } from './orderApi';

const Option = ({ children, ...props }) => (
  <label className="flex gap-4 rounded-lg border border-ink/25 p-4 hover:border-ink has-checked:border-ink has-checked:ring-1 has-checked:ring-ink has-disabled:cursor-not-allowed has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
    <input type="radio" className="mt-1 size-4 shrink-0 accent-ink" {...props} />
    <span className="flex-1">{children}</span>
  </label>
);

const CheckoutPage = () => {
  useTitle('Checkout');
  const navigate = useNavigate();
  const cart = useCart();
  const { data: addresses, isLoading, error, refetch } = useAddressesQuery();
  const { data: config } = useShopConfigQuery();
  // Stays the same when the button is pressed twice, so there is only one order
  const [checkoutId] = useState(() => crypto.randomUUID());
  const [selectedId, setSelectedId] = useState(null);
  const [isAdding, setAdding] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [isLeaving, setLeaving] = useState(false);
  const [placeOrder, placing] = usePlaceOrderMutation();
  const [startPayment] = useStartPaymentMutation();

  if (isLeaving || isLoading || cart.isLoading) return <PageLoader />;
  if (error || cart.error) return <ErrorState error={error || cart.error} onRetry={error ? refetch : cart.refetch} />;
  if (cart.items.length === 0 || cart.items.some((item) => !item.available)) return <Navigate to="/cart" replace />;

  const addressId = addresses.some((address) => address._id === selectedId) ? selectedId : addresses[0]?._id;
  const showForm = isAdding || addresses.length === 0;

  const submit = async () => {
    try {
      const order = await placeOrder({ addressId, paymentMethod, checkoutId, expectedTotal: cart.total }).unwrap();
      setLeaving(true);
      if (paymentMethod === 'online') {
        try {
          const { url } = await startPayment(order._id).unwrap();
          window.location.assign(url);
          return;
        } catch (failure) {
          toast.error(getErrorMessage(failure)); // The order page has a button to try again
        }
      }
      navigate(`/orders/${order._id}`, { replace: true, state: { isNew: true } });
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  };

  return (
    <div className="page py-8 sm:py-10">
      <h1 className="display mb-8 text-3xl sm:text-4xl">Checkout</h1>
      <div className="grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-16">
        <div className="grid h-fit gap-10">
          <section>
            <h2 className="mb-4 text-xl font-bold">Where should it go?</h2>
            {showForm ? (
              <AddressForm
                onSaved={(address) => { setSelectedId(address._id); setAdding(false); }}
                onCancel={addresses.length > 0 ? () => setAdding(false) : undefined}
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((address) => (
                  <Option key={address._id} name="address" checked={address._id === addressId} onChange={() => setSelectedId(address._id)}><AddressText address={address} /></Option>
                ))}
                <button type="button" onClick={() => setAdding(true)} className="flex min-h-24 items-center justify-center gap-2 rounded-lg border border-dashed border-ink/40 font-semibold hover:border-ink">
                  <Plus className="size-5" aria-hidden="true" /> New address
                </button>
              </div>
            )}
          </section>
          <section>
            <h2 className="mb-4 text-xl font-bold">How would you like to pay?</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Option name="payment" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')}>
                <span className="flex items-center gap-2 font-semibold"><Banknote className="size-5" aria-hidden="true" /> Cash on delivery</span>
                <span className="text-sm text-muted">Pay when your parcel arrives.</span>
              </Option>
              <Option name="payment" disabled={!config?.onlinePayment} checked={paymentMethod === 'online'} onChange={() => setPaymentMethod('online')}>
                <span className="flex items-center gap-2 font-semibold"><CreditCard className="size-5" aria-hidden="true" /> Pay online</span>
                <span className="text-sm text-muted">{config && !config.onlinePayment ? 'Not available right now.' : 'UPI, card or net banking through Razorpay.'}</span>
              </Option>
            </div>
          </section>
        </div>
        <aside className="h-fit rounded-lg bg-mist p-6 lg:sticky lg:top-24" aria-label="Your order">
          <h2 className="mb-4 text-lg font-bold">{plural(cart.count, 'item')}</h2>
          <ul className="mb-5 grid gap-3">
            {cart.items.map((item) => (
              <li key={`${item.product._id}-${item.size}`} className="flex items-center gap-3 text-sm">
                <img src={imageAt(item.product.imageUrl, 200)} alt="" className="h-16 w-12 rounded-sm object-cover object-top" />
                <span className="min-w-0 flex-1"><span className="line-clamp-2 font-semibold">{item.product.title}</span><span className="text-muted">Size {item.size}, quantity {item.quantity}</span></span>
                <span className="tabular-nums">{formatPrice(item.total)}</span>
              </li>
            ))}
          </ul>
          <PriceSummary {...cart} />
          <Button size="lg" className="mt-6 w-full" onClick={submit} loading={placing.isLoading} disabled={showForm}>
            {paymentMethod === 'online' ? `Pay ${formatPrice(cart.total)}` : 'Place order'}
          </Button>
          {showForm && <p className="mt-2 text-center text-sm text-muted">Save your address first.</p>}
        </aside>
      </div>
    </div>
  );
};

export default CheckoutPage;
