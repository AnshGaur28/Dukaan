import { Minus, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ButtonLink, EmptyState, ErrorState, PageLoader, Price } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import { formatPrice, plural } from '../../lib/format';
import { useTitle } from '../../lib/hooks';
import { imageAt } from '../catalog/ProductCard';
import { useCart } from './useCart';

export const PriceSummary = ({ subtotal, discount, total }) => (
  <dl className="grid gap-2 tabular-nums">
    <div className="flex justify-between"><dt className="text-muted">MRP</dt><dd>{formatPrice(subtotal)}</dd></div>
    {discount > 0 && <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd className="text-leaf">−{formatPrice(discount)}</dd></div>}
    <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>Free</dd></div>
    <div className="mt-2 flex justify-between border-t border-line pt-4 text-xl font-bold"><dt>Total</dt><dd>{formatPrice(total)}</dd></div>
  </dl>
);

const CartItem = ({ item, cart }) => {
  const { product, size, quantity, maxQuantity, available } = item;
  const run = (change) => change.catch((error) => toast.error(getErrorMessage(error)));
  const stepper = 'grid size-10 place-items-center hover:bg-mist disabled:opacity-30';

  return (
    <li className="flex gap-4 py-6 first:pt-0 sm:gap-6">
      <Link to={`/products/${product._id}`} className="h-36 w-27 shrink-0 overflow-hidden rounded-md bg-mist"><img src={imageAt(product.imageUrl, 400)} alt="" className="size-full object-cover object-top" /></Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-sm text-muted">{product.brand}</p>
        <h2 className="leading-snug font-semibold"><Link to={`/products/${product._id}`} className="hover:underline">{product.title}</Link></h2>
        <p className="mb-1 text-sm text-muted">Size {size}</p>
        <Price {...product} />
        {!available && <p className="mt-1 text-sm font-semibold text-brand-deep">{maxQuantity ? `Only ${maxQuantity} left, please lower the quantity` : 'Sold out, please remove it'}</p>}
        <div className="mt-auto flex items-center gap-3 pt-3">
          <div className="flex items-center rounded-md border border-ink/25">
            <button type="button" className={stepper} disabled={quantity <= 1 || cart.isChanging} onClick={() => run(cart.setQuantity(item, Math.max(1, Math.min(quantity - 1, maxQuantity || 1))))} aria-label={`One less of ${product.title}`}><Minus className="size-4" aria-hidden="true" /></button>
            <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">{quantity}</span>
            <button type="button" className={stepper} disabled={quantity >= maxQuantity || cart.isChanging} onClick={() => run(cart.setQuantity(item, quantity + 1))} aria-label={`One more of ${product.title}`}><Plus className="size-4" aria-hidden="true" /></button>
          </div>
          <button type="button" className="grid size-10 place-items-center rounded-md text-muted hover:bg-mist hover:text-ink" disabled={cart.isChanging} onClick={() => run(cart.remove(item))} aria-label={`Remove ${product.title}`}><Trash2 className="size-5" aria-hidden="true" /></button>
        </div>
      </div>
    </li>
  );
};

const CartPage = () => {
  useTitle('Cart');
  const cart = useCart();
  if (cart.isLoading) return <PageLoader />;
  if (cart.error) return <ErrorState error={cart.error} onRetry={cart.refetch} />;
  if (cart.items.length === 0) {
    return <EmptyState title="Your cart is empty" action={<ButtonLink to="/products">Find something nice</ButtonLink>}>Whatever you add stays here, also without an account.</EmptyState>;
  }
  const canCheckOut = cart.items.every((item) => item.available);

  return (
    <div className="page py-8 sm:py-10">
      <h1 className="display mb-8 text-3xl sm:text-4xl">Cart</h1>
      <div className="grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-16">
        <ul className="divide-y divide-line">
          {cart.items.map((item) => <CartItem key={`${item.product._id}-${item.size}`} item={item} cart={cart} />)}
        </ul>
        <aside className="h-fit rounded-lg bg-mist p-6 lg:sticky lg:top-24" aria-label="Summary">
          <h2 className="mb-4 text-lg font-bold">{plural(cart.count, 'item')}</h2>
          <PriceSummary {...cart} />
          {canCheckOut ? (
            <ButtonLink to="/checkout" size="lg" className="mt-6 w-full">Check out</ButtonLink>
          ) : (
            <p className="mt-6 text-sm font-semibold text-brand-deep">Change the marked items to continue.</p>
          )}
        </aside>
      </div>
    </div>
  );
};

export default CartPage;
