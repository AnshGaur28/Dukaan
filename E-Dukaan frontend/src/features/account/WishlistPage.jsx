import { ButtonLink, EmptyState, ErrorState } from '../../components/ui';
import { useTitle } from '../../lib/hooks';
import { useWishlistQuery } from '../auth/authApi';
import { ProductGrid } from '../catalog/ProductCard';

const WishlistPage = () => {
  useTitle('Wishlist');
  const { data, isLoading, error, refetch } = useWishlistQuery();
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (data?.length === 0) return <EmptyState title="Nothing saved yet" action={<ButtonLink to="/products">Look around</ButtonLink>}>Tap the heart on a product to keep it here.</EmptyState>;
  return (
    <div className="page py-8 sm:py-10">
      <h1 className="display mb-8 text-3xl sm:text-4xl">Wishlist</h1>
      <ProductGrid products={data} loading={isLoading} count={4} />
    </div>
  );
};

export default WishlistPage;
