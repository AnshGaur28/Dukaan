import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { Face } from '../../components/Logo';
import { ButtonLink, ErrorState, Skeleton } from '../../components/ui';
import { useTitle } from '../../lib/hooks';
import { ProductGrid, imageAt } from './ProductCard';
import { useCategoriesQuery, useProductsQuery } from './catalogApi';

const PROMISES = [
  ['Pay when it arrives', 'Choose cash on delivery for any order.'],
  ['Cancel until it ships', 'Changed your mind? Online payments go back to you automatically.'],
  ['Know where it is', 'Every step shows up in your account and in your inbox.'],
];

const Hero = ({ categories }) => (
  <section className="relative overflow-hidden bg-marigold">
    <div className="pointer-events-none absolute inset-0 grid grid-cols-6 gap-10 p-6 text-saffron/30 lg:grid-cols-12" aria-hidden="true">
      {Array.from({ length: 48 }, (_, index) => <Face key={index} className={`size-14 ${index % 2 ? 'rotate-12' : '-rotate-6'}`} />)}
    </div>
    <div className="page relative grid items-end gap-8 pt-12 sm:pt-16 lg:grid-cols-[1.05fr_1fr]">
      <div className="pb-2 lg:pb-20">
        <h1 className="display text-5xl sm:text-6xl xl:text-7xl">Kurtas and dresses with some colour in them</h1>
        <p className="mt-5 max-w-md text-lg">Bright cottons, easy fits and prices that still feel like your neighbourhood dukaan.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          {categories?.slice(0, 2).map((category, index) => (
            <ButtonLink key={category._id} to={`/products?category=${category.name}`} look={index ? 'outline' : 'dark'} size="lg">Shop {category.label.toLowerCase()}</ButtonLink>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 items-end gap-4 sm:gap-6">
        {categories?.slice(0, 2).map((category, index) => (
          <Link key={category._id} to={`/products?category=${category.name}`} tabIndex={-1} aria-hidden="true" className={`overflow-hidden rounded-t-full border-8 border-b-0 border-white bg-white ${index ? 'h-72 sm:h-96 lg:h-[29rem]' : 'h-60 sm:h-80 lg:h-96'}`}>
            <img src={imageAt(category.imageUrl, 1000)} alt="" className="size-full object-cover object-top" />
          </Link>
        ))}
      </div>
    </div>
  </section>
);

const ProductRow = ({ title, link, sort }) => {
  const { data, isLoading, error, refetch } = useProductsQuery({ sort, limit: 4, inStock: true });
  if (data?.total === 0) return null;
  return (
    <section className="page mt-16 sm:mt-20">
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 className="display text-2xl sm:text-3xl">{title}</h2>
        <Link to={link} className="group flex shrink-0 items-center gap-1 rounded-sm font-semibold underline-offset-4 hover:underline">
          See all <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      </div>
      {error ? <ErrorState error={error} onRetry={refetch} /> : <ProductGrid products={data?.items} loading={isLoading} count={4} />}
    </section>
  );
};

const HomePage = () => {
  useTitle();
  const { data: categories, isLoading } = useCategoriesQuery();
  const filled = categories?.filter((category) => category.productCount > 0);
  return (
    <>
      {isLoading ? <Skeleton className="h-[34rem] rounded-none" /> : <Hero categories={filled} />}
      <ProductRow title="Popular in the shop" link="/products?sort=popular" sort="popular" />
      <ProductRow title="Biggest discounts" link="/products?sort=discount" sort="discount" />
      <section className="mt-16 bg-ink text-white sm:mt-20">
        <div className="page grid gap-8 py-12 md:grid-cols-3">
          {PROMISES.map(([title, text]) => (
            <div key={title}>
              <h2 className="text-xl font-bold text-marigold">{title}</h2>
              <p className="mt-1 text-white/80">{text}</p>
            </div>
          ))}
        </div>
      </section>
      <ProductRow title="New in" link="/products?sort=newest" sort="newest" />
    </>
  );
};

export default HomePage;
