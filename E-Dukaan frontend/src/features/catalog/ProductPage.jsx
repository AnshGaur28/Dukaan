import { Banknote, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { Button, ErrorState, Price, Skeleton, Stars } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import { plural } from '../../lib/format';
import { useTitle } from '../../lib/hooks';
import { useCart } from '../cart/useCart';
import { Reviews } from '../reviews/Reviews';
import { ProductGrid, imageAt } from './ProductCard';
import { WishlistButton } from './WishlistButton';
import { useProductQuery, useSimilarProductsQuery } from './catalogApi';

const Gallery = ({ product }) => {
  const images = [product.imageUrl, ...(product.images ?? [])];
  const [selected, setSelected] = useState(0);
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row lg:sticky lg:top-24 lg:self-start">
      {images.length > 1 && (
        <div className="flex gap-3 sm:flex-col">
          {images.map((image, index) => (
            <button key={image} type="button" onClick={() => setSelected(index)} aria-label={`Show photo ${index + 1}`} aria-pressed={selected === index} className="h-20 w-15 overflow-hidden rounded-md border-2 border-transparent aria-pressed:border-ink">
              <img src={imageAt(image, 200)} alt="" className="size-full object-cover object-top" />
            </button>
          ))}
        </div>
      )}
      <div className="relative aspect-3/4 flex-1 overflow-hidden rounded-lg bg-mist">
        <img src={imageAt(images[selected], 1200)} alt={product.title} className="size-full object-cover object-top mix-blend-multiply" />
        <WishlistButton product={product} className="absolute top-3 right-3" />
      </div>
    </div>
  );
};

const BuyBox = ({ product }) => {
  const [size, setSize] = useState(null);
  const [needsSize, setNeedsSize] = useState(false);
  const cart = useCart();
  const navigate = useNavigate();
  const isSoldOut = product.sizes.every((item) => item.quantity === 0);
  const stock = product.sizes.find((item) => item.name === size)?.quantity;

  const addToCart = async () => {
    if (!size) return setNeedsSize(true);
    try {
      await cart.add({ product, size });
      toast.success('Added to your cart', { description: `${product.title}, size ${size}`, action: { label: 'View cart', onClick: () => navigate('/cart') } });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="mt-8">
      <fieldset>
        <legend className="mb-3 font-bold">Size</legend>
        <div className="flex flex-wrap gap-2">
          {product.sizes.map((item) => (
            <label
              key={item.name}
              className="grid h-12 min-w-14 place-items-center rounded-md border border-ink/25 px-4 font-semibold hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-white has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:text-ink/35 has-disabled:line-through has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
            >
              <input type="radio" name="size" className="sr-only" disabled={item.quantity === 0} checked={size === item.name} onChange={() => { setSize(item.name); setNeedsSize(false); }} />
              {item.name}
            </label>
          ))}
        </div>
        <p className={`mt-2 min-h-6 text-sm font-medium ${needsSize ? 'text-brand-deep' : 'text-muted'}`} role="status">
          {needsSize ? 'Choose a size first' : stock <= 5 ? `Only ${stock} left` : ''}
        </p>
      </fieldset>
      <Button size="lg" className="mt-3 w-full sm:w-auto sm:min-w-72" onClick={addToCart} loading={cart.isChanging} disabled={isSoldOut}>
        {isSoldOut ? 'Sold out' : 'Add to cart'}
      </Button>
    </div>
  );
};

const ProductPage = () => {
  const { id } = useParams();
  const { data: product, error, refetch } = useProductQuery(id);
  const { data: similar } = useSimilarProductsQuery(id);
  useTitle(product?.title);

  if (error) return <ErrorState error={error} onRetry={error.status === 404 ? undefined : refetch} />;
  if (!product) {
    return (
      <div className="page grid gap-10 py-10 lg:grid-cols-2"><Skeleton className="aspect-3/4" /><div className="grid content-start gap-4"><Skeleton className="h-10 w-4/5" /><Skeleton className="h-8 w-1/3" /><Skeleton className="h-40" /></div></div>
    );
  }

  return (
    <div className="page py-6 sm:py-10">
      <nav className="mb-6 text-sm text-muted" aria-label="You are here">
        <Link to="/" className="hover:underline">Home</Link> /{' '}
        <Link to={`/products?category=${product.category?.name}`} className="hover:underline">{product.category?.label ?? 'Products'}</Link>
      </nav>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <Gallery key={product._id} product={product} />
        <div>
          <p className="text-lg text-muted">{product.brand}</p>
          <h1 className="mt-1 text-3xl leading-tight font-bold sm:text-4xl">{product.title}</h1>
          {product.numRatings > 0 && (
            <a href="#reviews" className="mt-3 inline-flex items-center gap-2 rounded-sm text-sm underline-offset-4 hover:underline">
              <Stars rating={product.ratingAverage} /> {product.ratingAverage.toFixed(1)} from {plural(product.numRatings, 'review')}
            </a>
          )}
          <div className="mt-5"><Price {...product} large /><p className="mt-1 text-sm text-muted">All taxes included, free delivery</p></div>
          <BuyBox key={product._id} product={product} />
          <ul className="mt-8 grid gap-3 rounded-lg bg-mist p-5">
            <li className="flex gap-3"><Banknote className="mt-0.5 size-5 shrink-0" aria-hidden="true" /> Pay in cash when it arrives</li>
            <li className="flex gap-3"><RotateCcw className="mt-0.5 size-5 shrink-0" aria-hidden="true" /> Cancel for free until it ships</li>
          </ul>
          <h2 className="mt-8 font-bold">About this product</h2>
          <p className="mt-2 max-w-prose whitespace-pre-line text-ink/85">{product.description}</p>
          {product.color && <p className="mt-3"><span className="text-muted">Colour:</span> {product.color.replace(/^./, (char) => char.toUpperCase())}</p>}
        </div>
      </div>
      <Reviews key={`reviews-${product._id}`} product={product} />
      {similar?.length > 0 && (
        <section className="mt-16">
          <h2 className="display mb-6 text-2xl sm:text-3xl">More like this</h2>
          <ProductGrid products={similar.slice(0, 4)} />
        </section>
      )}
    </div>
  );
};

export default ProductPage;
