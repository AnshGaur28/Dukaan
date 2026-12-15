import { Dialog, DialogBackdrop, DialogPanel } from '@headlessui/react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, EmptyState, ErrorState, Pagination, Select } from '../../components/ui';
import { formatPrice, plural } from '../../lib/format';
import { useTitle } from '../../lib/hooks';
import { ProductGrid } from './ProductCard';
import { useCategoriesQuery, useFacetsQuery, useProductsQuery } from './catalogApi';

const SORTS = { popular: 'Most popular', newest: 'Newest first', price_low: 'Price: low to high', price_high: 'Price: high to low', discount: 'Biggest discount' };
const FILTERS = ['colors', 'sizes', 'minPrice', 'maxPrice', 'minDiscount', 'inStock'];
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const SWATCHES = { multicolor: 'conic-gradient(#ea3a36, #ffbe2e, #14724a, #2f6fde, #ea3a36)', beige: '#e3d3b3', maroon: '#7b1f2b', gold: '#d4a73a', 'light blue': '#a9d2ee', 'dark blue': '#1d3470', 'light green': '#b5dca4' };

const splitList = (value) => (value ? value.split(',') : []);
const toTitle = (text) => text.replace(/\b./g, (char) => char.toUpperCase());

/** Price limits at round numbers between the cheapest and the most expensive product. */
const getPriceRanges = ({ minPrice, maxPrice }) => {
  const steps = [500, 1000, 2000, 5000, 10_000].filter((step) => step > minPrice && step < maxPrice);
  if (steps.length === 0) return [];
  return [0, ...steps].map((from, index) => ({ from, to: steps[index] }));
};

const FilterGroup = ({ title, children }) => (
  <fieldset className="border-b border-line py-5 first:pt-0 last:border-0">
    <legend className="float-left mb-3 w-full font-bold">{title}</legend>
    <div className="clear-both">{children}</div>
  </fieldset>
);

const Choice = ({ type = 'checkbox', children, ...props }) => (
  <label className="flex items-center gap-3 py-1">
    <input type={type} className="size-4 accent-ink" {...props} />
    <span className="flex flex-1 items-center gap-2">{children}</span>
  </label>
);

const Filters = ({ facets, params, setFilters }) => {
  const colors = splitList(params.get('colors'));
  const sizes = splitList(params.get('sizes'));
  const ranges = getPriceRanges(facets);
  const toggle = (name, values, value) => setFilters({ [name]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value] });
  const sizeRank = ({ value }) => (SIZE_ORDER.includes(value) ? SIZE_ORDER.indexOf(value) : 99);

  return (
    <div>
      {ranges.length > 0 && (
        <FilterGroup title="Price">
          {[{ label: 'Any price' }, ...ranges].map(({ label, from, to }) => (
            <Choice
              key={label ?? from}
              type="radio"
              name="price"
              checked={Number(params.get('minPrice') || 0) === (from || 0) && (params.get('maxPrice') || '') === String(to ?? '')}
              onChange={() => setFilters({ minPrice: from || null, maxPrice: to ?? null })}
            >
              {label ?? (to ? (from ? `${formatPrice(from)} to ${formatPrice(to)}` : `Under ${formatPrice(to)}`) : `Over ${formatPrice(from)}`)}
            </Choice>
          ))}
        </FilterGroup>
      )}
      {facets.sizes.length > 1 && (
        <FilterGroup title="Size">
          <div className="flex flex-wrap gap-2">
            {[...facets.sizes].sort((a, b) => sizeRank(a) - sizeRank(b)).map(({ value }) => (
              <label key={value} className="grid h-10 min-w-11 place-items-center rounded-md border border-ink/25 px-3 font-semibold has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
                <input type="checkbox" className="sr-only" checked={sizes.includes(value)} onChange={() => toggle('sizes', sizes, value)} />
                {value}
              </label>
            ))}
          </div>
        </FilterGroup>
      )}
      {facets.colors.length > 1 && (
        <FilterGroup title="Colour">
          {facets.colors.map(({ value, count }) => (
            <Choice key={value} checked={colors.includes(value)} onChange={() => toggle('colors', colors, value)}>
              <span className="size-4 rounded-full border border-ink/20" style={{ background: SWATCHES[value] ?? value }} />
              {toTitle(value)}
              <span className="ml-auto text-sm text-muted tabular-nums">{count}</span>
            </Choice>
          ))}
        </FilterGroup>
      )}
      <FilterGroup title="Discount">
        {[0, 30, 50, 70].map((discount) => (
          <Choice key={discount} type="radio" name="discount" checked={Number(params.get('minDiscount') || 0) === discount} onChange={() => setFilters({ minDiscount: discount || null })}>
            {discount ? `${discount}% or more` : 'Any'}
          </Choice>
        ))}
      </FilterGroup>
      <FilterGroup title="Availability">
        <Choice checked={params.get('inStock') === 'true'} onChange={(event) => setFilters({ inStock: event.target.checked || null })}>Hide sold out</Choice>
      </FilterGroup>
    </div>
  );
};

const ProductListPage = () => {
  // The address holds all choices, so a filtered list can be shared and the back button works
  const [params, setParams] = useSearchParams();
  const [isFilterOpen, setFilterOpen] = useState(false);
  const category = params.get('category') || undefined;
  const search = params.get('search') || undefined;
  const { data: categories } = useCategoriesQuery();
  const { data: facets } = useFacetsQuery({ category, search });
  const { data, isFetching, isLoading, error, refetch } = useProductsQuery(Object.fromEntries(params));

  const title = search ? `Results for “${search}”` : (categories?.find((item) => item.name === category)?.label ?? (category ? '' : 'Everything'));
  useTitle(title);

  const setFilters = (changes) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries({ page: null, ...changes })) {
      if (value === null || value.length === 0) next.delete(name);
      else next.set(name, value);
    }
    setParams(next, { preventScrollReset: !('page' in changes) });
  };
  const activeCount = FILTERS.filter((name) => params.has(name)).length;
  const clear = () => setFilters(Object.fromEntries(FILTERS.map((name) => [name, null])));
  const filters = facets && <Filters facets={facets} params={params} setFilters={setFilters} />;

  return (
    <div className="page py-8 sm:py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display min-h-[1em] text-3xl sm:text-4xl">{title}</h1>
          <p className="mt-2 min-h-6 text-muted" aria-live="polite">{data && plural(data.total, 'product')}</p>
        </div>
        <div className="flex gap-2">
          <Button look="outline" size="sm" className="h-10! lg:hidden" onClick={() => setFilterOpen(true)}>
            <SlidersHorizontal className="size-4" aria-hidden="true" /> Filters {activeCount > 0 && `(${activeCount})`}
          </Button>
          <Select label="Sort by" value={params.get('sort') ?? ''} onChange={(event) => setFilters({ sort: event.target.value || null })}>
            {search && <option value="">Best match</option>}
            {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value === 'popular' && !search ? '' : value}>{label}</option>)}
          </Select>
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[14rem_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          {filters}
          {activeCount > 0 && <Button look="outline" size="sm" className="mt-4 w-full" onClick={clear}>Clear filters</Button>}
        </aside>
        <div className={`transition-opacity ${isFetching && !isLoading ? 'opacity-60' : ''}`}>
          {error && <ErrorState error={error} onRetry={refetch} />}
          {!error && data?.total === 0 && (
            <EmptyState title="Nothing matches" action={activeCount > 0 && <Button look="dark" onClick={clear}>Clear filters</Button>}>
              {activeCount > 0 ? 'Try fewer filters.' : 'Try another word, for example a colour or a brand.'}
            </EmptyState>
          )}
          {!error && data?.total !== 0 && <ProductGrid products={data?.items} loading={isLoading} count={12} />}
          {data && <Pagination page={data.page} pages={data.pages} onChange={(page) => setFilters({ page })} />}
        </div>
      </div>

      <Dialog open={isFilterOpen} onClose={setFilterOpen} className="relative z-50 lg:hidden">
        <DialogBackdrop transition className="fixed inset-0 bg-ink/50 transition-opacity duration-200 data-closed:opacity-0" />
        <DialogPanel transition className="fixed inset-y-0 right-0 flex w-[min(22rem,90vw)] flex-col bg-white transition-transform duration-200 data-closed:translate-x-full">
          <div className="flex items-center justify-between border-b border-line p-4">
            <h2 className="text-xl font-bold">Filters</h2>
            <button type="button" className="grid size-11 place-items-center rounded-md hover:bg-mist" onClick={() => setFilterOpen(false)} aria-label="Close filters"><X className="size-5" aria-hidden="true" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">{filters}</div>
          <div className="flex gap-3 border-t border-line p-4">
            <Button look="outline" onClick={clear} disabled={activeCount === 0}>Clear</Button>
            <Button look="dark" className="flex-1" onClick={() => setFilterOpen(false)}>Show {data && plural(data.total, 'product')}</Button>
          </div>
        </DialogPanel>
      </Dialog>
    </div>
  );
};

export default ProductListPage;
