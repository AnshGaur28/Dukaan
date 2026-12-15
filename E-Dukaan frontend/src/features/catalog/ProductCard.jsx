import { Link } from 'react-router';
import { Price, Skeleton, Stars } from '../../components/ui';
import { WishlistButton } from './WishlistButton';

/** The photo to show at about `size` pixels wide. Uploads and sample photos come in 1200 and 400. */
export const imageAt = (url, size) => (size <= 400 ? url.replace(/-1200\.webp$/, '-400.webp') : url);

/** Lets the browser pick the small photo on narrow screens. */
const sourcesOf = (url) => (url.endsWith('-1200.webp') ? `${imageAt(url, 400)} 400w, ${url} 1200w` : undefined);

export const ProductCard = ({ product }) => {
  const isSoldOut = product.sizes.every((size) => size.quantity === 0);
  return (
    <article className="group relative">
      <div className="relative aspect-3/4 overflow-hidden rounded-md bg-mist">
        <img
          src={imageAt(product.imageUrl, 800)}
          srcSet={sourcesOf(product.imageUrl)}
          sizes="(min-width: 1024px) 25vw, 50vw"
          alt=""
          loading="lazy"
          className={`size-full object-cover object-top mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.03] ${isSoldOut ? 'opacity-50' : ''}`}
        />
        {isSoldOut && <span className="absolute bottom-3 left-3 rounded-sm bg-ink px-2 py-1 text-sm font-semibold text-white">Sold out</span>}
      </div>
      <div className="mt-3">
        <p className="text-sm text-muted">{product.brand}</p>
        <h3 className="mb-1 line-clamp-2 leading-snug font-semibold">
          <Link to={`/products/${product._id}`} className="after:absolute after:inset-0">{product.title}</Link>
        </h3>
        <Price {...product} />
        {product.numRatings > 0 && (
          <p className="mt-1 flex items-center gap-1 text-sm text-muted"><Stars rating={product.ratingAverage} /> {product.numRatings}</p>
        )}
      </div>
      <WishlistButton product={product} className="absolute top-2 right-2" />
    </article>
  );
};

export const PRODUCT_GRID = 'grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4';

export const ProductGrid = ({ products, loading, count = 8 }) => (
  <div className={PRODUCT_GRID} aria-busy={loading}>
    {loading
      ? Array.from({ length: count }, (_, index) => (
          <div key={index}>
            <Skeleton className="aspect-3/4" />
            <Skeleton className="mt-3 h-4 w-1/3" />
            <Skeleton className="mt-2 h-5 w-4/5" />
          </div>
        ))
      : products.map((product) => <ProductCard key={product._id} product={product} />)}
  </div>
);
